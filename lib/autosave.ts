/**
 * Client-safe autosave controller (B06). No server imports: the save
 * function is injected (a server action in the app, a fake in tests).
 *
 * Conflict safety: every save carries the revision count the client
 * last saw (`baseRevision`). If the server has moved on (another tab
 * saved), the save returns a conflict instead of clobbering, and the
 * controller stops autosaving until the user picks a version.
 */

export type AutosaveResult =
  | { ok: true; body: string; revisionCount: number }
  | {
      ok: false;
      conflict: true;
      latestBody: string;
      revisionCount: number;
      message: string;
    }
  | { ok: false; conflict?: false; message: string };

export type AutosaveFn = (
  body: string,
  baseRevision: number,
) => Promise<AutosaveResult>;

export type AutosaveStatus =
  | "saved"
  | "dirty"
  | "saving"
  | "failed"
  | "conflict";

export interface AutosaveState {
  status: AutosaveStatus;
  /** Current local body (what the textarea shows). */
  body: string;
  /** Revision count the local body is based on / last saved as. */
  baseRevision: number;
  /** Last body confirmed saved on the server. */
  savedBody: string;
  error: string | null;
  /** Server's newer version when status is "conflict". */
  conflict: { latestBody: string; revisionCount: number } | null;
}

export const AUTOSAVE_DEBOUNCE_MS = 800;

export class AutosaveController {
  private state: AutosaveState;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private inFlight: Promise<boolean> | null = null;
  private listeners = new Set<(state: AutosaveState) => void>();

  constructor(
    private readonly save: AutosaveFn,
    initial: { body: string; revisionCount: number },
    private readonly debounceMs: number = AUTOSAVE_DEBOUNCE_MS,
  ) {
    this.state = {
      status: "saved",
      body: initial.body,
      baseRevision: initial.revisionCount,
      savedBody: initial.body,
      error: null,
      conflict: null,
    };
  }

  getState(): AutosaveState {
    return this.state;
  }

  subscribe(listener: (state: AutosaveState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private set(patch: Partial<AutosaveState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener(this.state);
  }

  /** Record a local edit and schedule a debounced save. */
  edit(body: string) {
    if (this.state.status === "conflict") {
      // Keep tracking local text, but never autosave over a conflict.
      this.set({ body });
      return;
    }
    if (body === this.state.savedBody && !this.inFlight) {
      this.clearTimer();
      this.set({ body, status: "saved", error: null });
      return;
    }
    this.set({ body, status: this.inFlight ? "saving" : "dirty" });
    this.schedule();
  }

  private schedule() {
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, this.debounceMs);
  }

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /**
   * Save now if there are unsaved changes. Resolves true when the
   * server holds the current local body. Safe to call repeatedly
   * (blur, navigation, finish attempt); concurrent calls join the
   * in-flight save and then save any newer edits.
   */
  async flush(): Promise<boolean> {
    this.clearTimer();
    if (this.state.status === "conflict") return false;
    if (this.inFlight) {
      const ok = await this.inFlight;
      if (!ok) return false;
      // Edits may have landed while saving; loop until settled.
      return this.state.body === this.state.savedBody
        ? true
        : this.flush();
    }
    if (this.state.body === this.state.savedBody) {
      if (this.state.status !== "saved") {
        this.set({ status: "saved", error: null });
      }
      return true;
    }

    const bodyToSave = this.state.body;
    const baseRevision = this.state.baseRevision;
    this.set({ status: "saving", error: null });
    this.inFlight = (async (): Promise<boolean> => {
      try {
        const result = await this.save(bodyToSave, baseRevision);
        if (result.ok) {
          const settled = this.state.body === bodyToSave;
          this.set({
            savedBody: result.body,
            baseRevision: result.revisionCount,
            status: settled ? "saved" : "dirty",
            error: null,
            conflict: null,
          });
          return true;
        }
        if (result.conflict) {
          this.clearTimer();
          this.set({
            status: "conflict",
            error: result.message,
            conflict: {
              latestBody: result.latestBody,
              revisionCount: result.revisionCount,
            },
          });
          return false;
        }
        this.set({ status: "failed", error: result.message });
        return false;
      } catch {
        this.set({
          status: "failed",
          error: "Could not save. Check your connection and retry.",
        });
        return false;
      } finally {
        this.inFlight = null;
      }
    })();

    const ok = await this.inFlight;
    if (ok && this.state.body !== this.state.savedBody) {
      // Newer edits arrived during the save; persist them too.
      return this.flush();
    }
    return ok;
  }

  /** Retry after a failed save. */
  retry(): Promise<boolean> {
    return this.flush();
  }

  /** Conflict resolution: discard local text, take the server version. */
  acceptServerVersion() {
    const conflict = this.state.conflict;
    if (!conflict) return;
    this.clearTimer();
    this.set({
      body: conflict.latestBody,
      savedBody: conflict.latestBody,
      baseRevision: conflict.revisionCount,
      status: "saved",
      error: null,
      conflict: null,
    });
  }

  /** Conflict resolution: explicitly overwrite with the local text. */
  async keepLocalVersion(): Promise<boolean> {
    const conflict = this.state.conflict;
    if (!conflict) return this.flush();
    this.set({
      baseRevision: conflict.revisionCount,
      savedBody: conflict.latestBody,
      status: "dirty",
      error: null,
      conflict: null,
    });
    return this.flush();
  }

  /**
   * Restore a local draft whose base revision no longer matches the
   * server (refresh after another tab saved): surface as a conflict
   * rather than overwriting the newer server version.
   */
  restoreDraftConflict(draftBody: string) {
    this.clearTimer();
    this.set({
      body: draftBody,
      status: "conflict",
      error:
        "This answer was updated in another tab. Review the newer version before saving.",
      conflict: {
        latestBody: this.state.savedBody,
        revisionCount: this.state.baseRevision,
      },
    });
  }

  dispose() {
    this.clearTimer();
    this.listeners.clear();
  }
}

/** Local draft backup so a refresh mid-typing loses nothing. */
export interface AnswerDraft {
  body: string;
  baseRevision: number;
  savedAt: number;
}

export function draftKey(sessionId: string, answerId: string): string {
  return `matchatelier:draft:${sessionId}:${answerId}`;
}

export function parseDraft(raw: string | null): AnswerDraft | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AnswerDraft>;
    if (
      typeof parsed.body !== "string" ||
      typeof parsed.baseRevision !== "number"
    ) {
      return null;
    }
    return {
      body: parsed.body,
      baseRevision: parsed.baseRevision,
      savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : 0,
    };
  } catch {
    return null;
  }
}

import { claimRecordingTab, loadCaptures, putCapture, removeCapture, type CaptureDraft } from "./local-capture";
export interface CaptureStore {
  claim(session: string): Promise<() => void>;
  load(session: string): Promise<CaptureDraft[]>;
  put(draft: CaptureDraft): Promise<void>;
  remove(id: string): Promise<void>;
}
const browserStore: CaptureStore = { claim: claimRecordingTab, load: loadCaptures, put: putCapture, remove: removeCapture };
/** One instance per mounted session. All snapshots commit in event order. */
export class CaptureRecovery {
  draft: CaptureDraft | null = null;
  private release: (() => void) | null = null;
  private claiming: Promise<void> | null = null;
  private pending: Promise<void> = Promise.resolve();
  constructor(readonly sessionId: string, private store: CaptureStore = browserStore) {}
  async own() {
    if (this.release) return;
    if (!this.claiming) this.claiming = this.store.claim(this.sessionId).then(release => { this.release = release; }).finally(() => { this.claiming = null; });
    await this.claiming;
  }
  async assertClear() {
    await this.own();
    if (this.draft || (await this.store.load(this.sessionId)).length) throw new Error("Recover and save the pending answer before recording again.");
  }
  async begin(draft: CaptureDraft) {
    await this.own();
    this.draft = draft;
    await this.persist();
  }
  private persist() {
    if (!this.draft) return this.pending;
    const snapshot = { ...this.draft, chunks: [...this.draft.chunks] };
    // A failed local write must not poison every later retry.
    this.pending = this.pending.catch(() => {}).then(() => this.store.put(snapshot));
    return this.pending;
  }
  append(chunk: Blob, elapsedMs: number) {
    if (!this.draft) throw new Error("No capture");
    if (chunk.size) this.draft.chunks.push(chunk);
    this.draft.elapsedMs = Math.min(this.draft.remainingMs, elapsedMs);
    return this.persist();
  }
  async stopped(elapsedMs: number) {
    if (!this.draft) throw new Error("No capture");
    this.draft.stopped = true;
    this.draft.elapsedMs = Math.min(this.draft.remainingMs, elapsedMs);
    await this.persist();
  }
  async recover(stop: (id: string) => Promise<unknown>) {
    await this.own(); // Never stop another live tab's attempt.
    await this.pending.catch(() => {});
    const captures = await this.store.load(this.sessionId);
    this.draft = this.draft ?? captures[0] ?? null;
    if (!this.draft) throw new Error("No local recording found. Return to the original browser; an unsettled server attempt cannot be silently replaced.");
    await stop(this.draft.attemptId);
    this.draft.stopped = true;
    await this.persist();
    return this.draft;
  }
  remaining() { return this.draft ? Math.max(0, this.draft.remainingMs - this.draft.elapsedMs) : null; }
  async settle(finalize: (id: string) => Promise<unknown>) {
    await this.own();
    if (!this.draft?.stopped) throw new Error("Stop and recover the recording before saving.");
    await this.persist();
    const id = this.draft.attemptId;
    const result = await finalize(id);
    await this.store.remove(id); // Keep durable bytes on any upload/finalize failure.
    this.draft = null;
    return result;
  }
  async close() {
    try { await this.pending.catch(() => {}); }
    finally { this.release?.(); this.release = null; }
  }
}

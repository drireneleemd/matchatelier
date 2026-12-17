"use client";

import { useEffect, useRef, useState } from "react";
import {
  AutosaveController,
  draftKey,
  parseDraft,
  type AutosaveResult,
  type AutosaveState,
} from "@/lib/autosave";

export interface SessionAnswerItem {
  id: string;
  position: number;
  prompt: string;
  body: string;
  revisionCount: number;
}

type FormAction = (formData: FormData) => Promise<void>;
type AutosaveAction = (
  sessionId: string,
  answerId: string,
  body: string,
  baseRevision: number,
) => Promise<AutosaveResult>;

interface FieldHandle {
  flush: () => Promise<boolean>;
  body: () => string;
}

function readDraft(sessionId: string, answerId: string) {
  try {
    return parseDraft(window.localStorage.getItem(draftKey(sessionId, answerId)));
  } catch {
    return null;
  }
}

function writeDraft(
  sessionId: string,
  answerId: string,
  body: string,
  baseRevision: number,
) {
  try {
    window.localStorage.setItem(
      draftKey(sessionId, answerId),
      JSON.stringify({ body, baseRevision, savedAt: Date.now() }),
    );
  } catch {
    // Storage unavailable (private mode); server autosave still applies.
  }
}

function clearDraft(sessionId: string, answerId: string) {
  try {
    window.localStorage.removeItem(draftKey(sessionId, answerId));
  } catch {
    // ignore
  }
}

function AnswerField({
  sessionId,
  item,
  saveAnswer,
  autosaveAnswer,
  register,
  onBodyChange,
}: {
  sessionId: string;
  item: SessionAnswerItem;
  saveAnswer: FormAction;
  autosaveAnswer: AutosaveAction;
  register: (answerId: string, handle: FieldHandle | null) => void;
  onBodyChange: (answerId: string, body: string) => void;
}) {
  const [controller] = useState(
    () =>
      new AutosaveController(
        (body, baseRevision) =>
          autosaveAnswer(sessionId, item.id, body, baseRevision),
        { body: item.body, revisionCount: item.revisionCount },
      ),
  );
  const [state, setState] = useState<AutosaveState>(() =>
    controller.getState(),
  );

  useEffect(() => {
    const unsubscribe = controller.subscribe((next) => {
      setState(next);
      onBodyChange(item.id, next.body);
      if (next.status === "saved") {
        clearDraft(sessionId, item.id);
      } else {
        writeDraft(sessionId, item.id, next.body, next.baseRevision);
      }
    });
    register(item.id, {
      flush: () => controller.flush(),
      body: () => controller.getState().body,
    });

    // Refresh recovery: restore an unsaved local draft. If the
    // server moved on since the draft, surface it as a conflict
    // instead of overwriting the newer save.
    const draft = readDraft(sessionId, item.id);
    if (draft && draft.body !== item.body) {
      if (draft.baseRevision === item.revisionCount) {
        controller.edit(draft.body);
      } else {
        controller.restoreDraftConflict(draft.body);
      }
    }

    const flushOnHide = () => {
      if (document.visibilityState === "hidden") void controller.flush();
    };
    const flushOnPageHide = () => void controller.flush();
    document.addEventListener("visibilitychange", flushOnHide);
    window.addEventListener("pagehide", flushOnPageHide);
    return () => {
      unsubscribe();
      register(item.id, null);
      document.removeEventListener("visibilitychange", flushOnHide);
      window.removeEventListener("pagehide", flushOnPageHide);
      void controller.flush();
      controller.dispose();
    };
    // Controller identity is stable for the life of the field.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const statusText =
    state.status === "saving"
      ? "Saving…"
      : state.status === "dirty"
        ? "Unsaved changes"
        : state.status === "saved" && state.body.trim()
          ? "Saved ✓"
          : null;

  return (
    <li className="card question-card">
      <h2>
        Q{item.position}. {item.prompt}
      </h2>
      <form
        action={saveAnswer}
        className="answer-form"
        onSubmit={(event) => {
          // With JS, explicit save flushes autosave in place; the
          // form action remains the no-JS fallback.
          event.preventDefault();
          void controller.flush();
        }}
      >
        <input type="hidden" name="sessionId" value={sessionId} />
        <input type="hidden" name="answerId" value={item.id} />
        <input type="hidden" name="baseRevision" value={state.baseRevision} />
        <label htmlFor={`answer-${item.id}`}>Your answer</label>
        <textarea
          id={`answer-${item.id}`}
          name="body"
          rows={6}
          value={state.body}
          placeholder="Type your answer as you would say it…"
          onChange={(event) => controller.edit(event.target.value)}
          onBlur={() => void controller.flush()}
        />
        <div className="action-row">
          <button type="submit" className="button-secondary">
            Save answer
          </button>
          {statusText ? (
            <span className="form-notice" role="status" aria-live="polite">
              {statusText}
            </span>
          ) : null}
          {state.status === "failed" ? (
            <span className="form-error" role="alert">
              {state.error ?? "Could not save."}{" "}
              <button
                type="button"
                className="button-secondary"
                onClick={() => void controller.retry()}
              >
                Retry
              </button>
            </span>
          ) : null}
        </div>
        {state.status === "conflict" && state.conflict ? (
          <div className="form-error" role="alert">
            <p>
              This answer was updated in another tab, so your text here
              has not been saved over it. Newer saved version:
            </p>
            <blockquote>{state.conflict.latestBody || "(empty)"}</blockquote>
            <div className="action-row">
              <button
                type="button"
                className="button-secondary"
                onClick={() => controller.acceptServerVersion()}
              >
                Use saved version
              </button>
              <button
                type="button"
                className="button-secondary"
                onClick={() => void controller.keepLocalVersion()}
              >
                Keep my version
              </button>
            </div>
          </div>
        ) : null}
      </form>
    </li>
  );
}

/**
 * Editable session answers with debounced autosave (B06). Finish and
 * abandon flush every pending save first; finish only proceeds when
 * all answers are saved and non-empty.
 */
export function SessionAnswers({
  sessionId,
  items,
  saveAnswer,
  autosaveAnswer,
  completeSession,
  abandonSession,
}: {
  sessionId: string;
  items: SessionAnswerItem[];
  saveAnswer: FormAction;
  autosaveAnswer: AutosaveAction;
  completeSession: FormAction;
  abandonSession: FormAction;
}) {
  const fieldsRef = useRef(new Map<string, FieldHandle>());
  const [bodies, setBodies] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map((item) => [item.id, item.body])),
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const allowSubmitRef = useRef(false);

  const total = items.length;
  const answeredCount = items.filter((item) =>
    (bodies[item.id] ?? "").trim(),
  ).length;

  async function flushAll(): Promise<boolean> {
    const results = await Promise.all(
      [...fieldsRef.current.values()].map((field) => field.flush()),
    );
    return results.every(Boolean);
  }

  function guardSubmit(
    event: React.FormEvent<HTMLFormElement>,
    mode: "finish" | "abandon",
  ) {
    if (allowSubmitRef.current) return;
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setNotice(null);
    void (async () => {
      const saved = await flushAll();
      if (mode === "finish" && !saved) {
        setBusy(false);
        setNotice(
          "Some answers could not be saved yet. Resolve the save notices above, then finish.",
        );
        return;
      }
      allowSubmitRef.current = true;
      form.requestSubmit();
    })();
  }

  return (
    <>
      <p className="lede" role="status">
        {answeredCount} of {total} questions answered · answers save
        automatically as you type
      </p>
      <div
        className="progress"
        role="progressbar"
        aria-label="Questions answered"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={answeredCount}
      >
        <span
          style={{ width: total ? `${(answeredCount / total) * 100}%` : "0%" }}
        />
      </div>

      <ol className="question-list">
        {items.map((item) => (
          <AnswerField
            key={item.id}
            sessionId={sessionId}
            item={item}
            saveAnswer={saveAnswer}
            autosaveAnswer={autosaveAnswer}
            register={(answerId, handle) => {
              if (handle) fieldsRef.current.set(answerId, handle);
              else fieldsRef.current.delete(answerId);
            }}
            onBodyChange={(answerId, body) =>
              setBodies((prev) =>
                prev[answerId] === body ? prev : { ...prev, [answerId]: body },
              )
            }
          />
        ))}
      </ol>

      <div className="card">
        <h2>Finish your session</h2>
        <p>
          Finishing uses your free pilot session and sends your answers
          for feedback. Answer all {total} questions first (
          {answeredCount}/{total} answered).
        </p>
        {notice ? (
          <p className="form-error" role="alert">
            {notice}
          </p>
        ) : null}
        <form
          action={completeSession}
          onSubmit={(event) => guardSubmit(event, "finish")}
        >
          <input type="hidden" name="sessionId" value={sessionId} />
          <button
            type="submit"
            className="button-cta"
            disabled={answeredCount < total || busy}
          >
            Finish session →
          </button>
        </form>
        <form
          action={abandonSession}
          className="action-row"
          onSubmit={(event) => guardSubmit(event, "abandon")}
        >
          <input type="hidden" name="sessionId" value={sessionId} />
          <button type="submit" className="button-secondary" disabled={busy}>
            Abandon session
          </button>
        </form>
        <p>Abandoning restores your free pilot session.</p>
      </div>
    </>
  );
}

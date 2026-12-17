import type { SessionStatus } from "./types";

/**
 * Session lifecycle state machine (B05).
 *
 * draft → in_progress → submitted → analyzing → completed
 *                     ↘ abandoned (releases the entitlement reservation)
 * submitted/analyzing → failed (terminal processing failure; the
 * reservation release/settle decision belongs to the analysis tasks).
 *
 * B05 drives draft/in_progress/submitted/abandoned only; analyzing,
 * completed and failed are reserved for the analysis pipeline.
 */
export const SESSION_TRANSITIONS: Record<SessionStatus, SessionStatus[]> = {
  draft: ["in_progress", "abandoned"],
  in_progress: ["submitted", "abandoned"],
  submitted: ["analyzing", "failed"],
  analyzing: ["completed", "failed"],
  completed: [],
  failed: [],
  abandoned: [],
};

export function canTransition(
  from: SessionStatus,
  to: SessionStatus,
): boolean {
  return SESSION_TRANSITIONS[from].includes(to);
}

/** Sessions the user can still work on (resume, answer, finish). */
export function isActiveSession(status: SessionStatus): boolean {
  return status === "draft" || status === "in_progress";
}

/** Sessions that consume the pilot session (submitted or beyond). */
export function isConsumedSession(status: SessionStatus): boolean {
  return (
    status === "submitted" ||
    status === "analyzing" ||
    status === "completed" ||
    status === "failed"
  );
}

/** Legacy session/grant constants retained for historical jobs. V3 runtime authority: policy-v3.ts and immutable DB snapshots. */
/**
 * Pilot (test-user) configuration.
 *
 * CEO decisions 2026-12-17 (12:20 ET, superseding the earlier same-day
 * pilot spec of 3 questions, itemized-only feedback, no summary; and
 * 14:43 ET): each test user gets ONE full interview session of 6
 * questions with the entire feature set visible, including
 * comprehensive/summary feedback. Human feedback stays locked,
 * including for pilot testers. After that one session, the upgrade
 * block applies.
 */

/** Number of full interview sessions a test user may complete. */
export const PILOT_SESSION_LIMIT = 1;

/** Questions in one "full session" (CEO decision 2026-12-17 14:43 ET). */
export const PILOT_FULL_SESSION_QUESTION_COUNT = 6;

/** Pilot includes comprehensive/summary feedback, not itemized-only. */
export const PILOT_INCLUDES_SUMMARY_FEEDBACK = true;

/** Pilot session shows the entire feature set. */
export const PILOT_INCLUDES_ENTIRE_FEATURES = true;

/**
 * Human feedback remains a paid feature, locked in the MVP —
 * including for pilot testers (CEO decision 2026-12-17 14:43 ET).
 */
export const HUMAN_FEEDBACK_LOCKED_IN_MVP = true;

export const UPGRADE_BLOCK_TEXT =
  "You've completed your free full interview session. Upgrade for more sessions and continued coaching.";

// ADR-0007: A0 contract; enforcement in A1/A2 before launch.
export const PILOT_MAX_RECORDED_SECONDS = 1800;
export const PILOT_PER_ANSWER_LIMIT_SECONDS: number | null = null;
export const PILOT_RAW_AUDIO_RETENTION_DAYS = 7;
export const PILOT_SESSION_COST_CEILING_USD = 1;
export const PILOT_MONTHLY_COST_CEILING_USD = 50;
export const PILOT_RECORDING_READY = false;
export const PILOT_SESSION_SCOPE_TEXT = "One full recorded interview session: up to 6 questions or 30 recorded minutes, whichever comes first. No per-answer time limit; each answer can use the remaining session recording time.";
export const PILOT_RECORDING_UNAVAILABLE_TEXT = "Microphone access is required to start an interview. Please try again later.";

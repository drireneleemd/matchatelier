/**
 * Pilot (test-user) configuration.
 *
 * CEO decisions 2026-12-17 (12:20 ET, superseding the earlier same-day
 * pilot spec of 3 questions, itemized-only feedback, no summary; and
 * 14:43 ET): each test user gets ONE full interview session of 8
 * questions with the entire feature set visible, including
 * comprehensive/summary feedback. Human feedback stays locked,
 * including for pilot testers. After that one session, the upgrade
 * block applies.
 */

/** Number of full interview sessions a test user may complete. */
export const PILOT_SESSION_LIMIT = 1;

/** Questions in one "full session" (CEO decision 2026-12-17 14:43 ET). */
export const PILOT_FULL_SESSION_QUESTION_COUNT = 8;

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

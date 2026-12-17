import { PILOT_FULL_SESSION_QUESTION_COUNT } from "@/lib/pilot";
import { QuestionSeedError, type QuestionVersion } from "./types";

/**
 * Question seed/version contract (B05).
 *
 * A full pilot session is exactly these 8 generic questions, in this
 * order (CEO decision 2026-12-17: generic questions, appeal is the
 * feedback). supabase/seed.sql seeds one active version per slug;
 * a unit test pins seed order to this list so they cannot drift.
 *
 * At session creation the current active version id of each slug is
 * snapshotted into answers.question_version_id, so later question
 * edits (new versions) never change an existing session.
 */
export const PILOT_QUESTION_SLUGS = [
  "tell-me-about-yourself",
  "why-this-specialty",
  "why-our-program",
  "strengths-weaknesses",
  "challenging-case",
  "team-conflict",
  "future-goals",
  "questions-for-us",
] as const;

/**
 * Resolve the ordered question snapshot from candidate rows: for each
 * contract slug pick the highest active version. Throws
 * QuestionSeedError unless exactly the full set resolves — a session
 * must never start short or with inactive questions.
 */
export function resolvePilotQuestions(
  rows: QuestionVersion[],
): QuestionVersion[] {
  if (PILOT_QUESTION_SLUGS.length !== PILOT_FULL_SESSION_QUESTION_COUNT) {
    throw new QuestionSeedError(
      "Pilot question contract does not match the full-session question count.",
    );
  }
  const resolved: QuestionVersion[] = [];
  for (const slug of PILOT_QUESTION_SLUGS) {
    const candidates = rows
      .filter((q) => q.slug === slug && q.isActive)
      .sort((a, b) => b.version - a.version);
    if (candidates.length === 0) {
      throw new QuestionSeedError(
        `No active seeded question for slug "${slug}". Apply supabase/seed.sql.`,
      );
    }
    resolved.push(candidates[0]);
  }
  return resolved;
}

/**
 * Server-only entry point (B05). Importing from a client component
 * is a bug: session lifecycle and entitlement interaction must never
 * run on, or be trusted from, the client.
 */
if (typeof window !== "undefined") {
  throw new Error("lib/sessions is server-only");
}

export * from "./types";
export { PILOT_QUESTION_SLUGS, resolvePilotQuestions } from "./questions";
export {
  SESSION_TRANSITIONS,
  canTransition,
  isActiveSession,
  isConsumedSession,
} from "./state";
export {
  DuplicateSessionKeyError,
  type SessionRepository,
} from "./repository";
export { InMemorySessionRepository } from "./in-memory";
export { SessionService, MAX_ANSWER_LENGTH } from "./service";

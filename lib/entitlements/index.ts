/**
 * Server-only entry point. Importing this from a client component is
 * a bug: entitlement resolution/mutation must never run on, or be
 * trusted from, the client. (No `server-only` package dependency;
 * this runtime guard plus code review enforce the boundary.)
 */
if (typeof window !== "undefined") {
  throw new Error("lib/entitlements is server-only");
}

export * from "./types";
export * from "./errors";
export { resolveEntitlements, pickBucket, isGrantActiveAt } from "./resolver";
export type {
  EntitlementRepository,
  ReserveInput,
  ReserveOutcome,
} from "./repository";
export { InMemoryEntitlementRepository } from "./in-memory";
export { EntitlementService } from "./service";

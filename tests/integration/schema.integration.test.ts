import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Live-DB integration tests run later against LOCAL Supabase only:
 *   supabase start && supabase db reset   # applies migrations + seed.sql
 * then create the two synthetic users from tests/fixtures/synthetic-users.json
 * via the local auth API and assert cross-user isolation (user B cannot
 * select/update/delete user A's sessions, answers, stories, reports, grants)
 * using each user's JWT with the anon key. Never point this at production.
 * Until a Supabase project/CLI exists (CEO/PM action), this suite only
 * asserts the migration files are present; policy shape is covered by
 * tests/unit/schema-policies.test.ts.
 */
describe("B02 schema integration (local Supabase, later)", () => {
  it("migration and seed files exist for supabase db reset", () => {
    expect(existsSync("supabase/migrations/20261217000001_core_schema.sql")).toBe(true);
    expect(existsSync("supabase/migrations/20261217000002_rls_policies.sql")).toBe(true);
    expect(existsSync("supabase/seed.sql")).toBe(true);
  });

  it.skipIf(!process.env.SUPABASE_LOCAL_URL)(
    "cross-user isolation against local Supabase (requires SUPABASE_LOCAL_URL)",
    () => {
      throw new Error("Implement with local Supabase JWTs at B03; see header.");
    },
  );
});

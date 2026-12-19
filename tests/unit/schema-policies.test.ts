import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const migrations = readdirSync(path.join(root, "supabase/migrations"))
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(path.join(root, "supabase/migrations", f), "utf8"))
  .join("\n");
const seed = readFileSync(path.join(root, "supabase/seed.sql"), "utf8");

const PRIVATE_TABLES = [
  "sessions", "answers", "answer_revisions", "jobs", "job_attempts",
  "reports", "answer_feedback", "stories", "story_revisions", "grants",
  "usage_reservations", "usage_ledger", "consents", "audit_events", "recording_sessions", "audio_attempts", "audio_transcripts", "analysis_inputs",
];
// pilot_invites (migration 000006): service-role only, RLS on, no
// client policies — deliberately not a private/owner table.
const ALL_TABLES = ["profiles", "question_versions", "plans", "pilot_invites", "ai_cost_holds", "analysis_checkpoints", "analysis_usage_receipts", "paid_review_entitlements", "session_policy_snapshots", "free_session_claims", ...PRIVATE_TABLES];
const CRUD_OWN = ["profiles", "sessions", "answers", "stories"];
const INSERT_SELECT_OWN = ["answer_revisions", "story_revisions", "consents"];
const SELECT_ONLY_OWN = [
  "jobs", "job_attempts", "reports", "answer_feedback", "grants",
  "usage_reservations", "usage_ledger", "audit_events", "recording_sessions", "audio_attempts", "audio_transcripts", "analysis_inputs",
];

function policiesFor(table: string) {
  const re = new RegExp(
    `create policy (\\w+) on public\\.${table}\\s+for (select|insert|update|delete) to authenticated([^;]*);`,
    "g",
  );
  return [...migrations.matchAll(re)].map((m) => ({
    name: m[1], action: m[2], body: m[3],
  }));
}

describe("B02 schema: tables and owner scoping", () => {
  it("creates exactly the core MVP tables, no speculative later-phase tables", () => {
    const created = [...migrations.matchAll(/create table public\.(\w+)/g)]
      .map((m) => m[1]).sort();
    expect(created).toEqual([...ALL_TABLES].sort());
    for (const banned of ["media_assets", "campaigns", "invitation_codes",
      "billing_events", "webhook_events", "notifications", "chat_messages",
      "peer_matches", "documents"]) {
      expect(migrations).not.toContain(`create table public.${banned}`);
    }
  });

  it("every private table has owner_id; profiles id is the owner", () => {
    for (const t of PRIVATE_TABLES) {
      const block = migrations.match(
        new RegExp(`create table public\\.${t} \\(([\\s\\S]*?)\\n\\);`),
      )?.[1];
      expect(block, t).toBeTruthy();
      expect(block, t).toContain("owner_id uuid");
    }
  });

  it("child tables use composite FKs so rows cannot point at another user's parent", () => {
    for (const pair of [
      ["answers", "sessions"], ["answer_revisions", "answers"],
      ["jobs", "sessions"], ["job_attempts", "jobs"],
      ["reports", "sessions"], ["answer_feedback", "reports"],
      ["story_revisions", "stories"], ["usage_reservations", "grants"],
      ["usage_ledger", "grants"],
    ]) {
      expect(migrations).toContain(
        `references public.${pair[1]} (id, owner_id)`,
      );
    }
  });
});

describe("B02 RLS owner policies", () => {
  it("RLS is enabled on every table", () => {
    for (const t of ALL_TABLES) {
      expect(migrations).toContain(
        `alter table public.${t} enable row level security;`,
      );
    }
  });

  it("user-writable tables allow own-row CRUD pinned to auth.uid()", () => {
    for (const t of CRUD_OWN) {
      const actions = policiesFor(t).map((p) => p.action).sort();
      expect(actions, t).toEqual(["delete", "insert", "select", "update"]);
      for (const p of policiesFor(t)) {
        expect(p.body, p.name).toContain("auth.uid()");
      }
    }
  });

  it("immutable histories allow own select/insert only", () => {
    for (const t of INSERT_SELECT_OWN) {
      const actions = policiesFor(t).map((p) => p.action).sort();
      expect(actions, t).toEqual(["insert", "select"]);
    }
  });

  it("server-managed tables are select-own only (no client writes / self-granting)", () => {
    for (const t of SELECT_ONLY_OWN) {
      const actions = policiesFor(t).map((p) => p.action);
      expect(actions, t).toEqual(["select"]);
      expect(policiesFor(t)[0].body).toContain("owner_id = auth.uid()");
    }
  });

  it("shared content is authenticated read-only; no permissive using(true) anywhere", () => {
    for (const t of ["question_versions", "plans"]) {
      expect(policiesFor(t).map((p) => p.action)).toEqual(["select"]);
    }
    expect(migrations.toLowerCase()).not.toContain("using (true)");
    expect(migrations.toLowerCase()).not.toContain("with check (true)");
  });
});

describe("B02 pilot grant model and seed", () => {
  it("grants support one full session with entire features", () => {
    expect(migrations).toContain("session_allowance integer not null");
    expect(migrations).toContain("check (source in ('pilot','payment','admin'))");
    expect(seed).toContain("'pilot_free'");
    expect(seed).toContain('"session_allowance":1');
    expect(seed).toContain('"entire_features":true');
    expect(seed).toContain('"summary_feedback":true');
    expect(seed).toContain('"human_feedback":false');
  });

  it("seed is synthetic/shared only: generic questions, no user rows", () => {
    expect(seed).toContain("question_versions");
    expect(seed).not.toMatch(/insert into public\.(profiles|sessions|answers|stories)/);
    expect(seed.toLowerCase()).not.toContain("auth.users");
  });

  it("usage reservation/ledger are idempotent and append-only shaped", () => {
    expect(migrations).toContain("unique (owner_id, idempotency_key)");
    expect(migrations).toContain(
      "check (entry_type in ('reserve','settle','release','adjust'))",
    );
  });
});

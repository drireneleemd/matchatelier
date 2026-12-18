import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
describe("deletion audit SQL contract (static, not database proof)", () => {
 it("settles deletion and audit in the same service-only RPC", () => {
  const sql = readFileSync("supabase/migrations/20261217000008_recording.sql", "utf8").split("create or replace function public.audio_mark_deleted")[1];
  expect(sql).toContain("if a.status=\'deleted\' then return");
  expect(sql).toContain("Attempt not expired");
  expect(sql).toContain("insert into public.audit_events");
  expect(sql).toContain("from public,anon,authenticated");
  expect(sql).not.toContain("delete from storage.objects");
 });
 it("uses atomic receipt rather than separate metadata/audit writes", () => {
  const route = readFileSync("app/api/cron/audio-retention/route.ts", "utf8");
  expect(route).toContain('db.rpc("audio_mark_deleted", { p_attempt: id })');
  expect(route).not.toContain('update({ status: "deleted"');
  expect(route).toContain('if (error) throw error;');
 });
});

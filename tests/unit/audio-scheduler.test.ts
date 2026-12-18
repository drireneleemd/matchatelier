import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
const mocks = vi.hoisted(() => ({ service: vi.fn() }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: mocks.service }));
import { GET } from "@/app/api/cron/audio-retention/route";
describe("Vercel retention activation and auth", () => {
 beforeEach(() => { vi.resetAllMocks(); vi.stubEnv("CRON_SECRET","test-secret"); vi.stubEnv("AUDIO_RETENTION_ENABLED","false"); });
 afterEach(() => vi.unstubAllEnvs());
 const req=(token="test-secret")=>new Request("https://example.test/api/cron/audio-retention",{headers:{authorization:"Bearer "+token}});
 it("rejects wrong auth before activation or database access",async()=>{
  expect((await GET(req("wrong"))).status).toBe(401);expect(mocks.service).not.toHaveBeenCalled();
 });
 it("fails closed until wiring is explicitly activated",async()=>{
  expect((await GET(req())).status).toBe(503);expect(mocks.service).not.toHaveBeenCalled();
 });
 it("fails without configured service connection after activation",async()=>{
  vi.stubEnv("AUDIO_RETENTION_ENABLED","true");mocks.service.mockReturnValue(null);
  expect((await GET(req())).status).toBe(503);
 });
 it("declares exactly one daily Vercel scheduler and no pg_cron",()=>{
  const config=JSON.parse(readFileSync("vercel.json","utf8"));
  expect(config.crons).toEqual([{path:"/api/cron/audio-retention",schedule:"0 6 * * *"}]);
 });
});

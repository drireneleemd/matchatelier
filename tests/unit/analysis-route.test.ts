import {afterEach,describe,it,expect,vi} from "vitest";
vi.mock("@/lib/supabase/service",()=>({createServiceClient:vi.fn(()=>({}))}));
vi.mock("@/lib/ai",()=>({createAiProvider:vi.fn(()=>({provider:{name:"openai",model:"fixture"},config:{maxOutputTokens:1400}}))}));
vi.mock("@/lib/analysis/worker",()=>({runAnalysisOnce:vi.fn(async()=>({kind:"idle"}))}));
import {POST} from "@/app/api/jobs/analysis/route";
import {runAnalysisOnce} from "@/lib/analysis/worker";
afterEach(()=>{vi.unstubAllEnvs();vi.clearAllMocks();});
const request=(token="secret")=>new Request("https://example.test/api/jobs/analysis",{method:"POST",headers:{authorization:`Bearer ${token}`}});
describe("analysis endpoint gates",()=>{
 it("rejects missing or wrong authentication",async()=>{
  expect((await POST(request())).status).toBe(401);
  vi.stubEnv("CRON_SECRET","secret");
  expect((await POST(request("wrong"))).status).toBe(401);
  expect(runAnalysisOnce).not.toHaveBeenCalled();
 });
 it("requires activation and a positive call ceiling",async()=>{
  vi.stubEnv("CRON_SECRET","secret");
  expect((await POST(request())).status).toBe(503);
  vi.stubEnv("A2_ANALYSIS_WORKER_ENABLED","true");
  expect((await POST(request())).status).toBe(503);
  expect(runAnalysisOnce).not.toHaveBeenCalled();
  vi.stubEnv("A2_ANALYSIS_CALL_CEILING_MICROUSD","10000");
  expect((await POST(request())).status).toBe(503);
  vi.stubEnv("A2_BILLING_ENVELOPE_APPROVED","true");
  vi.stubEnv("A2_BILLING_REVIEWED_MODEL","fixture");
  vi.stubEnv("A2_INPUT_MICROUSD_PER_MILLION","1000");
  vi.stubEnv("A2_OUTPUT_MICROUSD_PER_MILLION","1000");
  expect((await POST(request())).status).toBe(200);
  expect(runAnalysisOnce).toHaveBeenCalledOnce();
 });
});

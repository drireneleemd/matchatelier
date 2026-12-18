import {afterEach,describe,it,expect,vi} from "vitest";
const {rpc}=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock("@/lib/supabase/service",()=>({createServiceClient:()=>({rpc})}));
import {GET} from "@/app/api/jobs/health/route";
afterEach(()=>{vi.unstubAllEnvs();vi.clearAllMocks();});
const request=()=>new Request("https://example.test/api/jobs/health",{headers:{authorization:"Bearer fixture"}});
describe("aggregate queue alarm",()=>{
 it("authenticates before querying and stays disabled by default",async()=>{
 expect((await GET(request())).status).toBe(401);
 vi.stubEnv("CRON_SECRET","fixture");expect((await GET(request())).status).toBe(503);
 expect(rpc).not.toHaveBeenCalled();
 });
 it("alarms for stale jobs, failures, spend threshold and read errors",async()=>{
 vi.stubEnv("CRON_SECRET","fixture");vi.stubEnv("A2_QUEUE_MONITOR_ENABLED","true");
 const healthy={overdue:0,expiredLeases:0,failed:0,monthlyHeldMicrousd:0};
 rpc.mockResolvedValue({data:healthy,error:null});expect((await GET(request())).status).toBe(200);
 for(const data of [{...healthy,overdue:1},{...healthy,expiredLeases:1},{...healthy,failed:1},{...healthy,monthlyHeldMicrousd:45000000}]) {
 rpc.mockResolvedValue({data,error:null});const response=await GET(request());expect(response.status).toBe(503);expect(response.headers.get("cache-control")).toBe("no-store");
 }
 rpc.mockResolvedValue({data:null,error:{message:"private"}});expect((await (await GET(request())).text())).not.toContain("private");
 });
});

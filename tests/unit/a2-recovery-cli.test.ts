import {describe,it,expect,vi} from "vitest";
import {recover} from "../../scripts/a2-recover.mjs";
const job="10000000-0000-0000-0000-000000000001";
const env={SUPABASE_URL:"https://example.test",SUPABASE_SERVICE_ROLE_KEY:"fixture",A2_RECOVERY_JOB:job,A2_RECOVERY_REQUEST:"20000000-0000-0000-0000-000000000001",A2_RECOVERY_OPERATOR:"30000000-0000-0000-0000-000000000001",A2_RECOVERY_ACTION:"retry",A2_RECOVERY_REASON:"provider_outage",A2_RECOVERY_CONFIRM:job};
describe("operator recovery CLI",()=>{
 it("requires explicit confirmation before network access",async()=>{
 const send=vi.fn();
 await expect(recover({...env,A2_RECOVERY_CONFIRM:"wrong"},send)).rejects.toThrow("confirmation_required");expect(send).not.toHaveBeenCalled();
 await expect(recover({...env,A2_RECOVERY_REASON:"private words"},send)).rejects.toThrow("configuration_invalid");
 });
 it("sends idempotency and actor fields privately and validates receipt",async()=>{
 const send=vi.fn(async(url:RequestInfo|URL,options?:RequestInit)=>{
 expect(String(url)).toBe("https://example.test/rest/v1/rpc/a2_recover_job");
 expect(options?.redirect).toBe("error");
 expect(JSON.parse(String(options?.body))).toMatchObject({p_job:job,p_request:env.A2_RECOVERY_REQUEST,p_operator:env.A2_RECOVERY_OPERATOR});
 return Response.json("retry");
 });
 expect(await recover(env,send)).toEqual({result:"retry"});
 await expect(recover(env,async()=>new Response("private",{status:500}))).rejects.toThrow("recovery_failed");
 await expect(recover(env,async()=>Response.json("other"))).rejects.toThrow("receipt_invalid");
 });
});

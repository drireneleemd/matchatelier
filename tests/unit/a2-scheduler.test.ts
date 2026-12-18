import {describe,it,expect,vi} from "vitest";
// @ts-expect-error deployment script intentionally has no application declaration
import {tickWorkers} from "../../scripts/a2-scheduler.mjs";
describe("scheduler contract",()=>{
 it("awaits authenticated POSTs and refuses redirects",async()=>{
  const send=vi.fn(async(url:URL,options:RequestInit)=>{
   expect(options.method).toBe("POST");expect(options.redirect).toBe("error");
   expect(options.headers).toEqual({authorization:"Bearer fixture"});
   return Response.json(url.pathname.endsWith("analysis")?{kind:"checkpointed"}:{status:"idle"});
  });
  expect(await tickWorkers({A2_WORKER_ORIGIN:"https://example.test",CRON_SECRET:"fixture"},send)).toHaveLength(2);
  expect(send).toHaveBeenCalledTimes(2);
 });
 it("fails on HTTP failure without exposing response content",async()=>{
  await expect(tickWorkers({A2_WORKER_ORIGIN:"https://example.test",CRON_SECRET:"fixture"},async()=>new Response("sensitive",{status:503}))).rejects.toThrow("http_503");
  await expect(tickWorkers({A2_WORKER_ORIGIN:"http://example.test",CRON_SECRET:"fixture"},vi.fn())).rejects.toThrow("configuration_invalid");
 });
});

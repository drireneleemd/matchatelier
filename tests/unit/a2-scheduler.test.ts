import {describe,it,expect,vi} from "vitest";
import {tickWorkers} from "../../scripts/a2-scheduler.mjs";
describe("scheduler contract",()=>{
 it("awaits authenticated POSTs and refuses redirects",async()=>{
  const send=vi.fn(async(url:RequestInfo|URL,options?:RequestInit)=>{
   expect(options?.method).toBe(new URL(String(url)).pathname.endsWith("health")?"GET":"POST");expect(options?.redirect).toBe("error");
   expect(options?.headers).toEqual({authorization:"Bearer fixture"});
   return Response.json(new URL(String(url)).pathname.endsWith("health")?{healthy:true}:new URL(String(url)).pathname.endsWith("analysis")?{kind:"checkpointed"}:{status:"idle"});
  });
  expect(await tickWorkers({NODE_ENV:"test",A2_WORKER_ORIGIN:"https://example.test",CRON_SECRET:"fixture",JOBS_WORKER_SECRET:"fixture"},send)).toHaveLength(3);
  expect(send).toHaveBeenCalledTimes(3);
 });
 it("fails on HTTP failure without exposing response content",async()=>{
  await expect(tickWorkers({NODE_ENV:"test",A2_WORKER_ORIGIN:"https://example.test",CRON_SECRET:"fixture",JOBS_WORKER_SECRET:"fixture"},async()=>new Response("sensitive",{status:503}))).rejects.toThrow("http_503");
  await expect(tickWorkers({NODE_ENV:"test",A2_WORKER_ORIGIN:"http://example.test",CRON_SECRET:"fixture",JOBS_WORKER_SECRET:"fixture"},vi.fn())).rejects.toThrow("configuration_invalid");
 });
});

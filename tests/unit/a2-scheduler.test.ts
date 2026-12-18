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
 it("attempts health and both workers and alarms on HTTP-200 failure payload",async()=>{
  const send=vi.fn(async(url:RequestInfo|URL)=>Response.json(new URL(String(url)).pathname.endsWith("health")?{healthy:true}:{status:"failed"}));
  await expect(tickWorkers({A2_WORKER_ORIGIN:"https://example.test",CRON_SECRET:"fixture",JOBS_WORKER_SECRET:"other"},send)).rejects.toThrow("worker_failed");
  expect(send).toHaveBeenCalledTimes(3);
 });
});

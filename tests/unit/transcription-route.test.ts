import {describe,it,expect,vi,beforeEach,afterEach} from "vitest";
const run=vi.hoisted(()=>vi.fn());
vi.mock("@/lib/transcription/runner",()=>({runTranscriptionWorker:run}));
import {POST} from "@/app/api/jobs/transcription/route";
const secret="synthetic-test-only-secret-32-characters";
describe("transcription worker endpoint",()=>{
 beforeEach(()=>{vi.stubEnv("JOBS_WORKER_SECRET",secret);vi.stubEnv("A2_TRANSCRIPTION_WORKER_ENABLED","true");run.mockReset();});
 afterEach(()=>vi.unstubAllEnvs());
 it("rejects missing/wrong/short secrets before invoking worker",async()=>{
  for(const auth of ["","Bearer wrong"])expect((await POST(new Request("http://test",{method:"POST",headers:{authorization:auth}}))).status).toBe(401);
  vi.stubEnv("JOBS_WORKER_SECRET","short");
  expect((await POST(new Request("http://test",{method:"POST",headers:{authorization:"Bearer short"}}))).status).toBe(401);
  expect(run).not.toHaveBeenCalled();
 });
 it("fails closed when disabled",async()=>{
  vi.stubEnv("A2_TRANSCRIPTION_WORKER_ENABLED","false");
  expect((await POST(new Request("http://test",{method:"POST",headers:{authorization:`Bearer ${secret}`}}))).status).toBe(503);
  expect(run).not.toHaveBeenCalled();
 });
 it("returns sanitized failure, never private provider errors",async()=>{
  run.mockRejectedValue(new Error("synthetic-private-audio"));
  const r=await POST(new Request("http://test",{method:"POST",headers:{authorization:`Bearer ${secret}`}}));
  expect(r.status).toBe(503);expect(await r.json()).toEqual({error:"worker_unavailable"});
 });
});

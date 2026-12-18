import {describe,it,expect} from "vitest";
import {billedSeconds,durationReservation,reportedDurationSeconds} from "@/lib/transcription/billing";
import {analysisEnvelope} from "@/lib/ai/bounds";
const env={A2_GROQ_MICROUSD_PER_BILLED_SECOND:"31",A2_OPENAI_MICROUSD_PER_BILLED_SECOND:"75",TRANSCRIPTION_CALL_CEILING_MICROUSD:"200000",
A2_BILLING_ENVELOPE_APPROVED:"true",A2_BILLING_REVIEWED_MODEL:"gpt-5.4-mini",A2_INPUT_MICROUSD_PER_MILLION:"750000",A2_OUTPUT_MICROUSD_PER_MILLION:"4500000"};
describe("duration-derived holds",()=>{
 it("rounds upward and includes the ten-second Groq minimum",()=>{
  expect(billedSeconds(1,"groq")).toBe(10);
  expect(durationReservation(60001,"groq",env)).toBe(1891);
  expect(durationReservation(60001,"openai",env)).toBe(4575);
 });
 it("rejects invalid, missing, underpriced and over-ceiling inputs",()=>{
  for(const n of [0,-1,NaN,Infinity,1.5,1802001]) expect(()=>durationReservation(n,"groq",env)).toThrow();
  expect(()=>durationReservation(60000,"groq",{})).toThrow();
  expect(()=>durationReservation(60000,"groq",{...env,A2_GROQ_MICROUSD_PER_BILLED_SECOND:"30"})).toThrow();
  expect(()=>durationReservation(1800000,"openai",{...env,TRANSCRIPTION_CALL_CEILING_MICROUSD:"1"})).toThrow();
 });
 it("does not confuse token usage or media duration with billing",()=>{
  expect(reportedDurationSeconds({usage:{type:"tokens"},duration:60})).toBeNull();
  expect(reportedDurationSeconds({usage:{type:"duration",seconds:59.2}})).toBe(59.2);
  expect(reportedDurationSeconds({usage:{type:"duration",seconds:0}})).toBeNull();
 });
 it("fits six 5-minute answers and summary even retaining three primary/fallback transcription rounds",()=>{
  const transcription=6*(durationReservation(300000,"groq",env)+durationReservation(300000,"openai",env));
  const analysis=7*analysisEnvelope(env,"gpt-5.4-mini",1400,500000);
  expect(analysisEnvelope(env,"gpt-5.4-mini",1400,500000)).toBe(57372);
  expect(transcription+analysis).toBe(592404);
  expect(3*transcription+analysis).toBe(974004);
  expect(3*transcription+analysis).toBeLessThan(1000000);
  // Uneven six-answer split: 1802 seconds including existing recorder tolerance,
  // plus <=60 seconds covers per-file rounding and all six ten-second minima.
  expect(3*1862*(31+75)+analysis).toBe(993720);
  expect(3*1862*(31+75)+analysis).toBeLessThan(1000000);
 });
});

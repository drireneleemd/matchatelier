import {describe,it,expect} from "vitest";
import {billedSeconds,durationReservation,reportedDurationSeconds} from "@/lib/transcription/billing";
import {analysisCeiling} from "@/lib/ai/bounds";
const env={A2_GROQ_MICROUSD_PER_BILLED_SECOND:"31",A2_OPENAI_MICROUSD_PER_BILLED_SECOND:"75",TRANSCRIPTION_CALL_CEILING_MICROUSD:"200000",
A2_BILLING_ENVELOPE_APPROVED:"true",A2_BILLING_REVIEWED_MODEL:"gpt-5.4-mini",A2_INPUT_MICROUSD_PER_MILLION:"750000",A2_OUTPUT_MICROUSD_PER_MILLION:"4500000",A2_ANALYSIS_CALL_CEILING_MICROUSD:"500000"};
describe("duration-derived holds",()=>{
 it("rounds upward and includes Groq's ten-second minimum",()=>{
  expect(billedSeconds(1,"groq")).toBe(10);
  expect(durationReservation(60001,"groq",env)).toBe(1891);
  expect(durationReservation(60001,"openai",env)).toBe(4575);
 });
 it("rejects missing, invalid, underpriced or over-ceiling inputs",()=>{
  for(const n of [0,-1,NaN,Infinity,1.5,1440001]) expect(()=>durationReservation(n,"groq",env)).toThrow();
  expect(()=>durationReservation(60000,"groq",{})).toThrow();
  expect(()=>durationReservation(60000,"groq",{...env,A2_GROQ_MICROUSD_PER_BILLED_SECOND:"30"})).toThrow();
  expect(()=>durationReservation(1440000,"openai",{...env,TRANSCRIPTION_CALL_CEILING_MICROUSD:"1"})).toThrow();
 });
 it("never interprets token usage or media duration as duration billing",()=>{
  expect(reportedDurationSeconds({usage:{type:"tokens",input_tokens:10},duration:60})).toBeNull();
  expect(reportedDurationSeconds({usage:{type:"duration",seconds:59.2}})).toBe(59.2);
  expect(reportedDurationSeconds({usage:{type:"duration",seconds:0}})).toBeNull();
 });
 it("bounds six answers and a summary, even retaining three full transcription attempts",()=>{
  const transcription=3*6*(durationReservation(240000,"groq",env)+durationReservation(240000,"openai",env));
  const analysis=7*analysisCeiling("gpt-5.4-mini",1400,env);
  expect(analysisCeiling("gpt-5.4-mini",1400,env)).toBe(100800);
  expect(transcription+analysis).toBe(1_163_520);
  // Single-pass all-fallback path fits; repeated unknown analysis/transcription
  // outcomes are stopped by the unchanged atomic $1 cap, not promised to complete.
  expect(transcription/3+analysis).toBe(858240);
 });
});

import {describe,it,expect} from "vitest";
import {analysisEnvelope,assertRequestBound,transcriptionEnvelope} from "@/lib/ai/bounds";
const env={A2_BILLING_ENVELOPE_APPROVED:"true",A2_BILLING_REVIEWED_MODEL:"fixture",A2_INPUT_MICROUSD_PER_MILLION:"1000000",A2_OUTPUT_MICROUSD_PER_MILLION:"1000000",A2_GROQ_MICROUSD_PER_BILLED_SECOND:"1",A2_OPENAI_MICROUSD_PER_BILLED_SECOND:"2"};
describe("billing worst-case envelopes (synthetic rates, not vendor quotes)",()=>{
 it("includes UTF-8 request bytes, framing and bounded completion tokens",()=>{
  expect(analysisEnvelope(env,"fixture",1400,100000)).toBe(69496);
  expect(()=>analysisEnvelope(env,"fixture",1400,69495)).toThrow();
  expect(()=>analysisEnvelope(env,"other",1400,100000)).toThrow();
  expect(()=>analysisEnvelope(env,"fixture",4097,100000)).toThrow();
  expect(()=>assertRequestBound("繁".repeat(21334))).toThrow();
  expect(()=>assertRequestBound("a".repeat(64000))).not.toThrow();
 });
 it("requires independently reviewed primary and fallback duration bounds",()=>{
  expect(transcriptionEnvelope(env,3724)).toBe(3724);
  expect(()=>transcriptionEnvelope(env,3723)).toThrow();
  expect(()=>transcriptionEnvelope({...env,A2_OPENAI_MICROUSD_PER_BILLED_SECOND:undefined},3724)).toThrow();
  expect(()=>analysisEnvelope({},"fixture",1400,100000)).toThrow();
 });
});

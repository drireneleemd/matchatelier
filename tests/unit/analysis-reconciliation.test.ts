import {describe,it,expect} from "vitest";
import {analysisReceipt} from "@/lib/ai/reconciliation";
const env={A2_BILLING_ENVELOPE_APPROVED:"true",A2_BILLING_REVIEWED_MODEL:"gpt-5.4-mini",A2_INPUT_MICROUSD_PER_MILLION:"750000",A2_OUTPUT_MICROUSD_PER_MILLION:"4500000"};
const usage={inputTokens:1000,outputTokens:100,estimatedCostUsd:0,receipt:{requestId:"chatcmpl-test",model:"gpt-5.4-mini",inputTokens:1000,outputTokens:100}};
describe("actual usage reconciliation",()=>{
 it("settles explicit tokens at reviewed rates, never the estimate",()=>expect(analysisReceipt(usage,"openai","gpt-5.4-mini",env)?.actual).toBe(1200));
 it("rounds upward to integer microUSD",()=>expect(analysisReceipt({...usage,receipt:{...usage.receipt,inputTokens:1,outputTokens:0}},"openai","gpt-5.4-mini",env)?.actual).toBe(1));
 it("retains unknown, synthetic, unreviewed and mismatched usage",()=>{
  expect(analysisReceipt({...usage,receipt:undefined},"openai","gpt-5.4-mini",env)).toBeNull();
  expect(analysisReceipt(usage,"fake","gpt-5.4-mini",env)).toBeNull();
  expect(analysisReceipt(usage,"openai","other",env)).toBeNull();
  expect(analysisReceipt(usage,"openai","gpt-5.4-mini",{})).toBeNull();
 });
 it.each([-1,NaN,Infinity,0.5])("rejects malformed token count %s",n=>expect(analysisReceipt({...usage,receipt:{...usage.receipt,inputTokens:n}},"openai","gpt-5.4-mini",env)).toBeNull());
});

it("server allowlist rejects environment tariff/model overrides",()=>{
 expect(analysisReceipt(usage,"openai","gpt-5.4-mini",{...env,A2_INPUT_MICROUSD_PER_MILLION:"1"})).toBeNull();
 expect(analysisReceipt({...usage,receipt:{...usage.receipt,model:"other"}},"openai","other",{...env,A2_BILLING_REVIEWED_MODEL:"other"})).toBeNull();
});

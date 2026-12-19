import type { TokenUsage } from "./types";
import { integer } from "./bounds";
/** Conservative integer-microUSD settlement at the approved tariff.
 * No receipt, unknown model, missing usage or unreviewed tariff: retain the hold.
 * Cached input is charged at the full input tariff until a discount is approved.
 */
export function analysisReceipt(usage: TokenUsage, provider: string, model: string,
 env: Record<string,string|undefined> = process.env) {
 const r=usage.receipt;
 if(provider!=="openai" || !r || r.model!==model ||
   !/^[a-zA-Z0-9_-]{1,200}$/.test(r.requestId) ||
   !Number.isSafeInteger(r.inputTokens) || r.inputTokens<0 ||
   !Number.isSafeInteger(r.outputTokens) || r.outputTokens<0 ||
   env.A2_BILLING_ENVELOPE_APPROVED!=="true" || env.A2_BILLING_REVIEWED_MODEL!==model) return null;
 if(model!=="gpt-5.4-mini" || env.A2_INPUT_MICROUSD_PER_MILLION!=="750000" || env.A2_OUTPUT_MICROUSD_PER_MILLION!=="4500000") return null;
 const inputRate=integer(env.A2_INPUT_MICROUSD_PER_MILLION);
 const outputRate=integer(env.A2_OUTPUT_MICROUSD_PER_MILLION);
 const amount=(BigInt(r.inputTokens)*BigInt(inputRate)+BigInt(r.outputTokens)*BigInt(outputRate)+999999n)/1000000n;
 if(amount>BigInt(Number.MAX_SAFE_INTEGER)) throw Error("analysis_usage_invalid");
 return {requestId:r.requestId,inputTokens:r.inputTokens,outputTokens:r.outputTokens,
   inputRate,outputRate,actual:Number(amount)};
}

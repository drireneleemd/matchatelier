/** Operator-reviewed billing envelope. No guessed prices or unknown-model defaults. */
export const MAX_REQUEST_BYTES=64000;
export const FRAMING_TOKEN_ALLOWANCE=4096;
export function integer(raw:string|undefined):number {
 if(!raw||!/^\d{1,12}$/.test(raw)||!Number.isSafeInteger(Number(raw))||Number(raw)<1)throw Error("billing_envelope_invalid");
 return Number(raw);
}
export function analysisEnvelope(env:Record<string,string|undefined>,model:string,output:number,ceiling:number) {
 if(env.A2_BILLING_REVIEWED_MODEL!==model||env.A2_BILLING_ENVELOPE_APPROVED!=="true")throw Error("billing_review_required");
 if(!Number.isSafeInteger(output)||output<1||output>4096)throw Error("output_bound_invalid");
 const inputRate=integer(env.A2_INPUT_MICROUSD_PER_MILLION);
 const outputRate=integer(env.A2_OUTPUT_MICROUSD_PER_MILLION);
 const required=Math.ceil(((MAX_REQUEST_BYTES+FRAMING_TOKEN_ALLOWANCE)*inputRate+output*outputRate)/1000000);
 if(!Number.isSafeInteger(ceiling)||ceiling<required||ceiling>1000000)throw Error("billing_envelope_underfunded");
 return required;
}
export function assertRequestBound(body:string) {
 if(Buffer.byteLength(body,"utf8")>MAX_REQUEST_BYTES)throw Error("analysis_request_too_large");
}
export function transcriptionEnvelope(env:Record<string,string|undefined>,ceiling:number) {
 if(env.A2_BILLING_ENVELOPE_APPROVED!=="true")throw Error("billing_review_required");
 // All accepted media is <= 1442 seconds. Reserve 1500 billed seconds,
 // including minimum/rounding; operator must verify duration-based billing.
 const required=Math.max(integer(env.A2_GROQ_MICROUSD_PER_BILLED_SECOND),
 integer(env.A2_OPENAI_MICROUSD_PER_BILLED_SECOND))*1500;
 if(!Number.isSafeInteger(ceiling)||ceiling<required||ceiling>1000000)throw Error("billing_envelope_underfunded");
 return required;
}

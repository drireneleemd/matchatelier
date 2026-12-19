import { analysisReceipt } from "@/lib/ai/reconciliation";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AiProvider, AnswerFeedback, FeedbackLanguage } from "@/lib/ai/types";
import { parseAnswerFeedback, parseSessionSummary } from "@/lib/ai/schema";

/** One provider call per invocation. Durable validated checkpoints survive leases. */
export async function runAnalysisOnce(db: SupabaseClient, provider: AiProvider, ceiling: number, maxOutputTokens: number) {
  const rpc = async (name: string, args: Record<string, unknown> = {}) => {
    const { data, error } = await db.rpc(name, args);
    if (error) throw new Error(error.message);
    return data;
  };
  const claimed = await rpc("a2_claim_analysis", { p_lease_seconds: 180 });
  const job = claimed?.[0];
  if (!job) return { kind: "idle" };
  const fence = { p_job: job.id, p_token: job.lease_token };
  try {
    const { data: inputs, error } = await db.from("analysis_inputs").select("*").eq("job_id", job.id).eq("owner_id", job.owner_id).order("position");
    if (error || !inputs?.length || (job.payload.policyVersion !== 3 && inputs.length > 6)) throw new Error("analysis_inputs_unavailable");
    const { data: saved, error: savedError } = await db.from("analysis_checkpoints").select("step,result").eq("job_id", job.id);
    if (savedError) throw new Error("analysis_checkpoint_unavailable");
    const done = new Map((saved ?? []).map(row => [String(row.step), row.result]));
    const language: FeedbackLanguage = job.payload.language === "zh-Hant" ? "zh-Hant" : "en";
    const summaryAllowed=inputs.length>=5 && (job.payload.policyVersion!==3 || job.payload.paidReview===true);
    const missing = inputs.find(row => !done.has(String(row.answer_id)));
    const step = missing ? String(missing.answer_id) : "summary";
    if ((missing || summaryAllowed) && !done.has(step)) {
      const hold = crypto.randomUUID();
      await rpc("a2_reserve_analysis_cost", { ...fence, p_hold: hold, p_ceiling: ceiling });
      if (!await rpc("a2_dispatch_job_cost", { ...fence, p_hold: hold })) throw new Error("job_stale_lease");
      // Any error/timeout after dispatch retains the full approved ceiling.
      const result = missing
        ? await provider.analyzeAnswer({ questionEn: missing.question_en, answerBody: missing.confirmed_text, language, maxOutputTokens, applicantContext: inputs[0].applicant_context ?? {} })
        : await provider.summarizeSession({ items: inputs.map(row => ({ questionEn: row.question_en, answerBody: row.confirmed_text, feedback: parseAnswerFeedback(done.get(String(row.answer_id))) })), language, maxOutputTokens, applicantContext: inputs[0].applicant_context ?? {} });
      const validated = missing ? parseAnswerFeedback(result.data) : parseSessionSummary(result.data);
      // Settle only explicit provider usage. Estimates and missing usage retain the hold.
      const receipt=analysisReceipt(result.usage,provider.name,provider.model);
      if(receipt) {
        const settled=await rpc("a2_reconcile_analysis_cost", { ...fence, p_hold:hold,
          p_request:receipt.requestId,p_model:provider.model,p_input:receipt.inputTokens,
          p_output:receipt.outputTokens,p_input_rate:receipt.inputRate,p_output_rate:receipt.outputRate });
        if(settled!==true) throw Error("analysis_usage_unreconciled");
      }
      await rpc("a2_checkpoint_analysis", { ...fence, p_step: step, p_result: validated, p_provider: provider.name, p_model: provider.model });
      done.set(step, validated);
    }
    if (inputs.some(row => !done.has(String(row.answer_id))) || (summaryAllowed && !done.has("summary"))) {
      await rpc("a2_yield_analysis", fence);
      return { kind: "checkpointed" };
    }
    const answers = inputs.map(row => ({ answerId: row.answer_id, feedback: done.get(String(row.answer_id)) as AnswerFeedback }));
    await rpc("a2_publish_analysis", { ...fence, p_report: { language, provider: provider.name, model: provider.model, summary: summaryAllowed ? done.get("summary") : null, answers } });
    return { kind: "delivered" };
  } catch {
    // Never leak transcript/provider response text to logs or HTTP.
    await rpc("a2_fail_analysis", fence);
    return { kind: "failed" };
  }
}

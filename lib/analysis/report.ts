import type { SupabaseClient } from "@supabase/supabase-js";
import { parseAnswerFeedback, parseSessionSummary } from "@/lib/ai/schema";
import { deliveryMetrics } from "@/lib/transcription/metrics";
import type { FeedbackState, SessionReportData } from "@/lib/feedback/types";

type Row = Record<string, unknown>;
export function assembleAnalysisReport(manifest: Row, inputs: Row[], feedback: Row[], deliveredAt: string): SessionReportData {
  if (manifest.version !== 1 || typeof manifest.analysisJobId !== "string" || !inputs.length || inputs.length > 6 || feedback.length !== inputs.length) throw new Error("analysis_report_incomplete");
  const summary = parseSessionSummary(manifest.summary);
  const language = manifest.language === "zh-Hant" ? "zh-Hant" : "en";
  const answers = inputs.map(input => {
    const saved = feedback.filter(row => row.answer_id === input.answer_id);
    if (saved.length !== 1 || saved[0].answer_revision_id !== input.answer_revision_id) throw new Error("analysis_report_revision_mismatch");
    const item = parseAnswerFeedback(saved[0].feedback);
    return { answerId: String(input.answer_id), questionEn: String(input.question_en), answerBody: String(input.confirmed_text), ...item,
      delivery: deliveryMetrics({ rawTranscript: String(input.raw_text), confirmedText: String(input.confirmed_text), durationMs: Number(input.duration_ms), transcriptRevision: Number(input.transcript_revision) }) };
  });
  return { version: 1, sessionId: String(manifest.sessionId), language, provider: String(manifest.provider), model: String(manifest.model), generatedAt: deliveredAt, summary, answers };
}

/** User-scoped RLS reads only; service credentials never used on report pages. */
export async function getAnalysisFeedbackState(db: SupabaseClient, ownerId: string, sessionId: string): Promise<FeedbackState> {
  const { data: session, error: se } = await db.from("sessions").select("id,status").eq("id",sessionId).eq("owner_id",ownerId).maybeSingle();
  if(se) throw new Error("analysis_session_unavailable");
  if(!session) return {kind:"not_started"};
  const { data: report, error: re } = await db.from("reports").select("id,report,delivered_at").eq("session_id",sessionId).eq("owner_id",ownerId).eq("status","delivered").order("delivered_at",{ascending:false}).limit(1).maybeSingle();
  if(re) throw new Error("analysis_report_unavailable");
  if(report) {
    const manifest = report.report as Row;
    // Preserve already delivered legacy reports, never regenerate them inline.
    if(typeof manifest.analysisJobId !== "string") return {kind:"ready",report:report.report as SessionReportData};
    const {data:inputs,error:ie}=await db.from("analysis_inputs").select("*").eq("job_id",manifest.analysisJobId).eq("owner_id",ownerId).eq("session_id",sessionId).order("position");
    const {data:feedback,error:fe}=await db.from("answer_feedback").select("answer_id,answer_revision_id,feedback").eq("report_id",report.id).eq("owner_id",ownerId);
    if(ie||fe) throw new Error("analysis_report_unavailable");
    try{return {kind:"ready",report:assembleAnalysisReport(manifest,inputs??[],feedback??[],String(report.delivered_at))};}
    catch{return {kind:"not_configured",message:"The delivered report could not be verified. Contact support; do not request another analysis."};}
  }
  const {data:job,error:je}=await db.from("jobs").select("status").eq("session_id",sessionId).eq("owner_id",ownerId).eq("kind","analyze_session").eq("payload->>version","a2").order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(je) throw new Error("analysis_job_unavailable");
  if(job?.status==="queued"||job?.status==="running")return {kind:"processing"};
  if(job)return {kind:"not_configured",message:"Feedback is paused. Your allowance has not been settled. Contact support for recovery; repeated requests do not reset this job."};
  return {kind:"not_started"};
}

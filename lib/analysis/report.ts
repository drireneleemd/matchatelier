import type { SupabaseClient } from "@supabase/supabase-js";
import { parseAnswerFeedback, parseSessionSummary } from "@/lib/ai/schema";
import { transcriptMetrics } from "@/lib/transcription/metrics";
import { SupabaseFeedbackRepository } from "@/lib/feedback/supabase";
import type { FeedbackState, FeedbackReport } from "@/lib/feedback/types";
import { SessionNotFoundError } from "@/lib/sessions/types";
type Row = Record<string, unknown>;

/** Build only from publication rows and the exact immutable revisions it created. */
export function assembleAnalysisReport(row: Row, inputs: Row[], feedback: Row[], revisions: Row[]): FeedbackReport {
  if (!row.job_id || !inputs.length || feedback.length !== inputs.length) throw new Error("analysis_report_incomplete");
  const answers = inputs.map(input => {
    const saved = feedback.filter(item => item.answer_id === input.answer_id);
    if (saved.length !== 1) throw new Error("analysis_report_answer_mismatch");
    const revision = revisions.find(item => item.id === saved[0].answer_revision_id && item.answer_id === input.answer_id);
    if (!revision || revision.body !== input.confirmed_text) throw new Error("analysis_report_revision_mismatch");
    return { answerId:String(input.answer_id), position:Number(input.position), questionEn:String(input.question_en), answerBody:String(input.confirmed_text),
      feedback:parseAnswerFeedback(saved[0].feedback), delivery:transcriptMetrics(String(input.raw_text),Number(input.duration_ms)), transcriptRevision:Number(input.transcript_revision) };
  });
  return {id:String(row.id),ownerId:String(row.owner_id),sessionId:String(row.session_id),version:Number(row.version),
    language:row.language==="zh-Hant"?"zh-Hant":"en",provider:String(row.provider),model:String(row.model),
    createdAt:new Date(String(row.created_at)),summary:inputs.length>=5 && row.summary!=null?parseSessionSummary(row.summary):null,answers};
}
/** Authenticated RLS reads, not a provider factory; report viewing needs no AI key. */
export async function getAnalysisFeedbackState(db: SupabaseClient, ownerId: string, sessionId: string): Promise<FeedbackState> {
  const {data:session,error:se}=await db.from("sessions").select("id").eq("id",sessionId).eq("owner_id",ownerId).maybeSingle();
  if(se) throw new Error("analysis_session_unavailable");
  if(!session) throw new SessionNotFoundError(sessionId);
  const {data:report,error:re}=await db.from("reports").select("id,owner_id,session_id,version,summary,language,provider,model,created_at,job_id,publication_token").eq("session_id",sessionId).eq("owner_id",ownerId).eq("status","delivered").order("version",{ascending:false}).limit(1).maybeSingle();
  if(re) throw new Error("analysis_report_unavailable");
  const {data:policy,error:pe}=await db.from("session_policy_snapshots").select("paid_review").eq("session_id",sessionId).eq("owner_id",ownerId).maybeSingle();
  if(pe) throw new Error("analysis_policy_unavailable");
  if(report) {
    if(policy && !policy.paid_review) report.summary=null;
    if(!report.publication_token) {
      const legacy=await new SupabaseFeedbackRepository(db).findReportBySession(ownerId,sessionId);
      if(!legacy) throw new Error("analysis_report_unavailable");
      return {kind:"ready",report:legacy};
    }
    const {data:inputs,error:ie}=await db.from("analysis_inputs").select("*").eq("job_id",report.job_id).eq("owner_id",ownerId).eq("session_id",sessionId).order("position");
    const {data:feedback,error:fe}=await db.from("answer_feedback").select("answer_id,answer_revision_id,feedback").eq("report_id",report.id).eq("owner_id",ownerId);
    const ids=(feedback??[]).map(item=>item.answer_revision_id);
    if(ie||fe||!ids.length) throw new Error("analysis_report_unavailable");
    const {data:revisions,error:ve}=await db.from("answer_revisions").select("id,answer_id,body").in("id",ids).eq("owner_id",ownerId);
    if(ve) throw new Error("analysis_report_unavailable");
    try{return {kind:"ready",report:{...assembleAnalysisReport(report,inputs??[],feedback??[],revisions??[]),comprehensiveLocked:policy?.paid_review===false}};}
    catch{return {kind:"not_configured",message:"The delivered report could not be verified. Contact support; do not request another analysis."};}
  }
  const {data:job,error:je}=await db.from("jobs").select("status").eq("session_id",sessionId).eq("owner_id",ownerId).eq("kind","analyze_session").eq("payload->>version","a2").order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(je) throw new Error("analysis_job_unavailable");
  if(job?.status==="queued"||job?.status==="running")return {kind:"processing"};
  if(job)return {kind:"not_configured",message:"Feedback is paused. Your allowance has not been settled. Contact support for recovery; repeated requests do not reset this job."};
  return {kind:"not_started"};
}

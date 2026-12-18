"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requestAnalysisForUser } from "@/lib/analysis/request";
import { requireUser } from "@/lib/auth/require-user";
import { recordingEnabledForUser } from "@/lib/audio/recording-gate";
import { PILOT_RECORDING_UNAVAILABLE_TEXT } from "@/lib/pilot";

/** Idempotent enqueue only; does not reset exhausted jobs or invoke legacy analysis. */
export async function generateFeedback(formData: FormData) {
  const { user } = await requireUser("/feedback");
  if (!user.email_confirmed_at || !recordingEnabledForUser(user.id)) redirect(`/practice?error=${encodeURIComponent(PILOT_RECORDING_UNAVAILABLE_TEXT)}`);
  const sessionId = String(formData.get("sessionId") ?? "");
  let failed = false;
  try { await requestAnalysisForUser(sessionId); } catch { failed = true; }
  revalidatePath(`/feedback/${sessionId}`);
  redirect(`/feedback/${encodeURIComponent(sessionId)}${failed ? "?error=Feedback%20request%20unavailable" : ""}`);
}

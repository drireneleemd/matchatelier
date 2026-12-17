"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createFeedbackServiceForUser } from "@/lib/feedback/factory";

/**
 * Generate/retry feedback for a finished session (B07/B08).
 * Processing runs inline in this request (MVP; job row is durable
 * first, so state survives a crash and retry is idempotent).
 */
export async function generateFeedback(formData: FormData) {
  const sessionId = String(formData.get("sessionId") ?? "");
  const ctx = await createFeedbackServiceForUser();
  if (!ctx) redirect("/feedback");
  try {
    await ctx.service.generateFeedback(ctx.userId, sessionId);
  } catch {
    // State is read back from the job/session rows on the page.
  }
  revalidatePath("/feedback");
  revalidatePath(`/feedback/${sessionId}`);
  revalidatePath("/dashboard");
  redirect(`/feedback/${encodeURIComponent(sessionId)}`);
}

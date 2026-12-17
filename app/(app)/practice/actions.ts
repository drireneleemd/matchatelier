"use server";

import { RECORDING_CONSENT_VERSION } from "@/lib/audio/contract";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { InsufficientAllowanceError } from "@/lib/entitlements/errors";
import { UPGRADE_BLOCK_TEXT, PILOT_RECORDING_READY, PILOT_RECORDING_UNAVAILABLE_TEXT } from "@/lib/pilot";
import type { AutosaveResult } from "@/lib/autosave";
import { createFeedbackServiceForUser } from "@/lib/feedback/factory";
import { createSessionServiceForUser } from "@/lib/sessions/factory";
import { AnswerConflictError } from "@/lib/sessions/types";

function practiceError(message: string): never {
  redirect(`/practice?error=${encodeURIComponent(message)}`);
}

function sessionError(sessionId: string, message: string): never {
  redirect(
    `/practice/${encodeURIComponent(sessionId)}?error=${encodeURIComponent(message)}`,
  );
}

function friendlyError(err: unknown): string {
  if (err instanceof InsufficientAllowanceError) return UPGRADE_BLOCK_TEXT;
  return err instanceof Error ? err.message : "Something went wrong.";
}

/** Start (or resume) the pilot session. Idempotent per form key. */
export async function startSession(formData: FormData) {
  if (!PILOT_RECORDING_READY) practiceError(PILOT_RECORDING_UNAVAILABLE_TEXT);
  if (formData.get("recordingConsent") !== "yes" || formData.get("consentVersion") !== RECORDING_CONSENT_VERSION || formData.get("micPreflight") !== "passed") {
    practiceError("Agree to recording and complete the microphone recording/replay test before starting. Your allowance is unchanged.");
  }
  const ctx = await createSessionServiceForUser();
  if (!ctx) practiceError("Sessions are not configured yet on this deployment.");
  const key = String(formData.get("idempotencyKey") ?? "");
  let sessionId: string;
  try {
    const { detail } = await ctx.service.createPilotSession(ctx.userId, key);
    sessionId = detail.session.id;
  } catch (err) {
    practiceError(friendlyError(err));
  }
  revalidatePath("/practice");
  revalidatePath("/dashboard");
  redirect(`/practice/${sessionId}`);
}

/**
 * Explicit save (fallback; also the no-JS path). Carries the revision
 * the form was rendered with so a stale tab cannot clobber a newer
 * save from another tab.
 */
export async function saveAnswer(formData: FormData) {
  const sessionId = String(formData.get("sessionId") ?? "");
  const answerId = String(formData.get("answerId") ?? "");
  const body = String(formData.get("body") ?? "");
  const baseRevision = Number(formData.get("baseRevision"));
  const ctx = await createSessionServiceForUser();
  if (!ctx) sessionError(sessionId, "Sessions are not configured yet.");
  try {
    await ctx.service.saveAnswer(
      ctx.userId, sessionId, answerId, body, new Date(),
      Number.isInteger(baseRevision) && baseRevision >= 0
        ? baseRevision
        : undefined,
    );
  } catch (err) {
    sessionError(sessionId, friendlyError(err));
  }
  revalidatePath(`/practice/${sessionId}`);
  redirect(`/practice/${sessionId}?saved=${encodeURIComponent(answerId)}`);
}

/**
 * Autosave one answer (B06). Returns a result instead of redirecting;
 * a stale baseRevision yields a conflict result with the newer
 * server version, never a silent overwrite.
 */
export async function autosaveAnswer(
  sessionId: string,
  answerId: string,
  body: string,
  baseRevision: number,
): Promise<AutosaveResult> {
  const ctx = await createSessionServiceForUser();
  if (!ctx) {
    return { ok: false, message: "Sessions are not configured yet." };
  }
  if (
    typeof body !== "string" ||
    !Number.isInteger(baseRevision) ||
    baseRevision < 0
  ) {
    return { ok: false, message: "Invalid save request." };
  }
  try {
    const saved = await ctx.service.saveAnswer(
      ctx.userId, sessionId, answerId, body, new Date(), baseRevision,
    );
    return { ok: true, body: saved.body, revisionCount: saved.revisionCount };
  } catch (err) {
    if (err instanceof AnswerConflictError) {
      return {
        ok: false,
        conflict: true,
        latestBody: err.latestBody,
        revisionCount: err.revisionCount,
        message: err.message,
      };
    }
    return { ok: false, message: friendlyError(err) };
  }
}

/**
 * Finish: requires all answers; settles the pilot allowance, then
 * generates feedback inline (B07/B08 MVP execution model) and lands
 * on the feedback page, which shows ready/processing/failed/
 * not-configured state honestly.
 */
export async function completeSession(formData: FormData) {
  if (!PILOT_RECORDING_READY) practiceError(PILOT_RECORDING_UNAVAILABLE_TEXT);
  const sessionId = String(formData.get("sessionId") ?? "");
  const ctx = await createSessionServiceForUser();
  if (!ctx) sessionError(sessionId, "Sessions are not configured yet.");
  try {
    await ctx.service.completeSession(ctx.userId, sessionId);
  } catch (err) {
    sessionError(sessionId, friendlyError(err));
  }
  const feedbackCtx = await createFeedbackServiceForUser();
  if (feedbackCtx) {
    await feedbackCtx.service
      .generateFeedback(feedbackCtx.userId, sessionId)
      .catch(() => {});
  }
  revalidatePath("/practice");
  revalidatePath("/dashboard");
  revalidatePath("/feedback");
  redirect(`/feedback/${encodeURIComponent(sessionId)}`);
}

/** Abandon: releases the allowance so the pilot session is restored. */
export async function abandonSession(formData: FormData) {
  const sessionId = String(formData.get("sessionId") ?? "");
  const ctx = await createSessionServiceForUser();
  if (!ctx) practiceError("Sessions are not configured yet.");
  try {
    await ctx.service.abandonSession(ctx.userId, sessionId);
  } catch (err) {
    practiceError(friendlyError(err));
  }
  revalidatePath("/practice");
  revalidatePath("/dashboard");
  redirect("/practice?abandoned=1");
}

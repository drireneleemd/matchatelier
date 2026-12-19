"use server";

import { requireUser } from "@/lib/auth/require-user";
import { recordingEnabledForUser } from "@/lib/audio/recording-gate";
import { RECORDING_CONSENT_VERSION } from "@/lib/audio/contract";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { InsufficientAllowanceError } from "@/lib/entitlements/errors";
import { UPGRADE_BLOCK_TEXT, PILOT_RECORDING_UNAVAILABLE_TEXT } from "@/lib/pilot";
import type { AutosaveResult } from "@/lib/autosave";
import { requestAnalysisForUser } from "@/lib/analysis/request";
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
  const { user } = await requireUser("/practice");
  if (!user.email_confirmed_at || !recordingEnabledForUser(user.id)) practiceError(PILOT_RECORDING_UNAVAILABLE_TEXT);
  if (formData.get("recordingConsent") !== "yes" || formData.get("consentVersion") !== RECORDING_CONSENT_VERSION || formData.get("micPreflight") !== "passed") {
    practiceError("Please agree to recording and complete the microphone test before starting.");
  }
  const ctx = await createSessionServiceForUser();
  if (!ctx) practiceError("Your interview could not be started. Please try again later.");
  const key = String(formData.get("idempotencyKey") ?? "");
  let sessionId: string;
  try {
    const { detail } = await ctx.service.createPilotSession(ctx.userId, key, new Date(), 6);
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

/** Queue confirmed recording snapshots. Settlement occurs only on atomic delivery. */
export async function completeSession(formData: FormData) {
  const { user } = await requireUser("/practice");
  if (!user.email_confirmed_at || !recordingEnabledForUser(user.id)) practiceError(PILOT_RECORDING_UNAVAILABLE_TEXT);
  const sessionId = String(formData.get("sessionId") ?? "");
  try { await requestAnalysisForUser(sessionId); }
  catch { sessionError(sessionId, "Confirm every recorded transcript before requesting feedback. Your allowance has not been settled."); }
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

/** Mutations use the signed-in client; RPC ownership is authoritative. */
export async function appendQuestion(sessionId:string,after:number) {
 const {createClient}=await import("@/lib/supabase/server");
 const db=await createClient(); if(!db) throw Error("Sessions unavailable");
 const {error}=await db.rpc("append_session_question",{p_session:sessionId,p_after:after});
 if(error) return {ok:false};
 revalidatePath(`/practice/${sessionId}`); return {ok:true};
}
export async function stopSession(formData:FormData) {
 const sessionId=String(formData.get("sessionId")??"");
 const {createClient}=await import("@/lib/supabase/server");
 const db=await createClient(); if(!db) practiceError("Sessions unavailable");
 const {error}=await db.rpc("stop_session_v3",{p_session:sessionId});
 if(error) sessionError(sessionId,"Stop and save the captured answer before changing questions. Keep this tab open.");
 revalidatePath("/practice");revalidatePath("/dashboard");
 redirect(`/practice/${sessionId}`);
}

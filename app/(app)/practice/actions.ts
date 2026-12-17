"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { InsufficientAllowanceError } from "@/lib/entitlements/errors";
import { UPGRADE_BLOCK_TEXT } from "@/lib/pilot";
import { createSessionServiceForUser } from "@/lib/sessions/factory";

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

/** Save one answer (explicit save; autosave is a later task). */
export async function saveAnswer(formData: FormData) {
  const sessionId = String(formData.get("sessionId") ?? "");
  const answerId = String(formData.get("answerId") ?? "");
  const body = String(formData.get("body") ?? "");
  const ctx = await createSessionServiceForUser();
  if (!ctx) sessionError(sessionId, "Sessions are not configured yet.");
  try {
    await ctx.service.saveAnswer(ctx.userId, sessionId, answerId, body);
  } catch (err) {
    sessionError(sessionId, friendlyError(err));
  }
  revalidatePath(`/practice/${sessionId}`);
  redirect(`/practice/${sessionId}?saved=${encodeURIComponent(answerId)}`);
}

/** Finish: requires all answers; settles the pilot allowance. */
export async function completeSession(formData: FormData) {
  const sessionId = String(formData.get("sessionId") ?? "");
  const ctx = await createSessionServiceForUser();
  if (!ctx) sessionError(sessionId, "Sessions are not configured yet.");
  try {
    await ctx.service.completeSession(ctx.userId, sessionId);
  } catch (err) {
    sessionError(sessionId, friendlyError(err));
  }
  revalidatePath("/practice");
  revalidatePath("/dashboard");
  redirect("/practice?finished=1");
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

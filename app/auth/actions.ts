"use server";

import { parseApplicantProfile, profileError as applicantProfileError } from "@/lib/profile/validation";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { consentRecords, validateOnboarding, validateProfileSettings } from "@/lib/auth/validation";
import {
  ensurePilotGrant, type PilotGrantRepository, type PilotGrantRow,
} from "@/lib/auth/pilot-grant";
import {
  evaluatePilotAccess, normalizeEmail, pilotOpenFromEnv,
  type PilotInviteRepository, type PilotInviteRow,
} from "@/lib/auth/pilot-invites";

export async function signOut() {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/");
}

export type IssuePilotGrantResult =
  | { ok: true; created: boolean }
  | { ok: false; inviteOnly: true }
  | { ok: false; inviteOnly?: false; error: string };

/** Issue the one-session pilot grant via service role, invite-only
 * (CEO 2026-12-17): only emails in pilot_invites, unless
 * PILOT_OPEN=true. Idempotent. Honest failure when
 * SUPABASE_SERVICE_ROLE_KEY is absent. */
export async function issuePilotGrant(
): Promise<IssuePilotGrantResult> {
  // Never trust action arguments for a service-role write.
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Accounts are not configured." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || !user.email || !user.email_confirmed_at)
    return { ok: false, error: "Sign in with a verified email to access the pilot." };
  const ownerId = user.id;
  const email = user.email;
  const service = createServiceClient();
  if (!service)
    return { ok: false, error: "We could not prepare your pilot access. Please try again later." };
  const repo: PilotGrantRepository = {
    async findPilotGrant(id) {
      const { data, error } = await service.from("grants")
        .select("id,owner_id,plan_id,source,status,session_allowance,features")
        .eq("owner_id", id).eq("source", "pilot").maybeSingle();
      if (error) throw new Error(error.message);
      return (data as PilotGrantRow | null) ?? null;
    },
    async insertPilotGrant(row) {
      const { data, error } = await service.from("grants")
        .insert(row).select("id,owner_id,plan_id,source,status,session_allowance,features")
        .single();
      if (error) throw new Error(error.message);
      return data as PilotGrantRow;
    },
  };
  const inviteRepo: PilotInviteRepository = {
    async findInviteByEmail(e) {
      const { data, error } = await service.from("pilot_invites")
        .select("id,email,status,claimed_by")
        .eq("email", normalizeEmail(e)).maybeSingle();
      if (error) throw new Error(error.message);
      return (data as PilotInviteRow | null) ?? null;
    },
    async claimInvite(id, oid) {
      const { data, error } = await service.from("pilot_invites")
        .update({ status: "claimed", claimed_by: oid, claimed_at: new Date().toISOString() })
        .eq("id", id).eq("status", "invited")
        .select("id,email,status,claimed_by").maybeSingle();
      if (error) throw new Error(error.message);
      return (data as PilotInviteRow | null) ?? null;
    },
  };
  try {
    const access = await evaluatePilotAccess(inviteRepo, {
      email, ownerId, pilotOpen: pilotOpenFromEnv(process.env.PILOT_OPEN),
    });
    if (!access.allowed) return { ok: false, inviteOnly: true };
    const { created } = await ensurePilotGrant(repo, ownerId);
    return { ok: true, created };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Pilot grant failed." };
  }
}

export interface OnboardingState { error?: string; grantWarning?: string; pilotNotice?: string }

/** Complete onboarding: profile upsert + consent records (own rows via
 * RLS) + pilot grant issuance (service role). */
export async function completeOnboarding(
  _prev: OnboardingState, formData: FormData,
): Promise<OnboardingState> {
  const input = {
    displayName: String(formData.get("displayName") ?? ""),
    feedbackLanguage: String(formData.get("feedbackLanguage") ?? ""),
    consentTerms: formData.get("consentTerms") === "on",
    consentAiProcessing: formData.get("consentAiProcessing") === "on",
    consentRecording: formData.get("consentRecording") === "on",
    consentMarketing: formData.get("consentMarketing") === "on",
  };
  const applicant = formData.has("contactEmail") || formData.has("specialties") ? parseApplicantProfile(formData) : undefined;
  if (applicant === null) return {error:applicantProfileError(input.feedbackLanguage)};
  const errors = validateOnboarding(input);
  if (errors.length) return { error: errors[0] };

  const supabase = await createClient();
  if (!supabase) return { error: "Sign-in is temporarily unavailable. Please try again later." };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/onboarding");

  const { error: profileError } = await supabase.from("profiles").upsert({
    id: user.id,
    display_name: input.displayName.trim(),
    feedback_language: input.feedbackLanguage,
    ...(applicant ? {...applicant, applicant_profile_saved:true, specialty:applicant.specialties[0] ?? null} : {}),
  });
  if (profileError) return { error: "Could not save profile. Please retry." };

  const { error: consentError } = await supabase.from("consents").insert(
    consentRecords(input).map((r) => ({ ...r, owner_id: user.id })),
  );
  if (consentError) return { error: "Could not save consents. Please retry." };

  const grant = await issuePilotGrant();
  if (!grant.ok && grant.inviteOnly)
    return { pilotNotice: "Your account is ready. The pilot is invite-only right now — if you were selected, make sure you signed up with the email you were invited with. Pilot spots are offered through our survey; watch for the next round." };
  if (!grant.ok)
    return { grantWarning: "Profile saved, but we could not load pilot access. Reload to try again." };
  redirect("/dashboard");
}

export interface SettingsState { error?: string; saved?: boolean }

/** Update personal account settings (display name + feedback language).
 * Own profile row only, enforced by RLS. */
export async function updateSettings(
  _prev: SettingsState, formData: FormData,
): Promise<SettingsState> {
  const input = {
    displayName: String(formData.get("displayName") ?? ""),
    feedbackLanguage: String(formData.get("feedbackLanguage") ?? ""),
  };
  const applicant = formData.has("contactEmail") || formData.has("specialties") ? parseApplicantProfile(formData) : undefined;
  if (applicant === null) return {error:applicantProfileError(input.feedbackLanguage)};
  const errors = validateProfileSettings(input);
  if (errors.length) return { error: errors[0] };

  const supabase = await createClient();
  if (!supabase) return { error: "Sign-in is temporarily unavailable. Please try again later." };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/settings");

  const { error } = await supabase.from("profiles").upsert({
    id: user.id,
    display_name: input.displayName.trim(),
    feedback_language: input.feedbackLanguage,
    ...(applicant ? {...applicant, applicant_profile_saved:true, specialty:applicant.specialties[0] ?? null} : {}),
    ...(applicant === undefined && formData.has("specialty") ? {specialty:String(formData.get("specialty")??"").trim() || null} : {}),
  });
  if (error) return { error: "Could not save settings. Please retry." };
  revalidatePath("/", "layout");
  return { saved: true };
}

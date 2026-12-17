"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { consentRecords, validateOnboarding, validateProfileSettings } from "@/lib/auth/validation";
import {
  ensurePilotGrant, type PilotGrantRepository, type PilotGrantRow,
} from "@/lib/auth/pilot-grant";

export async function signOut() {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/");
}

/** Issue the one-session pilot grant via service role. Idempotent.
 * Honest failure when SUPABASE_SERVICE_ROLE_KEY is absent. */
export async function issuePilotGrant(ownerId: string):
  Promise<{ ok: true; created: boolean } | { ok: false; error: string }> {
  const service = createServiceClient();
  if (!service)
    return { ok: false, error: "Pilot grant service is not configured (missing SUPABASE_SERVICE_ROLE_KEY)." };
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
  try {
    const { created } = await ensurePilotGrant(repo, ownerId);
    return { ok: true, created };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Pilot grant failed." };
  }
}

export interface OnboardingState { error?: string; grantWarning?: string }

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
  const errors = validateOnboarding(input);
  if (errors.length) return { error: errors.join(" ") };

  const supabase = await createClient();
  if (!supabase) return { error: "Accounts are not configured yet on this deployment." };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/onboarding");

  const { error: profileError } = await supabase.from("profiles").upsert({
    id: user.id,
    display_name: input.displayName.trim(),
    feedback_language: input.feedbackLanguage,
  });
  if (profileError) return { error: `Could not save profile: ${profileError.message}` };

  const { error: consentError } = await supabase.from("consents").insert(
    consentRecords(input).map((r) => ({ ...r, owner_id: user.id })),
  );
  if (consentError) return { error: `Could not save consents: ${consentError.message}` };

  const grant = await issuePilotGrant(user.id);
  if (!grant.ok)
    return { grantWarning: `Profile saved, but your free pilot session could not be issued yet: ${grant.error}` };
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
  const errors = validateProfileSettings(input);
  if (errors.length) return { error: errors.join(" ") };

  const supabase = await createClient();
  if (!supabase) return { error: "Accounts are not configured yet on this deployment." };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/settings");

  const { error } = await supabase.from("profiles").upsert({
    id: user.id,
    display_name: input.displayName.trim(),
    feedback_language: input.feedbackLanguage,
  });
  if (error) return { error: `Could not save settings: ${error.message}` };
  return { saved: true };
}

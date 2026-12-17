/** Pure validation for auth + onboarding (B03). No I/O; unit-tested. */

export const FEEDBACK_LANGUAGE_CODES = ["en", "zh-Hant"] as const;
export type FeedbackLanguage = (typeof FEEDBACK_LANGUAGE_CODES)[number];
export const POLICY_VERSION = "2026-12-17-draft";

export interface CredentialsInput { email: string; password: string }
export function validateCredentials(input: CredentialsInput): string[] {
  const errors: string[] = [];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim()))
    errors.push("Enter a valid email address.");
  if (input.password.length < 8)
    errors.push("Password must be at least 8 characters.");
  return errors;
}
export function validateEmail(email: string): string[] {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ? [] : ["Enter a valid email address."];
}

export interface OnboardingInput {
  displayName: string;
  feedbackLanguage: string;
  consentTerms: boolean;
  consentAiProcessing: boolean;
  consentRecording: boolean;
  consentMarketing: boolean;
}
export interface ProfileSettingsInput {
  displayName: string;
  feedbackLanguage: string;
}
/** Shared by onboarding and account settings (/settings). */
export function validateProfileSettings(input: ProfileSettingsInput): string[] {
  const errors: string[] = [];
  const name = input.displayName.trim();
  if (name.length < 1) errors.push("Display name is required.");
  if (name.length > 80) errors.push("Display name must be 80 characters or fewer.");
  if (!(FEEDBACK_LANGUAGE_CODES as readonly string[]).includes(input.feedbackLanguage))
    errors.push("Choose a feedback language (English or 繁體中文).");
  return errors;
}

export function validateOnboarding(input: OnboardingInput): string[] {
  const errors: string[] = validateProfileSettings(input);
  if (!input.consentTerms) errors.push("You must accept the terms to continue.");
  if (!input.consentAiProcessing)
    errors.push("AI processing consent is required: your answers are sent to an AI provider to generate feedback.");
  return errors;
}

export type ConsentType = "terms" | "ai_processing" | "recording" | "marketing";
export interface ConsentRecord {
  consent_type: ConsentType; policy_version: string; granted: boolean;
}
/** Recording/marketing are separate, optional, never bundled with required consents. */
export function consentRecords(input: OnboardingInput): ConsentRecord[] {
  return [
    { consent_type: "terms", policy_version: POLICY_VERSION, granted: input.consentTerms },
    { consent_type: "ai_processing", policy_version: POLICY_VERSION, granted: input.consentAiProcessing },
    { consent_type: "recording", policy_version: POLICY_VERSION, granted: input.consentRecording },
    { consent_type: "marketing", policy_version: POLICY_VERSION, granted: input.consentMarketing },
  ];
}

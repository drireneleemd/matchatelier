"use client";
import {useLocale} from "./LocaleProvider";
import {sessionPolicyCopy} from "@/lib/sessions/policy-copy";
import ApplicantProfileFields from "./ApplicantProfileFields";
import type { ApplicantProfile } from "@/lib/profile/validation";
import { CoachingCopy } from "@/components/CoachingCopy";


import { useActionState } from "react";
import { completeOnboarding, type OnboardingState } from "@/app/auth/actions";

export default function OnboardingForm({profile,accountEmail=""}:{profile?:Partial<ApplicantProfile>;accountEmail?:string}) {
  const copy=sessionPolicyCopy[useLocale()];
  const [state, action, pending] = useActionState<OnboardingState, FormData>(
    completeOnboarding, {});
  return (
    <form action={action} className="auth-form profile-form">
      <header className="page-heading"><p className="eyebrow"><CoachingCopy text="Your next chapter" /></p><h1><CoachingCopy text="Welcome to MatchAtelier" /></h1></header>
      <p>{copy.free}</p><p>{copy.scope}</p><p>{copy.locked}</p>
      <label htmlFor="displayName"><CoachingCopy text="Display name" /></label>
      <input id="displayName" name="displayName" type="text" required maxLength={80}
        autoComplete="name" />
      <label htmlFor="feedbackLanguage"><CoachingCopy text="Feedback language" /></label>
      <select id="feedbackLanguage" name="feedbackLanguage" defaultValue="en">
        <option value="en">English</option>
        <option value="zh-Hant">繁體中文</option>
      </select>
      <ApplicantProfileFields profile={profile} accountEmail={accountEmail}/>
      <fieldset>
        <legend><CoachingCopy text="Consents" /></legend>
        <label className="checkbox">
          <input type="checkbox" name="consentTerms" required /><CoachingCopy text="I accept the terms of use. (required)" /></label>
        <label className="checkbox">
          <input type="checkbox" name="consentAiProcessing" required /><CoachingCopy text="I consent to my answers being processed by an AI provider to generate feedback. (required)" /></label>
        <label className="checkbox">
          <input type="checkbox" name="consentRecording" /><CoachingCopy text="I consent to audio recording features when they launch. (optional)" /></label>
        <label className="checkbox">
          <input type="checkbox" name="consentMarketing" /><CoachingCopy text="Email me product updates. (optional)" /></label>
      </fieldset>
      {state.error && <p role="alert" className="form-error"><CoachingCopy text={state.error} notice /></p>}
      {state.grantWarning && <p role="status" className="form-notice"><CoachingCopy text={state.grantWarning} notice /></p>}
      {state.pilotNotice && (
        <p role="status" className="form-notice">
          <CoachingCopy text={state.pilotNotice} notice />{" "}
          <a href="/dashboard"><CoachingCopy text="Continue to your dashboard →" /></a>
        </p>
      )}
      <button type="submit" disabled={pending}>
        <CoachingCopy text={pending ? "Saving…" : "Save and start"} />
      </button>
    </form>
  );
}

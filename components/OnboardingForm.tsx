"use client";

import { useActionState } from "react";
import { completeOnboarding, type OnboardingState } from "@/app/auth/actions";

export default function OnboardingForm() {
  const [state, action, pending] = useActionState<OnboardingState, FormData>(
    completeOnboarding, {});
  return (
    <form action={action} className="auth-form">
      <h1>Welcome to MatchAtelier</h1>
      <p>Set up your profile. Your free pilot includes one full
        8-question interview session with the entire feature set.</p>
      <label htmlFor="displayName">Display name</label>
      <input id="displayName" name="displayName" type="text" required maxLength={80}
        autoComplete="name" />
      <label htmlFor="feedbackLanguage">Feedback language</label>
      <select id="feedbackLanguage" name="feedbackLanguage" defaultValue="en">
        <option value="en">English</option>
        <option value="zh-Hant">繁體中文</option>
      </select>
      <fieldset>
        <legend>Consents</legend>
        <label className="checkbox">
          <input type="checkbox" name="consentTerms" required />
          I accept the terms of use. (required)
        </label>
        <label className="checkbox">
          <input type="checkbox" name="consentAiProcessing" required />
          I consent to my answers being processed by an AI provider to
          generate feedback. (required)
        </label>
        <label className="checkbox">
          <input type="checkbox" name="consentRecording" />
          I consent to audio recording features when they launch. (optional)
        </label>
        <label className="checkbox">
          <input type="checkbox" name="consentMarketing" />
          Email me product updates. (optional)
        </label>
      </fieldset>
      {state.error && <p role="alert" className="form-error">{state.error}</p>}
      {state.grantWarning && <p role="status" className="form-notice">{state.grantWarning}</p>}
      {state.pilotNotice && (
        <p role="status" className="form-notice">
          {state.pilotNotice}{" "}
          <a href="/dashboard">Continue to your dashboard →</a>
        </p>
      )}
      <button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save and start"}
      </button>
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { updateSettings, type SettingsState } from "@/app/auth/actions";
import { FEEDBACK_LANGUAGES } from "@/lib/site";

export default function SettingsForm({
  displayName,
  feedbackLanguage,
}: {
  displayName: string;
  feedbackLanguage: string;
}) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(
    updateSettings, {});
  return (
    <form action={action} className="auth-form">
      <h1>Account settings</h1>
      <label htmlFor="displayName">Display name</label>
      <input id="displayName" name="displayName" type="text" required
        maxLength={80} autoComplete="name" defaultValue={displayName} />
      <label htmlFor="feedbackLanguage">Feedback language</label>
      <select id="feedbackLanguage" name="feedbackLanguage"
        defaultValue={feedbackLanguage}>
        {FEEDBACK_LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>{l.label}</option>
        ))}
      </select>
      {state.error && <p role="alert" className="form-error">{state.error}</p>}
      {state.saved && <p role="status" className="form-notice">Settings saved.</p>}
      <button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save settings"}
      </button>
    </form>
  );
}

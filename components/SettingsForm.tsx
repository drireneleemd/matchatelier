"use client";
import ApplicantProfileFields from "./ApplicantProfileFields";
import type { ApplicantProfile } from "@/lib/profile/validation";
import { CoachingCopy } from "./CoachingCopy";

import { useMessages } from "./LocaleProvider";
import { useActionState, useState } from "react";
import { updateSettings, type SettingsState } from "@/app/auth/actions";
import { FEEDBACK_LANGUAGES } from "@/lib/site";

export default function SettingsForm({
  displayName,
  feedbackLanguage,
  specialty = "",
  profile,
  accountEmail = "",
}: {
  displayName: string;
  feedbackLanguage: string;
  specialty?: string;
  profile?: Partial<ApplicantProfile>;
  accountEmail?: string;
}) {
  const t = useMessages();
  // Controlled input survives React action form resets. A refreshed server
  // profile remains authoritative without remounting or losing other fields.
  const [language, setLanguage] = useState({ source: feedbackLanguage, value: feedbackLanguage });
  if (language.source !== feedbackLanguage) {
    setLanguage({ source: feedbackLanguage, value: feedbackLanguage });
  }
  const [state, action, pending] = useActionState<SettingsState, FormData>(
    updateSettings, {});
  return (
    <form action={action} className="auth-form profile-form" onReset={event => event.preventDefault()}>
      <header className="page-heading"><p className="eyebrow">{t.profileEyebrow}</p><h1>{t.accountSettings}</h1><p className="lede">{t.profileIntro}</p></header>
      <label htmlFor="displayName">{t.displayName}</label>
      <input id="displayName" name="displayName" type="text" required
        maxLength={80} autoComplete="name" defaultValue={displayName} />
      <ApplicantProfileFields profile={profile ?? {specialties:specialty?[specialty]:[]}} accountEmail={accountEmail} />
      <label htmlFor="feedbackLanguage">{t.language}</label>
      <select id="feedbackLanguage" name="feedbackLanguage"
        value={language.value} disabled={pending}
        onChange={event => setLanguage({ source: feedbackLanguage, value: event.target.value })}>
        {FEEDBACK_LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>{l.label}</option>
        ))}
      </select>
      <p>{t.languageRule}</p>
      {state.error && <p role="alert" className="form-error"><CoachingCopy text={state.error} notice /></p>}
      {state.saved && <p role="status" className="form-notice">{t.saved}</p>}
      <button type="submit" disabled={pending}>
        {pending ? t.saving : t.saveSettings}
      </button>
    </form>
  );
}

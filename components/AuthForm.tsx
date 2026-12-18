"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLocale } from "@/components/LocaleProvider";
import { coachingText } from "@/lib/i18n/coaching";
import { validateCredentials, validateEmail } from "@/lib/auth/validation";
import { safeNextPath } from "@/lib/auth/routes";

type Mode = "login" | "signup" | "forgot";
const TITLES: Record<Mode, string> = {
  login: "Sign in", signup: "Create your account", forgot: "Reset your password",
};

export default function AuthForm({ mode, next }: { mode: Mode; next?: string }) {
  const locale = useLocale();
  const t = (text: string) => coachingText(locale, text);
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const configured = createClient() !== null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null); setNotice(null);
    const supabase = createClient();
    if (!supabase) { setError(t("Accounts are not configured yet on this deployment. Please check back soon.")); return; }
    const errors = mode === "forgot"
      ? validateEmail(email) : validateCredentials({ email, password });
    if (errors.length) { setError(t(mode === "forgot" ? "Please check your email address." : "Please check your email and password. Password must be at least 8 characters.")); return; }
    setBusy(true);
    try {
      const origin = window.location.origin;
      if (mode === "signup") {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNextPath(next, "/onboarding"))}` },
        });
        if (err) throw err;
        if (!data.session)
          setNotice(t("Check your email to verify your account, then sign in."));
        else router.push("/onboarding");
      } else if (mode === "login") {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(), password,
        });
        if (err) throw err;
        router.push(safeNextPath(next));
        router.refresh();
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(
          email.trim(), { redirectTo: `${origin}/reset-password` });
        if (err) throw err;
        setNotice(t("If an account exists for that email, a password reset link is on its way."));
      }
    } catch {
      setError(t("Something went wrong. Try again."));
    } finally { setBusy(false); }
  }

  if (!configured)
    return <p role="status" className="card">{t("Accounts are not configured yet on this deployment. Please check back soon.")}</p>;

  return (
    <form onSubmit={onSubmit} className="auth-form" noValidate>
      <h1>{t(TITLES[mode])}</h1>
      <label htmlFor="email">{t("Email")}</label>
      <input id="email" type="email" autoComplete="email" required
        value={email} onChange={(e) => setEmail(e.target.value)} />
      {mode !== "forgot" && (<>
        <label htmlFor="password">{t("Password")}</label>
        <input id="password" type="password" required minLength={8}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          value={password} onChange={(e) => setPassword(e.target.value)} />
      </>)}
      {error && <p role="alert" className="form-error">{error}</p>}
      {notice && <p role="status" className="form-notice">{notice}</p>}
      <button type="submit" disabled={busy}>
        {busy ? t("Working…") : t(TITLES[mode])}
      </button>
      <p className="auth-links">
        {mode === "login" && (<>
          <Link href="/signup">{t("Create account")}</Link>{" · "}
          <Link href="/forgot-password">{t("Forgot password?")}</Link>
        </>)}
        {mode === "signup" && <Link href="/login">{t("Already have an account? Sign in")}</Link>}
        {mode === "forgot" && <Link href="/login">{t("Back to sign in")}</Link>}
      </p>
    </form>
  );
}

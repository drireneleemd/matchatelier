"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { AUTH_NOT_CONFIGURED_MESSAGE } from "@/lib/auth/config";
import { validateCredentials, validateEmail } from "@/lib/auth/validation";
import { safeNextPath } from "@/lib/auth/routes";

type Mode = "login" | "signup" | "forgot";
const TITLES: Record<Mode, string> = {
  login: "Sign in", signup: "Create your account", forgot: "Reset your password",
};

export default function AuthForm({ mode, next }: { mode: Mode; next?: string }) {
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
    if (!supabase) { setError(AUTH_NOT_CONFIGURED_MESSAGE); return; }
    const errors = mode === "forgot"
      ? validateEmail(email) : validateCredentials({ email, password });
    if (errors.length) { setError(errors.join(" ")); return; }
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
          setNotice("Check your email to verify your account, then sign in.");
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
        setNotice("If an account exists for that email, a password reset link is on its way.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally { setBusy(false); }
  }

  if (!configured)
    return <p role="status" className="card">{AUTH_NOT_CONFIGURED_MESSAGE}</p>;

  return (
    <form onSubmit={onSubmit} className="auth-form" noValidate>
      <h1>{TITLES[mode]}</h1>
      <label htmlFor="email">Email</label>
      <input id="email" type="email" autoComplete="email" required
        value={email} onChange={(e) => setEmail(e.target.value)} />
      {mode !== "forgot" && (<>
        <label htmlFor="password">Password</label>
        <input id="password" type="password" required minLength={8}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          value={password} onChange={(e) => setPassword(e.target.value)} />
      </>)}
      {error && <p role="alert" className="form-error">{error}</p>}
      {notice && <p role="status" className="form-notice">{notice}</p>}
      <button type="submit" disabled={busy}>
        {busy ? "Working…" : TITLES[mode]}
      </button>
      <p className="auth-links">
        {mode === "login" && (<>
          <Link href="/signup">Create account</Link>{" · "}
          <Link href="/forgot-password">Forgot password?</Link>
        </>)}
        {mode === "signup" && <Link href="/login">Already have an account? Sign in</Link>}
        {mode === "forgot" && <Link href="/login">Back to sign in</Link>}
      </p>
    </form>
  );
}

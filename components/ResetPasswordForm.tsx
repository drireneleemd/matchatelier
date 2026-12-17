"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { AUTH_NOT_CONFIGURED_MESSAGE } from "@/lib/auth/config";

function Inner() {
  const router = useRouter();
  const code = useSearchParams().get("code");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    createClient() ? null : AUTH_NOT_CONFIGURED_MESSAGE);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    (async () => {
      if (code) {
        const { error: err } = await supabase.auth.exchangeCodeForSession(code);
        if (err) { setError("This reset link is invalid or expired. Request a new one."); return; }
      }
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) setError("This reset link is invalid or expired. Request a new one.");
      else setReady(true);
    })();
  }, [code]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) return;
    if (password.length < 8) { setError("Password must be at least 8 characters."); return; }
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) setError(err.message);
    else router.push("/dashboard");
  }

  return (
    <form onSubmit={onSubmit} className="auth-form" noValidate>
      <h1>Set a new password</h1>
      <label htmlFor="password">New password</label>
      <input id="password" type="password" autoComplete="new-password" required
        minLength={8} value={password} disabled={!ready}
        onChange={(e) => setPassword(e.target.value)} />
      {error && <p role="alert" className="form-error">{error}</p>}
      <button type="submit" disabled={!ready || busy}>
        {busy ? "Working…" : "Update password"}
      </button>
    </form>
  );
}
export default function ResetPasswordForm() {
  return <Suspense><Inner /></Suspense>;
}

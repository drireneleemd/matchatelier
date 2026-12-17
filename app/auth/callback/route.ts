import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth/routes";

/** Email-verification / auth callback: exchange the code for a session,
 * create a bare profile on first login, route incomplete profiles to
 * onboarding. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"), "/onboarding");
  const supabase = await createClient();
  if (!supabase)
    return NextResponse.redirect(`${origin}/login?error=auth-not-configured`);
  if (!code)
    return NextResponse.redirect(`${origin}/login?error=missing-code`);
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error)
    return NextResponse.redirect(`${origin}/login?error=verification-failed`);
  const { data: { user } } = await supabase.auth.getUser();
  if (!user)
    return NextResponse.redirect(`${origin}/login?error=verification-failed`);
  const { data: profile } = await supabase.from("profiles")
    .select("id,display_name").eq("id", user.id).maybeSingle();
  if (!profile) {
    await supabase.from("profiles").insert({ id: user.id });
    return NextResponse.redirect(`${origin}/onboarding`);
  }
  if (!profile.display_name)
    return NextResponse.redirect(`${origin}/onboarding`);
  return NextResponse.redirect(`${origin}${next}`);
}

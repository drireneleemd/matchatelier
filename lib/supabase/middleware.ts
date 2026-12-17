import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicSupabaseConfig } from "@/lib/auth/config";
import { decideRouteAccess } from "@/lib/auth/routes";

/** Refresh the Supabase session cookie and enforce protected routes.
 * No-op (except protected-route redirect to the honest login state)
 * when auth env vars are not configured. */
export async function updateSession(request: NextRequest) {
  const config = getPublicSupabaseConfig();
  const pathname = request.nextUrl.pathname;
  if (!config) {
    const decision = decideRouteAccess(pathname, { configured: false, authenticated: false });
    if (decision.action === "redirect")
      return NextResponse.redirect(new URL(decision.to, request.url));
    return NextResponse.next({ request });
  }
  let response = NextResponse.next({ request });
  const supabase = createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await supabase.auth.getUser();
  const decision = decideRouteAccess(pathname, {
    configured: true, authenticated: Boolean(user),
  });
  if (decision.action === "redirect") {
    const redirect = NextResponse.redirect(new URL(decision.to, request.url));
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }
  return response;
}

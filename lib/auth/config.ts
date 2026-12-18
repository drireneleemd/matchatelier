/** Supabase auth configuration detection (B03).
 * The app must build/render without env vars (Vercel env not set yet):
 * auth pages then show an honest "auth not configured" state. */
export interface PublicSupabaseConfig { url: string; anonKey: string }

export function getPublicSupabaseConfig(
  // Direct references are required for Next.js client build-time substitution.
  // Do not alias process.env or use dynamic property names here.
  env: Record<string, string | undefined> = {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  },
): PublicSupabaseConfig | null {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}
export function isAuthConfigured(
  env?: Record<string, string | undefined>,
): boolean { return getPublicSupabaseConfig(env) !== null; }
export function hasServiceRoleKey(
  env: Record<string, string | undefined> = process.env,
): boolean { return Boolean(env.SUPABASE_SERVICE_ROLE_KEY?.trim()); }
export const AUTH_NOT_CONFIGURED_MESSAGE =
  "Accounts are not configured yet on this deployment. Please check back soon.";

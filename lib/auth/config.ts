/** Supabase auth configuration detection (B03).
 * The app must build/render without env vars (Vercel env not set yet):
 * auth pages then show an honest "auth not configured" state. */
export interface PublicSupabaseConfig { url: string; anonKey: string }

export function getPublicSupabaseConfig(
  env: Record<string, string | undefined> = process.env,
): PublicSupabaseConfig | null {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}
export function isAuthConfigured(
  env: Record<string, string | undefined> = process.env,
): boolean { return getPublicSupabaseConfig(env) !== null; }
export function hasServiceRoleKey(
  env: Record<string, string | undefined> = process.env,
): boolean { return Boolean(env.SUPABASE_SERVICE_ROLE_KEY?.trim()); }
export const AUTH_NOT_CONFIGURED_MESSAGE =
  "Accounts are not configured yet on this deployment. Please check back soon.";

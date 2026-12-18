import { afterEach, expect, it, vi } from "vitest";
import { getPublicSupabaseConfig, isAuthConfigured } from "@/lib/auth/config";

afterEach(() => vi.unstubAllEnvs());

it("default helpers read the public pair without an env alias", () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", " https://synthetic.supabase.co ");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", " synthetic-anon ");
  expect(getPublicSupabaseConfig()).toEqual({ url: "https://synthetic.supabase.co", anonKey: "synthetic-anon" });
  expect(isAuthConfigured()).toBe(true);
  // Explicit injection remains authoritative, never merged with ambient env.
  expect(getPublicSupabaseConfig({})).toBeNull();
  expect(isAuthConfigured({})).toBe(false);
});

it.each(["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"])("fails closed for missing/blank %s", (key) => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://synthetic.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "synthetic-anon");
  vi.stubEnv(key, undefined);
  expect(getPublicSupabaseConfig()).toBeNull();
  expect(isAuthConfigured()).toBe(false);
  vi.stubEnv(key, "   ");
  expect(getPublicSupabaseConfig()).toBeNull();
});

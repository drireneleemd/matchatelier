"use client";
import { createBrowserClient } from "@supabase/ssr";
import { getPublicSupabaseConfig } from "@/lib/auth/config";

/** Browser client, or null when auth env vars are not configured. */
export function createClient() {
  const config = getPublicSupabaseConfig();
  if (!config) return null;
  return createBrowserClient(config.url, config.anonKey);
}

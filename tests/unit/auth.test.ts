import { describe, expect, it } from "vitest";
import { getPublicSupabaseConfig, isAuthConfigured } from "@/lib/auth/config";
import {
  consentRecords, validateCredentials, validateOnboarding, validateProfileSettings,
  type OnboardingInput,
} from "@/lib/auth/validation";
import { decideRouteAccess, isProtectedPath, safeNextPath } from "@/lib/auth/routes";
import {
  ensurePilotGrant, InMemoryPilotGrantRepository, PILOT_GRANT_FEATURES,
} from "@/lib/auth/pilot-grant";

const validOnboarding: OnboardingInput = {
  displayName: "Synthetic Applicant", feedbackLanguage: "zh-Hant",
  consentTerms: true, consentAiProcessing: true,
  consentRecording: false, consentMarketing: false,
};

describe("auth config (B03)", () => {
  it("unconfigured without env vars, configured with both public vars", () => {
    expect(isAuthConfigured({})).toBe(false);
    expect(getPublicSupabaseConfig({ NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co" })).toBeNull();
    expect(isAuthConfigured({
      NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
    })).toBe(true);
  });
});

describe("credential + onboarding validation (B03)", () => {
  it("rejects bad email and short password", () => {
    expect(validateCredentials({ email: "nope", password: "short" })).toHaveLength(2);
    expect(validateCredentials({ email: "a@b.co", password: "longenough" })).toEqual([]);
  });
  it("accepts valid onboarding with optional consents declined", () => {
    expect(validateOnboarding(validOnboarding)).toEqual([]);
  });
  it("requires name, known language, terms and AI consent", () => {
    const errors = validateOnboarding({
      ...validOnboarding, displayName: " ", feedbackLanguage: "fr",
      consentTerms: false, consentAiProcessing: false,
    });
    expect(errors).toHaveLength(4);
  });
  it("consent records keep optional consents separate and unbundled", () => {
    const records = consentRecords(validOnboarding);
    expect(records.map((r) => [r.consent_type, r.granted])).toEqual([
      ["terms", true], ["ai_processing", true],
      ["recording", false], ["marketing", false],
    ]);
    expect(records.every((r) => r.policy_version.length > 0)).toBe(true);
  });
});

describe("protected routes (B03)", () => {
  it("protects workspaces and onboarding only", () => {
    for (const p of ["/dashboard", "/practice", "/feedback", "/story", "/onboarding", "/settings", "/practice/x"])
      expect(isProtectedPath(p)).toBe(true);
    for (const p of ["/", "/login", "/signup", "/practices"])
      expect(isProtectedPath(p)).toBe(false);
  });
  it("redirects unauthenticated to login with next, allows authenticated", () => {
    expect(decideRouteAccess("/practice", { configured: true, authenticated: false }))
      .toEqual({ action: "redirect", to: "/login?next=%2Fpractice" });
    expect(decideRouteAccess("/practice", { configured: true, authenticated: true }))
      .toEqual({ action: "allow" });
    expect(decideRouteAccess("/", { configured: false, authenticated: false }))
      .toEqual({ action: "allow" });
  });
  it("unconfigured auth redirects protected routes to honest login state", () => {
    const d = decideRouteAccess("/story", { configured: false, authenticated: false });
    expect(d.action).toBe("redirect");
    if (d.action === "redirect") expect(d.to).toContain("auth-not-configured");
  });
  it("safeNextPath blocks open redirects", () => {
    expect(safeNextPath("/feedback")).toBe("/feedback");
    expect(safeNextPath("//evil.example")).toBe("/dashboard");
    expect(safeNextPath("https://evil.example")).toBe("/dashboard");
    expect(safeNextPath(null)).toBe("/dashboard");
  });
});

describe("pilot grant issuance (B03)", () => {
  it("issues exactly one pilot grant; second call is idempotent", async () => {
    const repo = new InMemoryPilotGrantRepository();
    const first = await ensurePilotGrant(repo, "user-1");
    const second = await ensurePilotGrant(repo, "user-1");
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.grant.id).toBe(first.grant.id);
    expect(repo.rows).toHaveLength(1);
    expect(first.grant).toMatchObject({
      source: "pilot", plan_id: "pilot_free", session_allowance: 1,
      features: PILOT_GRANT_FEATURES,
    });
    expect(first.grant.features.human_feedback).toBe(false);
  });
  it("different users each get their own grant", async () => {
    const repo = new InMemoryPilotGrantRepository();
    await ensurePilotGrant(repo, "user-1");
    const other = await ensurePilotGrant(repo, "user-2");
    expect(other.created).toBe(true);
    expect(repo.rows).toHaveLength(2);
  });
});

describe("account settings (CEO UI fix 2026-12-17)", () => {
  it("validates display name + feedback language for /settings", () => {
    expect(validateProfileSettings({ displayName: "Irene", feedbackLanguage: "zh-Hant" })).toEqual([]);
    expect(validateProfileSettings({ displayName: " ", feedbackLanguage: "fr" })).toHaveLength(2);
  });
  it("/settings is a protected path", () => {
    expect(isProtectedPath("/settings")).toBe(true);
    expect(decideRouteAccess("/settings", { configured: true, authenticated: false }))
      .toEqual({ action: "redirect", to: "/login?next=%2Fsettings" });
  });
});

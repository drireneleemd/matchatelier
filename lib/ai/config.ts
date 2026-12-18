/**
 * AI configuration from env (B07). Server-only.
 *
 * - AI_PROVIDER: "openai" (default) | "fake" (tests/dev only)
 * - AI_MODEL: default "gpt-5.4-mini"
 * - OPENAI_API_KEY: server-only secret, never client-visible
 * - AI_MONTHLY_CAP_USD: configured cap, default 50; atomic enforcement pending A2
 * - AI_SESSION_TOKEN_BUDGET: per-session token ceiling, default 60000
 * - AI_MAX_OUTPUT_TOKENS: per-call output ceiling, default 1400
 */

export interface AiConfig {
  providerName: string;
  model: string;
  apiKey: string | null;
  monthlyCapUsd: number;
  sessionTokenBudget: number;
  maxOutputTokens: number;
}

function positiveNumber(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function getAiConfig(
  env: Record<string, string | undefined> = process.env,
): AiConfig {
  const providerName = (env.AI_PROVIDER?.trim() || "openai").toLowerCase();
  return {
    providerName,
    model:
      env.AI_MODEL?.trim() ||
      (providerName === "fake" ? "fake" : "gpt-5.4-mini"),
    apiKey: env.OPENAI_API_KEY?.trim() || null,
    monthlyCapUsd: Math.min(positiveNumber(env.AI_MONTHLY_CAP_USD, 50), 50),
    sessionTokenBudget: Math.floor(
      positiveNumber(env.AI_SESSION_TOKEN_BUDGET, 60_000),
    ),
    maxOutputTokens: Math.floor(
      positiveNumber(env.AI_MAX_OUTPUT_TOKENS, 1400),
    ),
  };
}

/** Why AI cannot run right now, or null when it can. */
export function aiUnavailableReason(config: AiConfig): string | null {
  if (config.providerName === "fake") return null;
  if (config.providerName === "openai") {
    return config.apiKey
      ? null
      : "Feedback is temporarily unavailable. Please try again later.";
  }
  return `AI provider "${config.providerName}" is not supported yet.`;
}

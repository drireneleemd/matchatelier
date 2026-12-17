import { aiUnavailableReason, getAiConfig, type AiConfig } from "./config";
import { FakeAiProvider } from "./fake";
import { OpenAiProvider } from "./openai";
import type { AiProvider } from "./types";

export * from "./types";
export { getAiConfig, aiUnavailableReason, type AiConfig } from "./config";

/**
 * Build the configured provider, or null with an honest reason
 * (missing key / unknown provider). Adding a vendor = one new
 * AiProvider implementation + one branch here + AI_PROVIDER env.
 */
export function createAiProvider(
  config: AiConfig = getAiConfig(),
): { provider: AiProvider; config: AiConfig } | { provider: null; config: AiConfig; reason: string } {
  const reason = aiUnavailableReason(config);
  if (reason) return { provider: null, config, reason };
  if (config.providerName === "fake") {
    return { provider: new FakeAiProvider(), config };
  }
  // openai (apiKey presence checked by aiUnavailableReason)
  return {
    provider: new OpenAiProvider(config.model, config.apiKey as string),
    config,
  };
}

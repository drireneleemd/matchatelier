/**
 * Per-model price table for cost estimation and the monthly cap
 * (B07). USD per 1M tokens, checked 2026-12-17. Unknown models use
 * a conservative default so the cap errs on the safe side. Update
 * here when adding a provider/model; billing truth is the vendor
 * invoice, this only drives caps and usage logging.
 */
export interface ModelPrice {
  inputPerMillion: number;
  outputPerMillion: number;
}

const PRICES: Record<string, ModelPrice> = {
  // OpenAI (checked 2026-12-17)
  "gpt-5.4-mini": { inputPerMillion: 0.75, outputPerMillion: 4.5 },
  // Anthropic (checked 2026-12-17)
  "claude-sonnet-5-5": { inputPerMillion: 2, outputPerMillion: 10 },
  "claude-haiku-5-5": { inputPerMillion: 0.1, outputPerMillion: 0.5 },
  // Google (checked 2026-12-17)
  "gemini-3.5-flash-lite": { inputPerMillion: 0.3, outputPerMillion: 2.5 },
  // Fake provider: free, for tests/dev only.
  fake: { inputPerMillion: 0, outputPerMillion: 0 },
};

const DEFAULT_PRICE: ModelPrice = {
  inputPerMillion: 2,
  outputPerMillion: 10,
};

export function priceForModel(model: string): ModelPrice {
  return PRICES[model] ?? DEFAULT_PRICE;
}

export function estimateCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number,
): number {
  const price = priceForModel(model);
  return (
    (inputTokens / 1_000_000) * price.inputPerMillion +
    (outputTokens / 1_000_000) * price.outputPerMillion
  );
}

/** Rough upper-bound cost of one full session, for cap pre-checks. */
export function estimateSessionCostUsd(
  model: string,
  sessionTokenBudget: number,
): number {
  // Assume half the budget is output (the expensive side).
  return estimateCostUsd(
    model,
    sessionTokenBudget / 2,
    sessionTokenBudget / 2,
  );
}

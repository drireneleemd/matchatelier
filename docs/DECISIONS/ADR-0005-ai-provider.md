# ADR-0005: AI provider — OpenAI first, vendor-neutral

Date: 2026-12-17. Status: accepted (CEO decision).

CEO: "try OpenAI first, since I build the app using GPT. However,
build it as vendor neutral (swap-able)".

- First provider: OpenAI, default model `gpt-5.4-mini`
  (~US$0.75/US$4.50 per 1M input/output tokens, checked
  2026-12-17; ~7¢ per full 8-question session). Pay-by-usage, no
  subscription; no users = no AI cost.
- Vendor-neutral contract: `lib/ai/types.ts` `AiProvider`
  (analyzeAnswer, summarizeSession, structured JSON). No vendor
  types leak; adding Anthropic/Gemini = one implementation + one
  branch in `lib/ai/index.ts` + `AI_PROVIDER`/`AI_MODEL` env.
- Cost controls: global monthly cap `AI_MONTHLY_CAP_USD`
  (default US$25, inside the ~US$50/month budget), per-session
  token budget, per-call max output tokens. Usage/cost logged to
  audit_events (`ai_usage`); answer content never logged.
- Feedback language from account Settings (en/zh-Hant
  explanations; suggested sentences English).
- Guardrails: no fabricated applicant facts, no Match
  guarantee/probability language — enforced in prompts and output
  validation (`lib/ai/schema.ts`).
- API key: `OPENAI_API_KEY`, server-only env (secure entry, never
  chat/Git/client). Absent key = honest "not configured" UI state.

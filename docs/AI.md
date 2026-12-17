> Current authority: ADR-0007-recorded-pilot.md. Recording REQUIRED; up to 6 questions OR 24 recorded minutes, whichever comes first; no per-answer deadline. Raw audio 7 days; keep accounts; $1/session AI ceiling and $50/month app AI ceiling. A0 blocks interview start/completion until A1/A2. Sunny owns PR #1 and migration 000007.

# AI feedback engine (B07/B08)

Decision: ADR-0005 (OpenAI first, vendor-neutral).

## Architecture

- `lib/ai/types.ts` — vendor-neutral `AiProvider` contract:
  `analyzeAnswer`, `summarizeSession`, structured JSON output.
- `lib/ai/openai.ts` — OpenAI implementation (plain fetch,
  `response_format: json_schema` strict). Key only in the
  Authorization header; never logged. Answer content never logged.
- `lib/ai/fake.ts` — deterministic fake for tests/dev, only when
  `AI_PROVIDER=fake` is set explicitly.
- `lib/ai/schema.ts` — JSON schemas + output validation +
  guardrails (no Match guarantee/probability language, en + 繁中;
  score range; length caps). Invalid output retries once, then
  the job fails honestly.
- `lib/ai/prompts.ts` — vendor-neutral prompts. Feedback language
  from account Settings (en/zh-Hant explanations; suggested
  sentences + follow-ups English). No fabricated applicant facts.
- `lib/feedback/` — job/report service on B02 tables
  (jobs/job_attempts/reports/answer_feedback; AI cost ledger in
  audit_events `ai_usage`).

## Execution model (MVP)

Finishing a session (or Retry on the feedback page) creates the
job row durably, then processes inline in that request
(`maxDuration = 300` on the invoking routes): up to 6 per-answer calls +
1 summary call, sequential. A crash leaves a visible
running/failed job; regeneration is idempotent per session (one
report, job key `analyze-session:<id>:v1`, retries add attempts).
Move to a durable worker when volume/latency requires (B15 spike).

## Cost controls

- `AI_MONTHLY_CAP_USD` (default 50): global cap, pre-checked
  before each generation against month-to-date `ai_usage` cost;
  exceeded = honest paused state, answers saved, session stays
  retryable.
- `AI_SESSION_TOKEN_BUDGET` (default 60000): abort generation if
  cumulative tokens exceed it.
- `AI_MAX_OUTPUT_TOKENS` (default 1400) per call.
- Prices: `lib/ai/pricing.ts` (checked 2026-12-17); vendor
  invoice is billing truth.

## Env vars (Vercel Production + Preview, server-only)

`OPENAI_API_KEY` (required for real feedback; absent = honest
"not configured" state), optional `AI_PROVIDER`, `AI_MODEL`,
`AI_MONTHLY_CAP_USD`, `AI_SESSION_TOKEN_BUDGET`,
`AI_MAX_OUTPUT_TOKENS`. See `.env.example`.

## Swapping provider

1. Implement `AiProvider` in `lib/ai/<vendor>.ts` (reuse prompts +
   schemas + validation).
2. Add one branch in `lib/ai/index.ts` `createAiProvider`.
3. Add model prices in `lib/ai/pricing.ts`.
4. Set `AI_PROVIDER` / `AI_MODEL` / the vendor key env var.
No service/UI changes needed.

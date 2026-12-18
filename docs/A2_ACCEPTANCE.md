# A2 implementation checkpoints
Base: merged PR #3 / 357858182ddcdc53546ce7890447527a25257e13.
Branch: engineering/a2-transcription-jobs. Draft only; do not merge or deploy.

## Checkpoint 1
Vendor-neutral transcription contract, OpenAI gpt-transcribe default and Groq whisper-large-v3 adapters; bounded multipart requests, no internal retries/content logging; verbatim prompt.
Deterministic whole-token um/uh/erm metrics, words*60/duration including pauses, explicit transcript-estimate labels.
Tests added; exact-head CI must be inspected.

## Remaining engineering
- Durable transcript storage, revision/selected-take confirmation and owner-authorized UI before feedback.
- Durable queue enqueue/claim, fenced leases, expiry recovery, bounded retries and scheduler runner.
- Atomic session $1 and app UTC-calendar-month $50 cost holds covering every provider attempt, including uncertain outcomes.
- Atomic complete report publication plus allowance settlement-on-delivery; no settlement on submission.
- Executable PostgreSQL concurrency/authorization/failure tests and browser confirmation behavior.
- Deployment runbook and exact-final-head CI.

## Live-only validation (not yet the only remaining work)
Migration after 000008 (use 000009 for A2), provider credentials/representative audio/filler retention, real Supabase isolation, deployment worker activation and end-to-end delivery.
Director provider selection pending. Groq free-tier eligibility/limits are account-specific; do not assume zero cost.
Official adapter contracts checked 2026-12-17:
https://developers.openai.com/api/docs/guides/speech-to-text
https://console.groq.com/docs/speech-to-text

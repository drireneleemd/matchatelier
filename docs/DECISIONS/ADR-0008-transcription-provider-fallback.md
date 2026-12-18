# ADR-0008: Groq Whisper primary transcription, OpenAI fallback

Status: Accepted by director, 2026-12-17.
Scope: A2 transcription only; does not change ADR-0005 feedback analysis.

## Decision
Default TRANSCRIPTION_PROVIDER=groq in configuration and .env.example.
Use Groq whisper-large-v3 first. On Groq HTTP failure (including 429),
network/timeout unknown outcome, or malformed response, automatically attempt
OpenAI gpt-transcribe once within the current worker lease.
Explicit TRANSCRIPTION_PROVIDER=openai remains supported without reverse fallback.

## Safety and budgets
Invalid input, digest mismatch, stale lease, budget rejection and publication
failure do not trigger fallback. Groq success, including empty speech, does not
trigger fallback. Missing Groq configuration fails closed; missing OpenAI key
does not block a healthy Groq request and produces a safe error if fallback is needed.
Each outbound provider call needs independent atomic cost authorization.
Migration 000014 fences fallback to one dispatch per lease and requires a
previous primary dispatch. Never release the primary unknown-cost hold to fund
fallback. The configured ceiling must cover either provider; fallback can be
denied by session/app limits. Queue retries remain bounded separately.
Persist the successful provider/model; never log provider bodies or secrets.

## Deployment and validation
Director adds GROQ_API_KEY securely in Vercel. OPENAI_API_KEY is required for
fallback. Apply migrations through 000014 only through PM-controlled rollout.
Keep worker disabled and A0 closed until staging acceptance. PR #4 stays draft
and unmerged. Live provider quality, latency, billing and failover validation
remain outstanding; synthetic tests are not live evidence.

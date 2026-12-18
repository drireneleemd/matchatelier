# A2 duration reservations — PR #6
Base main: 98317b5. Engineer writes drafts only. No merge, deploy, migration application,
provider call, worker/scheduler/A0 activation, or production environment mutation performed.

## Billing boundary
Use immutable server-inspected audio_attempts.duration_ms, paired with the existing SHA-256
byte check before authorization. Never use browser recording timers.
Independent primary/fallback holds: ceil(ms/1000) * provider microUSD/second;
Groq has a ten-second per-request billing minimum. Missing/invalid rates, approval,
duration or ceiling stop dispatch. Existing atomic $1/session and $50/UTC-month caps unchanged.
Unknown outcomes, missing billing usage and token-shaped usage retain the complete duration hold.
Explicit usage.type=duration + positive finite seconds settles conservatively rounded duration.
Settlement is job/lease/primary-versus-fallback fenced, idempotent, cannot exceed the hold.
No inference from media duration, transcript length or Groq inference time to actual billed usage.

Analysis previously reserved $0.50 per call despite computing a smaller envelope.
The route now uses that existing request-size/token envelope as the reservation,
still checked against $0.50, with output capped to 1400.
At supplied tariffs: ceil((68096*750000 + 1400*4500000)/1000000) = 57372 microUSD/call.
Seven successful steps = 401604 microUSD. Six 4-minute answers with all Groq primary
outcomes unknown plus all OpenAI fallbacks = 152640 microUSD; total = 554244 ($0.554244).
Three complete transcription rounds plus seven analysis steps = $0.859524.
For arbitrary unequal answer lengths totaling <=1442 seconds (existing two-second
recorder tolerance), conservatively allow <=1502 billable seconds per provider per
round for rounding/minima: three rounds + seven analysis calls <=879240 microUSD.
This is NOT a promise to finish after arbitrary analysis retries, retakes, or manual
recoveries: retained unknown holds consume the cap and additional calls fail closed.
Infrastructure, taxes and non-AI expenses are not included in the AI-only cap.

## Provider verification (2026-12-18)
Groq official docs: whisper-large-v3 $0.111/hour, minimum billed length ten seconds:
https://console.groq.com/docs/speech-to-text
OpenAI model page: gpt-transcribe $0.0045/minute:
https://developers.openai.com/api/docs/models/gpt-transcribe
File transcription guide recommends gpt-transcribe:
https://developers.openai.com/api/docs/guides/speech-to-text
The runbook whisper-1 example is stale; do not change adapter to that model.
API reference permits duration or token usage variants. Only explicit duration
usage is reconciled here; all other variants retain their complete hold:
https://developers.openai.com/api/reference/resources/audio/subresources/transcriptions/methods/create

## Vercel AUDIO_FFPROBE_PATH / FFMPEG_PATH
Repository inspection: inspectAudio executes AUDIO_FFPROBE_PATH. There is no runtime
FFMPEG_PATH reader or pcmMetrics implementation in this repository. AUDIO_FFMPEG_PATH
is used by the integration fixture generator only. Current pace/filler metrics are
transcript-derived, not PCM/acoustic metrics. Setting FFMPEG_PATH will do nothing.
Setting AUDIO_FFPROBE_PATH does NOT install its executable. package.json
does not bundle them and next.config.ts currently has no native-file tracing configuration.
No deployed Vercel artifact or runtime execution has been inspected in this task.
Do not certify a guessed /usr/bin path or a build-machine path as production-ready.

Recommended deployment approach: PM supplies pinned, checksum-verified, licensed,
Linux/runtime-architecture-compatible static ffprobe artifact (and ffmpeg only if later runtime functionality requires it) at build
time (not downloaded from a user URL or installed at request time). Include the
actual artifact files in Next outputFileTracingIncludes on every server route using
probe/metrics, including server-action routes. Resolve the packaged runtime path,
verify executable mode and linked-library compatibility, and keep secrets out of
the artifact. The filesystem is read-only except temporary scratch; existing media
code writes under os.tmpdir and cleans up in finally.
Next tracing guidance:
https://nextjs.org/docs/app/api-reference/config/next-config-js/output
Vercel runtime filesystem:
https://vercel.com/docs/functions/runtimes
Vercel limitations:
https://vercel.com/docs/functions/limitations
Do not assume Large Functions beta is enabled. Standard bundles should stay below
250MB; opt-in beta has different eligibility. Native subprocesses require Node,
not Edge. Inspect actual build traces/function bundles before activation.

PM acceptance required on an approved deployment: packaged ffprobe -version, actual
browser MediaRecorder WebM without finalized duration, Safari MP4, 24-minute synthetic
fixture, transcript pace/filler metrics, malformed/extra-stream rejection, /tmp cleanup, peak memory
and endpoint timeout. Verify binary trace inclusion, permissions, architecture and
configured runtime paths. CI host ffmpeg is NOT a Vercel runtime receipt.

Alternative: isolated container media-validation/metrics worker with pinned ffmpeg,
private storage reads, authenticated job/lease/digest binding, same duration/cap and
seven-day retention protections. This is additional scope, not implemented here.
Client duration or provider-only duration is NOT an acceptable verification substitute.

## Verification
Unit/worker and executable PostgreSQL reconciliation coverage added; exact-head CI pending.
No live/provider validation claimed.

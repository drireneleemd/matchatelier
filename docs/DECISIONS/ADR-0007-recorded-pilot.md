# ADR-0007: Recorded pilot amendment
Status: director approved. A0 implemented; A1/A2 pending.
Supersedes text-first, eight-question, optional-audio and $25 defaults.

## Contract
One session; up to six questions OR 1,440 cumulative recorded seconds, whichever comes first. No independent per-answer deadline: an answer may use all remaining session recording time. Reading/upload/processing/playback time is excluded. Retakes cannot reset duration. Stop at remaining-time zero, preserve captured audio, summarize answered questions and label unreached ones without treating them as failures.
Each answer recorded/transcribed; per-answer and comprehensive feedback includes approximate pace and detected fillers. Full dashboard and one saved story; human feedback locked.
Raw audio retained seven days from upload; accounts retained. Recording consent approved.
AI ceiling $1/session across transcription, feedback, summary and retries; $50/month app-wide. Other use of the same OpenAI project can consume provider budget. Infrastructure separate. No measured cost claim.

## A0 boundary and verification
Six-question seed/selection/test updates; scope constants, dashboard/practice wording, default monthly budget $50 (configuration cannot exceed 50); no migration/deployment/provider call. Public start/complete fail closed while recording unavailable; existing drafts/history preserved. This is not a released recorder or proven atomic spend cap.
Local tests/build/database/browser not run here; final-head CI must pass. Existing eight-question snapshots stay historical; no destructive truncation.
Sunny owns PR #1 merge, auth/env wiring and migration 000007. A0 is stacked for review, must be retargeted/rebased after integration. Coordinate next migration number before A1.

## A1 bounded work
Browser MediaRecorder with MIME capability checks, consent version/time, microphone preflight before reserving allowance; explicit record/stop; cumulative duration and remaining-time auto-stop; reload/interruption/multi-tab safety.
Supabase private bucket; authenticated owner-bound immutable upload paths, short-lived signed access, size/MIME and authoritative media-duration validation; idempotent upload finalization. No browser service-role credentials. Transport chunks do not impose per-answer deadlines.
Seven-day expiry from upload, access denied after expiry, scheduled storage deletion with retry/audit and orphan cleanup. Provider retention verified separately; app deletion is not provider deletion. Account retention unchanged.
Mic denied/unsupported: enable microphone or switch supported browser, retry without consuming allowance, use Story Bank meanwhile; no text-only pilot fallback.
Tests: cross-owner denial, invalid media, duplicate requests, concurrent/reloaded duration, mid-answer automatic stop, denied microphone and deletion verification.

## A2 bounded work and hardening
Vendor-neutral transcription adapter, OpenAI first; verify dated authoritative model rates before implementation. PM ~11c estimate is not a measured maximum.
Durable resumable jobs with leases/checkpoints, bounded retry and idempotency. Atomic global+session spend reservations BEFORE external requests, settle measured/estimated actual usage, hold uncertain-charge reservations, count failures/retries, prevent abandon/restart from resetting spend. Respect $1/session and $50/month.
Original transcript and measured duration retained with model/version. Approximate WPM = transcript words * 60 / recorded seconds; aggregate using total words / total seconds, not mean answer rates. Count fillers on original transcript, not edited text; disclose transcription omissions and contextual ambiguity ('like'). Zero detected is not zero spoken. No fabricated acoustic metrics.
Replace legacy all-answers completion with sixth answer OR duration-cap completion before enabling recording. Settle entitlement on successful report delivery; retain recoverability after failure.
Release gates: final CI, browser audio/upload/transcription/full feedback smoke, ownership isolation, retention deletion demonstration, concurrent-budget tests and representative measured cost report including retry margin. Flag director if $1 cannot fit. Remove A0 readiness gate only after these pass.

## Approved recording consent (PM relay, 2026-12-17; verbatim)
I understand this session records my voice. My recordings are stored privately, used to transcribe my answers and generate feedback, and raw audio is deleted after 7 days. I can replay or re-record each answer before submitting.

Checkbox label: "I agree to recording for this session."

This resolves the missing-wording blocker only; A1/A2 release gates are unchanged.


## PM execution clarification - 2026-12-17
No migrations have been applied. Tonight PM wires 000001-000007 plus seed; 000008 is applied only after A1 merge. Editing the unapplied 000008 is permitted; engineering has not executed it.
Daily cleanup approved: expiry is immutable Storage upload creation + 7 days; access is denied at expiry; physical deletion target is within 24 hours after expiry. Failures must be logged and retried next run; any miss is a retention incident, not a silently extended retention period. Consent copy and label remain unchanged.
Scheduler selection is pending verification of free-tier timing against the strict 24-hour lag budget. Once-daily invocation alone does not guarantee completion inside that budget when scheduling jitter, runtime, outages or backlog intervene. No scheduler activation in this checkpoint.

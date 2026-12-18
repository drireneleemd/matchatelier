# ADR-0009: Coaching language versus performance language
Status: Accepted by director, 2026-12-18.
## Decision
profiles.feedback_language (en or zh-Hant) is the single persisted preference for UI, explanations, feedback commentary and labels. No independent UI-language setting.
Interview questions, follow-up questions, suggested sentences and story performance text are English regardless of coaching preference. Never translate or rewrite stored user text on a locale switch. Existing non-English user text remains unchanged; explain the English performance requirement.
## Implementation
Typed dictionaries with identical keys; request-scoped profile locale and client provider. English default for missing/invalid preference; no cross-user global state. Save preference through authenticated existing profile RLS; refresh shared layout after successful save. No locale-prefixed routes or schema migration.
Mark performance content lang=en, coaching content with selected language. Backend status identifiers and persisted question/schema keys remain stable. Raw provider/DB errors must not be translated by guessing or expose secrets.
Existing reports retain their generated commentary language and immutable input revisions. Changing preference changes chrome immediately, not completed reports, queued snapshots, transcript text or billed jobs. New sessions use the new preference. No automatic paid regeneration.
## Sequence and acceptance
ffprobe PR #7 exact head 40a88de push 50339235578 and PR 50339246703 succeeded before this work. ffprobe license/security/deployed native smoke remains PM-owned; no merge/deploy approval implied.
Localization remains draft until complete string inventory, bilingual rendered/browser tests, settings persistence and exact-head CI pass. Recording recovery, limits, consent, authorization and budgets must remain unchanged.

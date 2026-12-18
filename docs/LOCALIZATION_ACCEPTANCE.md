# Localization engineering acceptance

Static coaching copy inventory now has executable regression coverage for recording, preflight, transcript, auth/reset, onboarding, dashboard and feedback. Validation notices are individually allowlisted; profile/settings/consent failures return safe actionable text, not raw database details. Delivered-report verification and paused-job recovery notices retain their specific actions.

Added real Next production browser acceptance: authenticated settings server action, profile-backed SSR layout refresh, reload, navigation, en -> zh-Hant -> en and two-account locale isolation. External auth/REST boundary is a local synthetic server; this does NOT claim live Supabase or deployed acceptance. Existing browser transcript-edit preservation and PostgreSQL bilingual publication tests remain. Exact-head CI must pass before engineering acceptance is marked complete. No provider calls, live migration, merge, deploy or gate activation.

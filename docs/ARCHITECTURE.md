# Architecture

Reference stack (ADR-0001): one Next.js/TypeScript modular-monolith web app
(public pages, authenticated UI, server routes, domain services). No
microservices or native apps initially; desktop-first responsive web.

- **Source/CI:** GitHub + GitHub Actions (`.github/workflows/ci.yml`).
- **Hosting:** Vercel or similar, chosen by price (budget ~US$50/month total).
- **Database/auth/storage:** Supabase (managed auth, Postgres, private object
  storage) with row-level security and storage policies. Not yet provisioned.
- **Payments:** Stripe hosted checkout + verified webhooks. Not yet provisioned.
- **AI:** server-side adapter only (analyzeSession, coachStory, coachChat,
  transcribeAudio); provider/model undecided; no provider key in browser,
  logs, or Git. Schema-validated structured outputs; record provider/model,
  prompt/rubric/schema versions, usage, outcome.
- **Jobs:** durable job mechanism for analysis/transcription; no untracked
  fire-and-forget in web requests. Runner chosen by spike/ADR before audio.
- **Environments:** local / isolated preview / production, separate secrets
  and data; preview never points at production DB or Stripe live mode.
- **Privacy:** owner-scoped records, private storage, short-lived download
  permissions, audited admin actions, no patient identifiers requested, no
  HIPAA claim. Retention defaults are proposed, not approved policy.

B02 state: schema migrations + RLS owner policies + seed in `supabase/`
(see docs/SCHEMA.md, ADR-0003); still no live DB, auth, AI, or payments.

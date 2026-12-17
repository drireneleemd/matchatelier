# ADR-0001: Stack — Next.js/TypeScript modular monolith

Date: 2026-12-17. Status: accepted (PRD baseline, CEO-approved).

Decision: Next.js + TypeScript single codebase (modular monolith), GitHub +
Actions, Vercel-or-similar hosting by price, Supabase for auth/Postgres/private
storage, Stripe hosted checkout, server-side AI adapter (provider TBD),
durable jobs (runner TBD by spike before audio).

Rationale: smallest operable surface for a solo-CEO product within ~US$50/month;
managed services avoid operating auth/DB/payments; adapter isolates AI vendor.

Consequences: vendor lock-in is bounded by the AI adapter and standard
Postgres; commercial hosting plan eligibility/limits must be confirmed before
charging users; exact versions pinned in package.json/package-lock.json.

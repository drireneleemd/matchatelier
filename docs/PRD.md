# MatchAtelier PRD — summary and amendments

Full PRD v1.0 (24 sections, 12 milestones, tasks B00–B24), authored with
ChatGPT: https://chatgpt.com/space/page_519d844218b4819196b10b7b78d2b53c

This file is the in-repo summary. Where it conflicts with the full PRD, the
CEO amendments below win.

## Product in one line

Prepare story → answer interview questions → evidence-linked feedback →
revise/retry → observe progress. Three workspaces: Practice, Feedback, Story.
English UI/questions/suggested sentences; explanations in the user's selected
feedback language (initially English + Traditional Chinese). No Match
guarantee or probability, no fabricated facts, no hidden live help.

## CEO amendments (approved 2026-12-17)

1. **Pilot = one full interview session** (CEO decision 2026-12-17 12:20 ET,
   superseding the earlier same-day 3-question/itemized-only spec). Each
   test user gets one full session with the entire feature set visible,
   including comprehensive/summary feedback. After that one session, show
   the upgrade block. A full session is **8 questions** (CEO decision
   2026-12-17 14:43 ET; `PILOT_FULL_SESSION_QUESTION_COUNT` in
   `lib/pilot.ts`).
2. **Taiwanese event is future marketing, not an MVP feature.** Invitation
   codes / event access / organizer tooling are out of the MVP path.
3. **Generic questions are fine** (e.g. common residency interview questions);
   the appeal is the feedback, not proprietary questions. No large reviewed
   question bank is a launch blocker.
4. **Human feedback is a paid feature, locked in the MVP** (visible as
   locked/coming, not purchasable or usable yet) — including for pilot
   testers (CEO decision 2026-12-17 14:43 ET).
5. **Budget ~US$50/month.** Choose hosting/domain/AI by price within that.
6. **Ownership:** Irene is CEO; Sunny is PM overseeing ChatGPT (director).
   Repo on Irene's GitHub; deploy on Vercel or similar by price.

## Still unapproved (decide before affected release)

Prices, paid allowances, retention periods, launch jurisdiction, tax/refund
terms, AI provider/model, per-user/global AI budgets, privacy policy text.

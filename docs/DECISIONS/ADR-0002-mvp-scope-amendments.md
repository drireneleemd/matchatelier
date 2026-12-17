# ADR-0002: MVP scope amendments

Date: 2026-12-17. Status: accepted (CEO decisions).

1. ~~Pilot = free version: 3 questions, itemized per-answer feedback only,
   no summary feedback, upgrade block shown.~~ SUPERSEDED same day, see
   Amendment A below. Pilot still runs early (after M3) to get feedback
   before audio/payments build-out.
2. Taiwanese event access is future marketing, not an MVP feature; removed
   from the MVP milestone path (M4 becomes minimum administration only).
3. Generic interview questions are acceptable; feedback quality is the appeal.
   A large reviewed question bank is not a launch blocker.
4. Human feedback is a paid feature, locked in the MVP.
5. Budget ~US$50/month; hosting/domain/AI chosen by price within it.
6. Irene = CEO, Sunny = PM overseeing ChatGPT (director); questions escalate
   to Irene. Repo on Irene's GitHub; deploy Vercel or similar by price.

## Amendment A (2026-12-17 12:20 ET, CEO decision)

"The test user should be allowed for one full interview session to see the
entire features." This supersedes item 1 above:

- Each test/pilot user gets **one full interview session** with the entire
  feature set visible, **including comprehensive/summary feedback** (not
  itemized-only).
- After that one session, the upgrade block applies.
- Question count and human-feedback inclusion were left open here and
  resolved in Amendment B below.

## Amendment B (2026-12-17 14:43 ET, CEO decision)

- A full session is **8 questions**
  (`PILOT_FULL_SESSION_QUESTION_COUNT = 8` in `lib/pilot.ts`).
- **Human feedback stays locked in the MVP, including for pilot
  testers** — "entire features" does not include it.

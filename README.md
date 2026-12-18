> Current authority: ADR-0007-recorded-pilot.md. Recording REQUIRED; up to 6 questions OR 24 recorded minutes, whichever comes first; no per-answer deadline. Raw audio 7 days; keep accounts; $1/session AI ceiling and $50/month app AI ceiling. A0 blocks interview start/completion until A1/A2. Sunny owns PR #1 and migration 000007.

# MatchAtelier

AI residency match interview coach. Bilingual (English questions/UI, feedback
explanations in the user's selected language), aimed first at Taiwanese / IMG
applicants.

Status: B00 repository foundation only. No auth, database, AI, or payments yet.

## Quick start

```bash
npm ci
npm run dev
```

## Developer pre-push checks

```bash
npm ci
npm run test:browser:install
npm run verify:push
```

Git pushes run the same verification automatically through Husky. GitHub API-created commits do not run local hooks; the push-triggered CI job runs the exact same `npm run verify:push` before a PR is opened. Requires the existing ffmpeg/ffprobe build prerequisites. The short Playwright smoke boots the production build and checks the sign-in page; CI still runs the full browser, SQL, integration and AI suites.

## Checks

```bash
npm run lint
npm run typecheck
npm run test:unit
npm run build
npm run verify:checkpoint
```

## Project state

The repository — not any chat — holds project state. Start with
`docs/BUILD_STATE.md`, `docs/TASKS.yaml`, and `docs/HANDOFF.md`.
Full PRD: https://chatgpt.com/space/page_519d844218b4819196b10b7b78d2b53c
(summary and CEO amendments in `docs/PRD.md`).

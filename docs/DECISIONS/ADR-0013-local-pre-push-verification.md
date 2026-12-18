# ADR-0013: Local pre-push verification

Accepted by director 2026-12-18.

Install Husky 9.1.7 as a pinned development dependency. npm prepare configures the repository's Husky hooks. The pre-push hook invokes exactly `npm run verify:push`, which runs serially: ESLint, TypeScript, unit tests, production Next build (including existing ffprobe prebuild/trace guards), and a short Playwright smoke against the built production server at /login. Any nonzero command aborts the push.

One-time developer setup:
1. `npm ci` (runs prepare and installs Husky hooks).
2. `npm run test:browser:install` (installs pinned Playwright 1.58.2 in the isolated tests/browser workspace and Chromium).
3. Ensure the existing ffmpeg/ffprobe build prerequisites are installed; then use ordinary git push.

GitHub API-created commits/refs do not execute a developer's local Git hooks. Therefore every PR branch's push-triggered CI must execute `npm run verify:push` before the PR is opened; retain all independent integration, AI, SQL, auth, settings, question-import and full browser jobs. The CI job is the recorded equivalent when local hooks were bypassed by API transport. Do not claim local hook execution for API pushes.

The Playwright smoke is intentionally short and synthetic: production server boot, /login HTTP 200, SSR heading, hydrated email/password controls, signup link and no page errors. It does not replace the full browser/media suite. Build/test commands are serial to avoid resource races. No production credentials or provider calls are used.

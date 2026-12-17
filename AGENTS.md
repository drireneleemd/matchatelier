# AGENTS.md — working rules for coding agents

- The repository holds project state, not chat history. Before editing, read
  `docs/BUILD_STATE.md`, `docs/TASKS.yaml`, `docs/HANDOFF.md`, and check
  `git status` / recent commits. Never overwrite unfamiliar uncommitted work.
- Work one bounded task at a time (B00, B01, ...). Generating files alone is
  not completion: run the task's tests and record actual results.
- Commit coherent checkpoints frequently; update BUILD_STATE/HANDOFF/TASKS in
  the same commit as the work they describe.
- Secrets never go in Git, docs, chat, or browser-visible env vars.
  `.env.example` holds names/descriptions only.
- No real applicant data outside production. Synthetic fixtures by default.
- Roles: Irene directs as director/CEO; Sunny manages as PM, integrates,
  verifies and deploys; ChatGPT is the engineer and writes code.
- Product decisions belong to the CEO (Irene); PM (Sunny) oversees execution
  and escalates questions. Do not change scope, pricing, or privacy defaults
  without a recorded decision in `docs/DECISIONS/`.
- Never claim production is live without a deployment receipt and post-deploy
  checks.

import { existsSync, readFileSync } from "node:fs";

const requiredFiles = [
  "README.md", "AGENTS.md", ".env.example", "package-lock.json",
  ".github/workflows/ci.yml",
  "docs/PRD.md", "docs/ROADMAP.md", "docs/ARCHITECTURE.md",
  "docs/BUILD_STATE.md", "docs/TASKS.yaml", "docs/HANDOFF.md",
  "docs/TEST_MATRIX.md", "docs/RUNBOOK.md", "docs/RELEASES.md",
  "docs/DECISIONS/ADR-0001-stack.md", "docs/DECISIONS/ADR-0002-mvp-scope-amendments.md",
  "docs/SCHEMA.md", "docs/DECISIONS/ADR-0003-schema-owner-policies.md",
  "supabase/migrations/20261217000001_core_schema.sql",
  "supabase/migrations/20261217000002_rls_policies.sql", "supabase/seed.sql",
  "supabase/migrations/20261217000003_entitlement_functions.sql",
  "docs/ENTITLEMENTS.md", "docs/DECISIONS/ADR-0004-entitlement-ledger.md",
  "docs/AUTH.md", "supabase/migrations/20261217000004_pilot_grant_unique.sql",
];
const requiredScripts = [
  "lint", "typecheck", "test:unit", "test:integration",
  "test:e2e", "test:ai", "build", "verify:checkpoint",
];

let failed = false;
for (const f of requiredFiles) {
  if (!existsSync(f)) { console.error(`MISSING FILE: ${f}`); failed = true; }
}
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
for (const s of requiredScripts) {
  if (!pkg.scripts?.[s]) { console.error(`MISSING SCRIPT: ${s}`); failed = true; }
}
if (failed) process.exit(1);
console.log(`verify:checkpoint OK (${requiredFiles.length} files, ${requiredScripts.length} scripts)`);

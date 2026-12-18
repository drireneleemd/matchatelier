# ADR-0012: temporary public development repository and CI billing

Accepted director instruction 2026-12-18; documentation-only record, no administrative action.

## Operations, privacy and billing decisions
Repository is temporarily PUBLIC for development/CI; this is not an open-source licensing decision. PM/repository owner must switch it PRIVATE after development, verify connector/deployment access and rerun CI after the switch. Public exposure cannot be undone for existing clones/forks. Never commit credentials, real applicant data, director account identifiers, recordings or private operational receipts.
GitHub Actions billing is distinct from AI-provider spending. CI now executes after the visibility change; do not keep diagnosing real test failures as billing failures. Account billing/payment status, included minutes, budgets/spending limits and private-repo runner availability must be checked by the owner before returning private; no paid billing remediation or unlimited allowance is verified here. Retain all checks; no bypass to obtain green.

Owner/PM owns visibility and billing changes. After development, verify private-repo CI capacity and integration permissions, switch private, rerun all checks and record results. Do not disable tests or worker safety gates to work around billing. A successful CI run proves that run executed, not account billing resolution. Product AI caps remain separate and unchanged.

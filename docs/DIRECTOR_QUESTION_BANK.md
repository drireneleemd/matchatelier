# Director spreadsheet question bank
Source: Residency_Interview_Questions.xlsx / Interview Questions; SHA256 27de3431fe8e50d57c24538de9e0d0ad292a89629eb181b861f3d4687766f7a5.
254 source rows, 15 labels. Duplicate rows 2/3 ("Tell me about yourself") collapse to one: 253 unique, 14 normalized categories. Near-duplicates intentionally preserved. Original source rows retained in data/questions/director-source.json. No generated interview questions added.

## Import / future additions
Install python requirements with python -m pip install -r scripts/requirements-questions.txt.
Run python scripts/import_questions.py path/to/workbook.xlsx --output reviewed-import.sql.
Review SQL and its .manifest.json before applying with an authorized database operator (psql -v ON_ERROR_STOP=1 -f reviewed-import.sql). Tool never connects to DB or reads secrets. SQL transaction is atomic. RPC is service-role only.
Required sheet: Interview Questions; required headers Category and Question. Optional Question ID: copy generated manifest ID into this column BEFORE changing wording to append a version of that question. Without explicit ID, changed wording is a new question; row positions are never identity. Repeat/reordered unchanged imports are no-ops. Missing rows never delete/deactivate content. No fuzzy semantic dedupe.

## Runtime
Migrations 000023 and 000024 follow UI migration 000022; apply before deploying app. Initial seed is a data migration so existing deployments receive the bank without reset. Legacy six-question seed remains for historical compatibility, not selected by new bank sessions.
start_bank_session selects one question per normalized category before repeats for lengths 1-6. Category ranking is deterministic per owner/key, not proportional to category size; it does not promise every category in one short session. Existing atomic credit reservation/locks retained.
Specialty saved in bilingual Settings; missing specialty uses "your chosen specialty". Internal-medicine-only prompt excluded unless profile specialty is Internal Medicine (case-insensitive). Other source applicability qualifiers are preserved, not inferred as applicant facts. Only specialty phrases are templated; program/city references remain source wording.
Version ID plus personalized prompt/category frozen on answer creation; profile edits/reimports do not change an existing session or analysis question. Old inactive versions readable when referenced by the owner's answers. Import appends versions, never overwrites content.

## Verification / release gates
Local actual uploaded workbook extraction and importer: 254 rows / 253 stable IDs passed. Generated XLSX roundtrip, explicit ID, SQL quote escaping, whitespace identity, formula rejection test passed.
PostgreSQL regression in analysis-sql covers seed counts, repeated/reordered imports, role denial, lengths 1-6, eight-way start races, category diversity, reserved credits, specialty snapshot and immutable history. Added, not verified passing.
CI 50363974188 failed all nine jobs without step/log metadata. Cannot claim CI green. Application build/browser/DB execution unavailable locally (GitHub DNS clone failed; no psql). PR stays draft. No live migration/deployment/provider call/activation.

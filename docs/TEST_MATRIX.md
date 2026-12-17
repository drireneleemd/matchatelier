# Test matrix

| Area | Command | State |
|---|---|---|
| Lint | `npm run lint` | B00 |
| Typecheck | `npm run typecheck` | B00 |
| Unit | `npm run test:unit` | B00 pilot config, B01 shell, B02 schema/RLS static policy tests |
| Integration | `npm run test:integration` | B02 migration presence; live cross-user isolation at B03 vs local Supabase |
| E2E | `npm run test:e2e` | placeholder, added with app shell flows |
| AI evaluation | `npm run test:ai` | placeholder, added at B10 |
| Build | `npm run build` | B00 |
| Checkpoint docs/scripts | `npm run verify:checkpoint` | B00 |

Later gates add: cross-user isolation (M1), provider-failure/duplicate
submission (M2), coaching benchmark (M3), billing duplicate/refund (M6),
deletion/export, load/cost, accessibility (M7).

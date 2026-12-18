// Reuse exact core DDL, not a hand-maintained substitute.
import { readFileSync } from "node:fs";
const core=readFileSync("supabase/migrations/20261217000001_core_schema.sql","utf8");
for(const table of ["jobs","job_attempts"]){
  const ddl=core.match(new RegExp("create table public\\."+table+" \\([\\s\\S]*?\\n\\);"))?.[0];
  if(!ddl) throw new Error("Missing core table "+table);
  process.stdout.write(ddl+"\n");
}

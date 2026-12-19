import {describe,it,expect} from "vitest";
import {decision,shouldSkip} from "../../scripts/vercel-ignore.mjs";
describe("Vercel ignore exit semantics",()=>{
 it.each([["main","docs",["docs/a.md"]],["main","sql",["supabase/migrations/a.sql"]],["feature","docs",["docs/a.md","supabase/migrations/b.sql"]],["wip/a","code",["app/a.ts"]],["feature","WIP: code",["app/a.ts"]]])("skips %s %s",(branch,message,paths)=>expect(shouldSkip({branch,message,paths})).toBe(true));
 it.each([["main","WIP: code",["app/a.ts"]],["feature","code",["app/a.ts"]],["main","mixed",["docs/a.md","lib/a.ts"]]])("builds %s %s",(branch,message,paths)=>expect(shouldSkip({branch,message,paths})).toBe(false));
 it("builds conservatively without base or on diff failure",()=>{
 expect(decision({VERCEL_GIT_COMMIT_REF:"main"})).toBe(1);
 expect(decision({VERCEL_GIT_COMMIT_REF:"main",VERCEL_GIT_PREVIOUS_SHA:"a".repeat(40)},()=>{throw Error("shallow");})).toBe(1);
 expect(decision({VERCEL_GIT_COMMIT_REF:"wip/a"})).toBe(0);
 expect(decision({VERCEL_GIT_COMMIT_REF:"main",VERCEL_GIT_PREVIOUS_SHA:"a".repeat(40)},()=>"docs/a.md")).toBe(0);
 });
});
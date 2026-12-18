import { spawnSync } from "node:child_process";

const steps = [
  ["lint", ["run", "lint"]],
  ["typecheck", ["run", "typecheck"]],
  ["unit", ["run", "test:unit"]],
  ["production build", ["run", "build"]],
  ["short production Playwright smoke", ["run", "test:browser:smoke"]],
];
for (const [label, args] of steps) {
  console.log("\n[verify:push] " + label);
  const result = spawnSync("npm", args, { stdio: "inherit", env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: "https://pre-push.synthetic.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "pre-push-synthetic-anon-key" }, shell: process.platform === "win32" });
  if (result.error) {
    console.error("[verify:push] could not start " + label + ": " + result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error("[verify:push] FAILED: " + label + " (exit " + result.status + ")");
    process.exit(result.status ?? 1);
  }
  console.log("[verify:push] PASS: " + label);
}
console.log("\n[verify:push] PASS: all local pre-push checks");

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "./node_modules/playwright/index.mjs";

const port = process.env.PRE_PUSH_PORT || "3199";
const origin = "http://127.0.0.1:" + port;
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", port], {
  stdio: "inherit",
  env: {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: "https://pre-push.synthetic.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "pre-push-synthetic-anon-key",
  },
});
let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    if (server.exitCode !== null) throw new Error("next start exited before becoming ready");
    try {
      const response = await fetch(origin + "/login");
      if (response.ok) { ready = true; break; }
    } catch {}
    await delay(250);
  }
  assert.ok(ready, "production server did not become ready within 10 seconds");
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.route("https://pre-push.synthetic.supabase.co/**", route => route.abort());
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  const response = await page.goto(origin + "/login", { waitUntil: "domcontentloaded" });
  assert.equal(response?.status(), 200);
  await page.getByRole("heading", { name: "Sign in", exact: true }).waitFor({ timeout: 3000 });
  await page.locator("#email").waitFor();
  await page.locator("#password").waitFor();
  assert.equal(await page.getByRole("link", { name: "Create account", exact: true }).count(), 1);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("alert").filter({ hasText: "Please check your email and password." }).waitFor();
  assert.deepEqual(pageErrors, []);
  console.log("PASS short production Playwright smoke: /login SSR, hydration, credentials and signup navigation");
} finally {
  await browser?.close();
  if (server.exitCode === null) {
    const exited = new Promise(resolve => server.once("exit", resolve));
    server.kill("SIGTERM");
    const killTimer = setTimeout(() => server.kill("SIGKILL"), 3000);
    await exited;
    clearTimeout(killTimer);
  }
}

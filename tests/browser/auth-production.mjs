import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

// Run against a real next build + next start, NOT an esbuild/process.env mock.
const configured = process.env.AUTH_ENV_CASE === "configured";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3100"], {
  stdio: "inherit", env: process.env,
});
let browser;
try {
  let ready = false;
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null) throw Error("Next server exited");
    try { if ((await fetch("http://127.0.0.1:3100/login")).ok) { ready = true; break; } } catch {}
    await delay(500);
  }
  assert(ready, "Next server readiness timeout");
  browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  // No credentials, email delivery, or live Supabase calls in regression tests.
  await page.route("https://synthetic.supabase.co/**", route => route.abort());
  for (const [path, title] of [["/login", "Sign in"], ["/signup", "Create your account"], ["/forgot-password", "Reset your password"]]) {
    await page.goto("http://127.0.0.1:3100" + path, { waitUntil: "networkidle" });
    if (configured) {
      await page.getByRole("heading", { name: title, exact: true }).waitFor();
      assert.equal(await page.getByText("Sign-in is temporarily unavailable", { exact: false }).count(), 0);
      await page.getByLabel("Email", { exact: true }).fill("invalid-email");
      await page.getByRole("button", { name: title, exact: true }).click();
      await page.locator("form.auth-form").getByRole("alert").waitFor();
      assert((await page.locator("form.auth-form").getByRole("alert").innerText()).length > 0, "hydrated submit validation");
    } else {
      await page.getByRole("status").filter({ hasText: "Sign-in is temporarily unavailable" }).waitFor();
      assert.equal(await page.locator("form.auth-form").count(), 0);
    }
  }
  assert.deepEqual(errors, [], "no hydration/runtime/console errors");
  console.log("Production auth hydration passed: " + process.env.AUTH_ENV_CASE);
} finally {
  await browser?.close();
  server.kill("SIGTERM");
}

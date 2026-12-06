import assert from "node:assert/strict";
import { execSync, spawn } from "node:child_process";
import net from "node:net";
import { chromium } from "@playwright/test";

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 4173;
      server.close(() => resolve(port));
    });
  });
}

async function waitForServer(url, timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not respond within ${timeoutMs}ms at ${url}`);
}

function killProcessTree(proc) {
  if (!proc || !proc.pid) return;
  try {
    if (process.platform === "win32") {
      execSync(`taskkill /pid ${proc.pid} /T /F`, { stdio: "ignore" });
    } else {
      proc.kill("SIGTERM");
    }
  } catch {
    // ignore
  }
}

async function enterPin(page, pin) {
  const pinInput = page.getByPlaceholder("••••");
  await pinInput.waitFor({ state: "visible" });
  await pinInput.fill(pin);
  await page.getByRole("button", { name: "Authorize" }).click();
}

function attachFakeNow(context) {
  if (!process.env.FAKE_NOW) return Promise.resolve();
  const fakeMs = Date.parse(process.env.FAKE_NOW);
  assert.ok(Number.isFinite(fakeMs), `Invalid FAKE_NOW: ${process.env.FAKE_NOW}`);
  return context.addInitScript((ms) => {
    const RealDate = Date;
    class FakeDate extends RealDate {
      constructor(...args) {
        if (args.length === 0) super(ms);
        else super(...args);
      }
      static now() {
        return ms;
      }
    }
    globalThis.Date = FakeDate;
  }, fakeMs);
}

async function assertNoHorizontalOverflow(page, label) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > window.innerWidth + 1;
  });
  assert.equal(overflow, false, `Horizontal overflow detected on ${label}`);
}

async function main() {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn(
    process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort", "--bypass-lock"], { stdio: "ignore" },
  );

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  let browser;

  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, ...(process.env.TEST_TZ ? { timezoneId: process.env.TEST_TZ } : {}) });
    await attachFakeNow(context);
    const page = await context.newPage();

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(String(err)));
    page.on("requestfailed", (req) => {
      failedRequests.push(`${req.url()} (${req.failure()?.errorText ?? "failed"})`);
    });

    // 1. HQ-13 Exchange Rates & Guardrails (/admin/rates) + BR-09 propagation (Demo Flow 11)
    await page.goto(`${baseUrl}/admin/rates`, { waitUntil: "networkidle" });
    await page.getByTestId("hq-rates-page").waitFor({ state: "visible" });
    await assertNoHorizontalOverflow(page, "HQ-13 1366x768");

    await page.getByTestId("hq13-edit-AED->PKR").click();
    await page.locator("#hq13-rate-input").fill("78.5000");
    await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByText(/updated to 78\.5000/i).waitFor({ state: "visible" });
    const rateVal = await page.getByTestId("hq13-rate-val-AED->PKR").innerText();
    assert.equal(rateVal.trim(), "78.5000");

    // Configure guardrail to ±1.0%
    await page.getByTestId("hq13-edit-guardrail-btn").click();
    await page.locator("#hq13-guardrail-input").fill("1.0");
    await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByText(/±1%/i).first().waitFor({ state: "visible" });

    // Switch via Portal Switcher to Branch Portal BR-09 to verify live store propagation
    await page.getByRole("button", { name: "Prototype switch portal" }).click();
    await page.getByRole("menuitem", { name: /Branch Portal/i }).click();
    await page.getByRole("link", { name: /Rates/i }).click();
    await page.getByText("78.5000").first().waitFor({ state: "visible" });

    // Switch back to HQ Portal
    await page.getByRole("button", { name: "Prototype switch portal" }).click();
    await page.getByRole("menuitem", { name: /Main HQ Portal/i }).click();
    await page.waitForURL(/\/admin\/dashboard/);
    await page.getByText(/HQ-01/i).first().waitFor({ state: "visible" });
    await page.waitForLoadState("networkidle");

    // 2. HQ-14 Central General Accounting (GL) (/admin/gl & /admin/accounting)
    await page.goto(`${baseUrl}/admin/accounting`, { waitUntil: "networkidle" });
    await page.getByTestId("hq-gl-page").waitFor({ state: "visible" });
    await assertNoHorizontalOverflow(page, "HQ-14 1366x768");
    await page.getByTestId("hq14-recon-AED").waitFor({ state: "visible" });
    await page.getByTestId("hq14-recon-PKR").waitFor({ state: "visible" });
    await page.getByTestId("hq14-recon-SAR").waitFor({ state: "visible" });

    await page.getByRole("button", { name: /^Source$/i }).first().click();
    await page.getByText(/Originating Transaction/i).waitFor({ state: "visible" });
    await page.keyboard.press("Escape");

    // 3. HQ-15 Financial Reports & Business P&L (/admin/reports)
    await page.goto(`${baseUrl}/admin/reports`, { waitUntil: "networkidle" });
    await page.getByTestId("hq-reports-page").waitFor({ state: "visible" });
    await assertNoHorizontalOverflow(page, "HQ-15 1366x768");

    // PKR switch visible on P&L
    await page.locator("#hq15-pkr-switch").click();
    await page.getByTestId("hq15-pkr-summary").waitFor({ state: "visible" });

    // Check Valuation tab also has PKR switch, and Operational tab does NOT
    await page.getByRole("tab", { name: /Separate Unrealized Valuation/i }).click();
    await page.locator("#hq15-pkr-switch").waitFor({ state: "visible" });

    await page.getByRole("tab", { name: /Operational Cash & Bank Flow/i }).click();
    assert.equal(await page.locator("#hq15-pkr-switch").count(), 0);

    await page.getByTestId("hq15-print-a4").click();
    await page.getByRole("dialog").waitFor({ state: "visible" });
    await page.keyboard.press("Escape");

    // 4. HQ-16 System Administration (/admin/system)
    await page.goto(`${baseUrl}/admin/system`, { waitUntil: "networkidle" });
    await page.getByTestId("hq-settings-page").waitFor({ state: "visible" });
    await assertNoHorizontalOverflow(page, "HQ-16 1366x768");

    // Tab 1: Day-1 Setup
    await page.getByTestId("hq16-day1-confirm-btn").click();
    await enterPin(page, "1234");
    await page.getByText(/Completed & Locked/i).waitFor({ state: "visible" });

    // Tab 2: Staff, Invites & PIN Locks -> Send Invite -> /dev/mailbox -> /staff/set-pin
    await page.getByRole("tab", { name: /Staff, Invites & PIN Locks/i }).click();
    await page.getByText(/Locked until attributed employee enters PIN/i).first().waitFor({ state: "visible" });
    await page.getByTestId("hq16-invite-stf-uae-2").click();
    await page.getByText(/Invite queued in Dev Mailbox/i).waitFor({ state: "visible" });

    // Tab 3: Branches & Bank Accounts
    await page.getByRole("tab", { name: /Branches & Bank Accounts/i }).click();
    await page.getByTestId("hq16-add-bank-btn").click();
    await page.getByPlaceholder(/ADCB AED Operations/i).fill("ADCB HQ Test AED");
    await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByTestId("hq-settings-page").getByText("ADCB HQ Test AED").waitFor({ state: "visible" });

    // Tab 4: 6-Tier Permissions
    await page.getByRole("tab", { name: /6-Tier Permissions/i }).click();
    await page.getByText(/Tier 1 — Main Admin Only/i).waitFor({ state: "visible" });
    await page.getByText(/Tier 6 — Customer Self-Service/i).waitFor({ state: "visible" });

    // Tab 5: Reprint & Security Audit Logs
    await page.getByRole("tab", { name: /Reprint & Security Audit Logs/i }).click();
    await page.getByTestId("hq16-sec-Staff Invite").first().waitFor({ state: "visible" });

    // Verify /staff/set-pin validation & Forgot PIN
    await page.goto(`${baseUrl}/staff/set-pin?staff=stf-uae-2`, { waitUntil: "networkidle" });
    await page.getByTestId("staff-set-pin-page").waitFor({ state: "visible" });
    await page.locator("#staff-pin-input").fill("12");
    await page.locator("#staff-pin-confirm").fill("12");
    await page.getByRole("button", { name: /Save Private PIN/i }).click();
    await page.getByText(/4 to 6 numeric digits/i).waitFor({ state: "visible" });

    await page.locator("#staff-pin-input").fill("567890");
    await page.locator("#staff-pin-confirm").fill("567890");
    await page.getByRole("button", { name: /Save Private PIN/i }).click();
    await page.getByText(/PIN Active/i).waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Forgot PIN/i }).click();
    await page.getByText(/PIN reset email queued/i).waitFor({ state: "visible" });

    // 5. Demo Guide Flows 10, 11, 12
    await page.goto(`${baseUrl}/dev/demo-guide`, { waitUntil: "networkidle" });
    await page.getByText(/Flow 10 —/i).waitFor({ state: "visible" });
    await page.getByText(/Flow 11 —/i).waitFor({ state: "visible" });
    await page.getByText(/Flow 12 —/i).waitFor({ state: "visible" });

    // 6. ?empty=1, ?error=1, and 1024x768 on HQ-13..HQ-16
    for (const route of [
      "/admin/rates",
      "/admin/gl",
      "/admin/reports",
      "/admin/system",
    ]) {
      await page.goto(`${baseUrl}${route}?empty=1`, { waitUntil: "networkidle" });
      await page.goto(`${baseUrl}${route}?error=1`, { waitUntil: "networkidle" });
      await page.getByText(/Unable to load/i).waitFor({ state: "visible" });
    }

    await page.setViewportSize({ width: 1024, height: 768 });
    for (const route of [
      "/admin/rates",
      "/admin/gl",
      "/admin/reports",
      "/admin/system",
    ]) {
      await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
      await assertNoHorizontalOverflow(page, `${route} 1024x768`);
    }

    // 7. Full-system privacy scan across /branch/* (all 3 branches), /my/*, and /admin/*
    const branchRoutes = [
      "/branch/dashboard",
      "/branch/customers",
      "/branch/ledgers",
      "/branch/transfers",
      "/branch/vault",
      "/branch/closing",
      "/branch/expenses",
      "/branch/faxes",
      "/branch/rates",
      "/branch/reports",
    ];
    for (const branch of ["UAE", "Pakistan", "KSA"]) {
      for (const r of branchRoutes) {
        await page.goto(`${baseUrl}${r}?branch=${branch}`, { waitUntil: "networkidle" });
        const text = await page.locator("body").innerText();
        const match = text.match(/\b(WAC|margin|profit|acquisition cost|commission|OTP)\b/i);
        assert.equal(
          match,
          null,
          `Privacy scan failed on ${r}?branch=${branch}: matched "${match?.[0]}"`,
        );
      }
    }

    const myRoutes = [
      "/my/login",
      "/my/dashboard",
      "/my/statements",
      "/my/tracking",
      "/my/beneficiaries",
      "/my/profile",
    ];
    for (const r of myRoutes) {
      await page.goto(`${baseUrl}${r}`, { waitUntil: "networkidle" });
      const text = await page.locator("body").innerText();
      const match = text.match(/\b(WAC|margin|profit|acquisition cost|Source [123]|OTP|commission)\b/i);
      assert.equal(
        match,
        null,
        `Privacy scan failed on ${r}: matched "${match?.[0]}"`,
      );
    }

    const adminRoutes = [
      "/admin/dashboard",
      "/admin/customers",
      "/admin/ledgers",
      "/admin/transfers",
      "/admin/vaults",
      "/admin/inventory",
      "/admin/expenses",
      "/admin/partners",
      "/admin/rates",
      "/admin/gl",
      "/admin/reports",
      "/admin/system",
    ];
    for (const r of adminRoutes) {
      await page.goto(`${baseUrl}${r}`, { waitUntil: "networkidle" });
      const text = await page.locator("body").innerText();
      assert.equal(/\bOTP\b/i.test(text), false, `Forbidden OTP text on ${r}`);
    }

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join(" | ")}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join(" | ")}`);
    assert.equal(failedRequests.length, 0, `Failed requests: ${failedRequests.join(" | ")}`);

    console.log("PHASE 8D VERIFY & PRIVACY SCAN: ALL CHECKS PASSED");
  } finally {
    if (browser) await browser.close();
    killProcessTree(server);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

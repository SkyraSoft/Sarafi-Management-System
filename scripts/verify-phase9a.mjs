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

    // 1. Source 1/2/3 labels present on BR-01, BR-03, BR-05 across UAE, Pakistan, KSA; absent under /my
    for (const branch of ["UAE", "Pakistan", "KSA"]) {
      await page.goto(`${baseUrl}/branch/dashboard?branch=${branch}`, { waitUntil: "networkidle" });
      await page.getByText(/Source 2 Replenishment Needed/i).first().waitFor({ state: "visible" });

      await page.goto(`${baseUrl}/branch/vault?branch=${branch}`, { waitUntil: "networkidle" });
      await page.getByText(/Source 1 Owned/i).waitFor({ state: "visible" });
      await page.getByText(/Source 2 Customer-Held/i).waitFor({ state: "visible" });
      await page.getByText(/Source 3 Borrowed/i).waitFor({ state: "visible" });
      await page.getByText(/Loan Payables \(Source 3/i).waitFor({ state: "visible" });
      const vaultText = await page.locator("body").innerText();
      assert.equal(/\b(WAC|margin|profit|acquisition cost)\b/i.test(vaultText), false);
    }

    // BR-03 Withdrawal Logical Funding Source selector works for all 3 sources
    await page.goto(`${baseUrl}/branch/ledgers?branch=UAE`, { waitUntil: "networkidle" });
    for (const srcLabel of [/Source 1/i, /Source 2/i, /Source 3/i]) {
      await page.getByRole("button", { name: /Cash Withdrawal/i }).first().click();
      await page.locator("#wd-source").click();
      await page.getByRole("option", { name: srcLabel }).click();
      await page.locator("#wd-amount").fill("10");
      await page.getByRole("button", { name: /Confirm Withdrawal/i }).click();
      await enterPin(page, "1234");
      await page.getByText(/withdrawal completed/i).first().waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
    }

    // 2. HQ Quick Actions — all 3 formerly unwired actions open their real modals (no placeholder toast)
    await page.goto(`${baseUrl}/admin/dashboard`, { waitUntil: "networkidle" });

    // Record Currency Acquisition
    await page.getByRole("button", { name: /Quick Action/i }).click();
    await page.getByRole("menuitem", { name: "Record Currency Acquisition" }).click();
    await page.getByRole("heading", { name: /Record Currency Acquisition/i }).waitFor({ state: "visible" });
    await page.getByRole("button", { name: /^Cancel$/i }).click();

    // Record Inter-Location Settlement
    await page.getByRole("button", { name: /Quick Action/i }).click();
    await page.getByRole("menuitem", { name: "Record Inter-Location Settlement" }).click();
    await page.getByRole("heading", { name: /Record Inter-Location Settlement Tranche/i }).waitFor({ state: "visible" });
    await page.getByRole("button", { name: /^Cancel$/i }).click();

    // Log / Scan Inbound Fax -> Acting Location -> Fax / Document Linker
    await page.getByRole("button", { name: /Quick Action/i }).click();
    await page.getByRole("menuitem", { name: "Log / Scan Inbound Fax" }).click();
    await page.getByRole("heading", { name: /Select Acting Location/i }).waitFor({ state: "visible" });
    await page.getByRole("button", { name: /^Continue$/i }).click();
    await page.getByRole("heading", { name: /Fax \/ Document Linker/i }).waitFor({ state: "visible" });
    await page.getByRole("button", { name: /^Cancel$/i }).click();

    // 3. GL follows reversals + Katha-to-Katha balanced + HQ-14 stays Reconciled
    await page.goto(`${baseUrl}/admin/ledgers`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Contra Reverse/i }).first().click();
    await page.locator("#hq-contra-reason").fill("Phase 9a GL reversal test");
    await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByText(/Contra-entry reversal posted/i).waitFor({ state: "visible" });

    // Katha-to-Katha via HQ-05
    await page.getByRole("link", { name: /Katha-to-Katha Peer Desk/i }).click();
    await page.getByLabel(/Amount/i).first().fill("50");
    await page.getByRole("button", { name: /Review Peer Transfer/i }).click();
    await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByText(/Katha-to-Katha transfer completed/i).waitFor({ state: "visible" });
    await page.keyboard.press("Escape");

    // Check HQ-14 GL: unmapped note, Reverses GJ-..., drill-down opens reversal, layers Reconciled
    await page.getByRole("link", { name: /Central General Accounting/i }).click();
    await page.getByText(/Not yet posted to the journal:/i).waitFor({ state: "visible" });
    await page.getByText(/Reverses GJ-/i).first().waitFor({ state: "visible" });
    const reconAed = await page.getByTestId("hq14-recon-AED").innerText();
    assert.ok(reconAed.includes("Reconciled"), `Expected Reconciled on AED, got: ${reconAed}`);
    await page.getByRole("button", { name: /^Source$/i }).first().click();
    await page.getByText(/Originating Transaction/i).waitFor({ state: "visible" });
    await page.keyboard.press("Escape");

    // 4. Quota Draw (Manager PIN immediate) & VIP Overdraft (Pending HQ -> Approve / Reject) + Customer Portal check
    await page.getByRole("button", { name: "Prototype switch portal" }).click();
    await page.getByRole("menuitem", { name: /Branch Portal/i }).click();
    await page.getByRole("link", { name: /Counter Transactions/i }).click();
    await page.getByRole("tab", { name: /2\. Active Loans & Dues/i }).click();

    // Within quota: block > Available, then Manager PIN succeeds
    await page.getByRole("button", { name: /VIP Overdraft \/ Quota Draw/i }).click();
    await page.locator("#qd-amt").fill("999999");
    await page.getByRole("button", { name: /Draw Within Quota/i }).click();
    await page.getByText(/exceeds Available quota/i).waitFor({ state: "visible" });

    await page.locator("#qd-amt").fill("100");
    await page.getByRole("button", { name: /Draw Within Quota/i }).click();
    await enterPin(page, "1234");
    await page.getByText(/Quota draw completed/i).waitFor({ state: "visible" });

    // VIP Overdraft -> submit -> approve at HQ-01 -> verify Overdraft on HQ-03 & CP-02/CP-05 without Source text
    await page.getByRole("button", { name: /VIP Overdraft \/ Quota Draw/i }).click();
    await page.locator("#qd-mode").click();
    await page.getByRole("option", { name: /VIP Overdraft/i }).click();
    await page.locator("#qd-amt").fill("350");
    await page.locator("#qd-reason").fill("Phase 9a VIP overdraft");
    await page.getByRole("button", { name: /Submit VIP Overdraft for HQ/i }).click();
    await enterPin(page, "1234");
    await page.getByText(/VIP Overdraft submitted/i).waitFor({ state: "visible" });

    // Switch to HQ-01 and approve VIP Overdraft (in-session SPA)
    await page.getByRole("button", { name: "Prototype switch portal" }).click();
    await page.getByRole("menuitem", { name: /Main HQ Portal/i }).click();
    await page.getByRole("row", { name: /VIP Overdraft/i }).first().getByRole("button", { name: /^Approve$/i }).click();
    await page.getByRole("button", { name: /Enter HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByText(/Approved by HQ/i).first().waitFor({ state: "visible" });

    // Verify Overdraft exposure line on HQ-03 via SPA sidebar link
    await page.getByRole("link", { name: /Customer Profile & Quotas/i }).click();
    await page.getByText(/Overdraft/i).first().waitFor({ state: "visible" });

    // Switch to Customer Portal (/my) via PortalSwitcher to verify statement & notifications without Source text
    await page.getByRole("button", { name: "Prototype switch portal" }).click();
    await page.getByRole("menuitem", { name: /Customer Portal/i }).click();
    await page.waitForTimeout(300);
    if (page.url().includes("/my/login")) {
      await page.getByLabel("Registered Email").fill("abdullah.mansoor@example.test");
      await page.getByLabel("Password").fill("Password123!");
      await page.getByRole("button", { name: "Sign In" }).click();
      await page.waitForURL(/\/my\/dashboard/);
    }
    await page.getByRole("link", { name: /Statements/i }).first().click();
    await page.waitForURL(/\/my\/statements/);
    await page.waitForLoadState("networkidle");
    const stmtBody = await page.locator("body").innerText();
    assert.ok(stmtBody.includes("Overdraft") || stmtBody.includes("Quota Draw"), "Expected Quota Draw / Overdraft in CP-02 statement");
    assert.equal(/\bSource [123]\b/i.test(stmtBody), false, "Forbidden Source 1/2/3 text on CP-02");

    // Verify /my/* routes have zero forbidden text
    for (const r of ["/my/dashboard", "/my/statements", "/my/tracking", "/my/beneficiaries", "/my/profile"]) {
      await page.goto(`${baseUrl}${r}`, { waitUntil: "networkidle" });
      const body = await page.locator("body").innerText();
      assert.equal(/\b(Source [123]|WAC|margin|profit|acquisition cost|OTP|commission)\b/i.test(body), false, `Forbidden text on ${r}`);
    }

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join(" | ")}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join(" | ")}`);
    assert.equal(failedRequests.length, 0, `Failed requests: ${failedRequests.join(" | ")}`);

    console.log("PHASE 9A VERIFY: ALL CHECKS PASSED");
  } finally {
    if (browser) await browser.close();
    killProcessTree(server);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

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

async function assertNoOtpText(page, label) {
  const body = await page.locator("body").innerText();
  assert.equal(/sender otp|customer otp/i.test(body), false, `Forbidden OTP text on ${label}`);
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

    // 1. HQ-09 Cash, Vaults, Banks & Inter-Location Settlement (/admin/vaults)
    await page.goto(`${baseUrl}/admin/vaults`, { waitUntil: "networkidle" });
    await page.getByTestId("hq-vaults-page").waitFor({ state: "visible" });
    await page.getByText(/Reconciled 1:1/i).first().waitFor({ state: "visible" });
    await assertNoHorizontalOverflow(page, "HQ-09 1366x768");
    await assertNoOtpText(page, "HQ-09");

    // Approve Vault-to-Bank / CIT
    const citBtn = page.getByRole("button", { name: /Approve Vault-to-Bank \/ CIT/i }).first();
    if (await citBtn.count()) {
      await citBtn.click();
      await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
      await enterPin(page, "1234");
      await page.getByText(/confirmed to branch bank/i).waitFor({ state: "visible" });
    }

    // Tab 2: Damaged & Counterfeit
    await page.getByRole("tab", { name: /Damaged & Counterfeit/i }).click();
    await page.getByTestId("hq-damaged-policy-btn").click();
    await page.getByPlaceholder(/Reason \/ pack batch note/i).fill("Case 32 test policy");
    await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByText(/Damaged-note policy/i).first().waitFor({ state: "visible" });

    // Tab 3: Daily Closing & Faraq
    await page.getByRole("tab", { name: /Daily Closing & Faraq/i }).click();
    await page.getByRole("button", { name: /Investigate & Classify/i }).first().click();
    await page.locator("#hq-faraq-reason").fill("Count verified against drawer log");
    await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByText(/Faraq classified as/i).waitFor({ state: "visible" });

    await page.getByRole("button", { name: /Lock Day & Rollover/i }).first().click();
    await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByText(/Locked · Next Open Unblocked/i).first().waitFor({ state: "visible" });

    // Tab 4: Inter-Location Settlement (per pair, per currency)
    await page.getByRole("tab", { name: /Inter-Location Settlement/i }).click();
    await page.getByTestId("ils-pos-UAE-Pakistan-AED").waitFor({ state: "visible" });
    await page.getByTestId("ils-pos-UAE-KSA-SAR").waitFor({ state: "visible" });
    await page.getByTestId("ils-pos-KSA-Pakistan-PKR").waitFor({ state: "visible" });

    await page.getByTestId("hq-record-settlement-btn").click();
    await page.locator("#hq-settle-amt").fill("10000");
    await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByText(/Settlement tranche/i).first().waitFor({ state: "visible" });
    const posText = await page.getByTestId("ils-pos-UAE-Pakistan-AED").innerText();
    assert.ok(posText.includes("90,000.00"), `Expected 90,000.00 after 10,000 tranche, got: ${posText}`);

    // Verify /branch/vault does NOT show HQ-exclusive Source 1/2/3 or Moving WAC strings
    await page.goto(`${baseUrl}/branch/vault`, { waitUntil: "networkidle" });
    const branchVaultText = await page.locator("body").innerText();
    assert.equal(/Source 1 \(Owned\)|Moving WAC/i.test(branchVaultText), false);

    // 2. HQ-10 Treasury, Currency Inventory (WAC) & Funding Exposure (/admin/inventory)
    await page.goto(`${baseUrl}/admin/inventory`, { waitUntil: "networkidle" });
    await page.getByTestId("hq-inventory-page").waitFor({ state: "visible" });
    await assertNoHorizontalOverflow(page, "HQ-10 1366x768");

    // Case 23 exact Moving WAC formula: 5M PKR (64,935.06 AED) + 10M PKR (130,718.95 AED) = 15,000,000 / 195,654.01 = 76.6659
    await page.getByTestId("hq-record-acq-btn").click();
    await page.locator("#hq-acq-amt").fill("10000000");
    await page.locator("#hq-acq-cost").fill("130718.95");
    await page.locator("#hq-acq-sup").fill("Case 23 Supplier");
    const previewWac = await page.getByTestId("preview-wac").innerText();
    assert.equal(previewWac.trim(), "76.6659", `Expected preview WAC 76.6659, got ${previewWac}`);
    await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByText(/Moving WAC 76\.6659/i).waitFor({ state: "visible" });
    const updatedPoolWac = await page.getByTestId("wac-value-PKR").innerText();
    assert.equal(updatedPoolWac.trim(), "76.6659");

    // Source 2 Replenishment
    await page.getByRole("tab", { name: /Source 2/i }).click();
    await page.getByTestId("s2-row-S2-EXP-201").getByRole("button", { name: /Settle Replenishment/i }).click();
    await page.locator("#hq-s2-cost").fill("38000");
    await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByTestId("s2-row-S2-EXP-201").getByText(/Realized/i).waitFor({ state: "visible" });

    // Valuation: Main Admin HQ PIN alone MUST be refused; HQ Finance PIN succeeds
    await page.getByRole("tab", { name: /Period-End Valuation/i }).click();
    await page.getByTestId("hq-post-valuation-btn").click();
    await page.getByRole("button", { name: /Proceed to HQ Finance PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByText(/HQ Finance role is required/i).waitFor({ state: "visible" });
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^Cancel$/i }).click();

    // Switch HQ role to HQ Finance in header
    await page.getByRole("button", { name: "HQ role menu" }).click();
    await page.getByRole("menuitem", { name: "HQ Finance" }).click();
    await page.getByTestId("hq-post-valuation-btn").click();
    await page.getByRole("button", { name: /Proceed to HQ Finance PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByText(/VAL-2026-12-PKR/i).first().waitFor({ state: "visible" });

    // Switch back to Main Admin
    await page.getByRole("button", { name: "HQ role menu" }).click();
    await page.getByRole("menuitem", { name: "Main Admin" }).click();

    // 3. HQ-11 Business Expenses & Bank Charges (/admin/expenses)
    // First create a major expense at HQ-11 or branch (same store), then approve at HQ-11
    await page.goto(`${baseUrl}/admin/expenses`, { waitUntil: "networkidle" });
    await page.getByTestId("hq-expenses-page").waitFor({ state: "visible" });
    await assertNoHorizontalOverflow(page, "HQ-11 1366x768");
    await page.getByTestId("hq11-total-AED").waitFor({ state: "visible" });
    await page.getByTestId("hq11-total-PKR").waitFor({ state: "visible" });
    await page.getByTestId("hq11-total-SAR").waitFor({ state: "visible" });

    // Approve an existing Pending HQ approval major expense
    const approveMajorBtn = page.getByRole("button", { name: /Approve Major/i }).first();
    if (await approveMajorBtn.count()) {
      await approveMajorBtn.click();
      await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
      await enterPin(page, "1234");
      await page.getByText(/approved by HQ/i).waitFor({ state: "visible" });
    }

    // Check Bank & Transaction Charges tab
    await page.getByRole("tab", { name: /Bank & Transaction Charges/i }).click();
    await page.getByText(/Bank Fee/i).first().waitFor({ state: "visible" });

    // 4. HQ-12 Partner Offices & Faxes (/admin/partners)
    await page.goto(`${baseUrl}/admin/partners`, { waitUntil: "networkidle" });
    await page.getByTestId("hq-partners-page").waitFor({ state: "visible" });
    await assertNoHorizontalOverflow(page, "HQ-12 1366x768");
    await page.getByText("Al Noor Exchange LLC").waitFor({ state: "visible" });
    await page.getByText("Indus Valley Sarafi").waitFor({ state: "visible" });
    await page.getByText("Riyadh Oasis Partners").waitFor({ state: "visible" });

    // Fax Log -> Link Scan -> verify Linked on BR-08
    await page.getByRole("tab", { name: /Fax Log/i }).click();
    const linkScanBtn = page.getByRole("button", { name: /Link Scan/i }).first();
    await linkScanBtn.click();
    await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByText(/linked to/i).first().waitFor({ state: "visible" });

    // Statement Reconciliation -> Match + Resolve Discrepancy
    await page.getByRole("tab", { name: /Statement Reconciliation/i }).click();
    await page.getByTestId("hq12-stmt-STMT-IVS-901").getByRole("button", { name: /^Match$/i }).click();
    await page.getByTestId("hq12-stmt-STMT-IVS-901").getByText("Matched").waitFor({ state: "visible" });

    await page.getByTestId("hq12-stmt-STMT-ROP-778").getByRole("button", { name: /Resolve Discrepancy/i }).click();
    await page.locator("#hq-disc-reason").fill("Bank fee variance acknowledged by partner");
    await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByTestId("hq12-stmt-STMT-ROP-778").getByText("Matched").waitFor({ state: "visible" });

    // 5. ?empty=1, ?error=1, and 1024x768 on all 4 routes
    for (const route of [
      "/admin/vaults",
      "/admin/inventory",
      "/admin/expenses",
      "/admin/partners",
    ]) {
      await page.goto(`${baseUrl}${route}?empty=1`, { waitUntil: "networkidle" });
      await page.goto(`${baseUrl}${route}?error=1`, { waitUntil: "networkidle" });
      await page.getByText(/Unable to load/i).waitFor({ state: "visible" });
    }

    await page.setViewportSize({ width: 1024, height: 768 });
    for (const route of [
      "/admin/vaults",
      "/admin/inventory",
      "/admin/expenses",
      "/admin/partners",
    ]) {
      await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
      await assertNoHorizontalOverflow(page, `${route} 1024x768`);
    }

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join(" | ")}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join(" | ")}`);
    assert.equal(failedRequests.length, 0, `Failed requests: ${failedRequests.join(" | ")}`);

    console.log("PHASE 8C VERIFY: ALL CHECKS PASSED");
  } finally {
    if (browser) await browser.close();
    killProcessTree(server);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

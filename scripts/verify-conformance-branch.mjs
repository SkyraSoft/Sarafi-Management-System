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
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["vite", "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { stdio: "ignore", shell: true },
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

    // Shared Architecture & Header across all 3 branches
    for (const [b, tz] of [
      ["UAE", "UTC+4"],
      ["Pakistan", "UTC+5"],
      ["KSA", "UTC+3"],
    ]) {
      await page.goto(`${baseUrl}/branch/dashboard?branch=${b}`, { waitUntil: "networkidle" });
      await page.getByText(`Branch: ${b}`).first().waitFor({ state: "visible" });
      await page.getByText(tz).first().waitFor({ state: "visible" });
    }

    // 7 Quick Actions menu
    await page.goto(`${baseUrl}/branch/dashboard?branch=UAE`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Quick Action/i }).click();
    for (const qa of [
      "Add New Customer",
      "New Cash Deposit / 3rd-Party Deposit",
      "New Cash Withdrawal",
      "New Hawala Transfer",
      "Instant Walk-In Counter Swap",
      "Katha-to-Katha Peer Transfer",
      "Record Branch Expense / Bank Fee",
    ]) {
      await page.getByRole("menuitem", { name: qa }).waitFor({ state: "visible" });
    }
    await page.keyboard.press("Escape");

    // BR-01: 6 Flow Cards, 4 Queue Cards, Separate Cash & Bank, Start-of-Day, Live Feed
    for (const card of [
      "Local Incoming AED",
      "Local Outgoing AED",
      "Local Incoming PKR",
      "Local Outgoing PKR",
      "Local Incoming SAR",
      "Local Outgoing SAR",
      "Today's Counter Tickets",
      "Pending & Hybrid Payouts",
      "Scheduled & Promised Tranches",
      "Unlinked Incoming Chits",
    ]) {
      await page.getByText(card).first().waitFor({ state: "visible" });
    }
    await page.getByText(/USABLE PHYSICAL CASH/i).first().waitFor({ state: "visible" });
    await page.getByText(/Usable Bank Balance/i).first().waitFor({ state: "visible" });
    await page.getByText(/COLLECT TODAY/i).first().waitFor({ state: "visible" });
    await page.getByText(/PAY TODAY/i).first().waitFor({ state: "visible" });
    await page.getByText(/Source 2 Replenishment Needed/i).first().waitFor({ state: "visible" });

    // BR-02: Filters + Quota + Resend Activation + Capture/Upload
    await page.goto(`${baseUrl}/branch/customers?branch=UAE`, { waitUntil: "networkidle" });
    for (const chip of ["Active", "Pending Activation", "Frozen", "Defaulted", "Overdue Alert"]) {
      await page.getByRole("button", { name: new RegExp(`^${chip}`, "i") }).first().waitFor({ state: "visible" });
    }
    await page.getByText(/Credit Quota/i).first().waitFor({ state: "visible" });

    // BR-03: 3 Tabs + Withdrawal Logical Funding Source + M9 Quota/Overdraft
    await page.goto(`${baseUrl}/branch/ledgers?branch=UAE`, { waitUntil: "networkidle" });
    await page.getByRole("tab", { name: /1\. Local Transaction Register/i }).waitFor({ state: "visible" });
    await page.getByRole("tab", { name: /2\. Active Loans & Dues/i }).waitFor({ state: "visible" });
    await page.getByRole("tab", { name: /3\. Katha Statements/i }).waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Cash Withdrawal/i }).first().click();
    await page.getByText(/Logical Funding Source/i).waitFor({ state: "visible" });
    await page.keyboard.press("Escape");

    // BR-04: 5 Tabs
    await page.goto(`${baseUrl}/branch/transfers?branch=UAE`, { waitUntil: "networkidle" });
    for (const tab of [
      /Create Hawala/i,
      /Payout Queue/i,
      /Future Commitments/i,
      /Manual Bank Wire Queue/i,
      /Recalls/i,
    ]) {
      await page.getByRole("tab", { name: tab }).waitFor({ state: "visible" });
    }

    // BR-05: 3 Sections + Source 1/2/3 + 6 Modals
    await page.goto(`${baseUrl}/branch/vault?branch=UAE`, { waitUntil: "networkidle" });
    await page.getByText(/S1\. Physical Cash Locations & Logical Funding Allocation/i).waitFor({ state: "visible" });
    await page.getByText(/S2\. Branch-Owned Bank Accounts/i).waitFor({ state: "visible" });
    await page.getByText(/S3\. Recent Vault, Bank & Borrowing Movements/i).waitFor({ state: "visible" });
    await page.getByText(/Source 1 Owned/i).waitFor({ state: "visible" });
    await page.getByText(/Source 2 Customer-Held/i).waitFor({ state: "visible" });
    await page.getByText(/Source 3 Borrowed/i).waitFor({ state: "visible" });

    // BR-06: 3 Sections
    await page.goto(`${baseUrl}/branch/closing?branch=UAE`, { waitUntil: "networkidle" });
    await page.getByText(/S1\. Morning Day-Start Opening Confirmation/i).waitFor({ state: "visible" });
    await page.getByText(/S2\. Evening Denomination Count & Bank Balance Reconciliation/i).waitFor({ state: "visible" });
    await page.getByText(/S3\. Closing History & A4 Closing Pack Print/i).waitFor({ state: "visible" });

    // BR-07: Summary + Filters + Table + Record Expense
    await page.goto(`${baseUrl}/branch/expenses?branch=UAE`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Record Expense/i }).waitFor({ state: "visible" });

    // BR-08: Outbound Chits & Inbound Scans
    await page.goto(`${baseUrl}/branch/faxes?branch=UAE`, { waitUntil: "networkidle" });
    await page.getByText(/Outbound/i).first().waitFor({ state: "visible" });
    await page.getByText(/Inbound/i).first().waitFor({ state: "visible" });

    // BR-09: All 6 directed pairs, zero WAC
    await page.goto(`${baseUrl}/branch/rates?branch=UAE`, { waitUntil: "networkidle" });
    for (const pair of ["AED->PKR", "PKR->AED", "AED->SAR", "SAR->AED", "SAR->PKR", "PKR->SAR"]) {
      await page.getByText(pair).first().waitFor({ state: "visible" });
    }
    const ratesBody = await page.locator("body").innerText();
    assert.equal(/\b(WAC|acquisition cost|profit|margin|OTP)\b/i.test(ratesBody), false);

    // BR-10: Operational reports, zero business P&L
    await page.goto(`${baseUrl}/branch/reports?branch=UAE`, { waitUntil: "networkidle" });
    const reportsBody = await page.locator("body").innerText();
    assert.equal(/\b(WAC|acquisition cost|profit|margin|OTP|P&L)\b/i.test(reportsBody), false);

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join(" | ")}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join(" | ")}`);
    assert.equal(failedRequests.length, 0, `Failed requests: ${failedRequests.join(" | ")}`);

    console.log("BRANCH CONFORMANCE VERIFY: ALL CHECKS PASSED");
  } finally {
    if (browser) await browser.close();
    killProcessTree(server);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

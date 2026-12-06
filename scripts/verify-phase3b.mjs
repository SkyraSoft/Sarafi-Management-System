import assert from "node:assert/strict";
import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = process.cwd();
const SCREENSHOT_DIR = path.join(ROOT, "screenshots");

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
    // ignore already exited
  }
}

async function enterPin(page, pin) {
  const pinInput = page.getByPlaceholder("••••");
  await pinInput.waitFor({ state: "visible" });
  await pinInput.fill(pin);
  await page.getByRole("button", { name: "Authorize" }).click();
}

async function main() {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Starting preview server on ${baseUrl}...`);

  const previewProc = spawn(
    process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(port), "--strictPort", "--bypass-lock", "--host", "127.0.0.1"], { cwd: ROOT, stdio: "ignore" },
  );

  let browser;
  let passed = 0;
  let total = 0;
  const externalRequests = [];

  async function runTest(name, page, fn) {
    total += 1;
    try {
      await fn();
      passed += 1;
      console.log(`PASS: ${name}`);
    } catch (err) {
      console.error(`FAIL: ${name} -> ${err.message}`);
      fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `fail-${slug}.png`),
        fullPage: true,
      });
      throw err;
    }
  }

  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, ...(process.env.TEST_TZ ? { timezoneId: process.env.TEST_TZ } : {}) });
    const page = await context.newPage();
    if (process.env.FAKE_NOW) {
      await page.clock.setFixedTime(process.env.FAKE_NOW);
    }

    const consoleErrors = [];
    const pageErrors = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("request", (req) => {
      try {
        const u = new URL(req.url());
        if (
          u.protocol.startsWith("http") &&
          u.hostname !== "localhost" &&
          u.hostname !== "127.0.0.1"
        ) {
          externalRequests.push(req.url());
        }
      } catch {
        // ignore
      }
    });

    await runTest("BR-03 (b, n) Active Loans lists Overdue & Due Today; dev HQ buttons hidden without ?dev=1", page, async () => {
      await page.goto(`${baseUrl}/branch/ledgers?branch=UAE`, { waitUntil: "networkidle" });
      await page.getByRole("tab", { name: /2\. Active Loans & Dues/i }).click();
      await page.getByText("Overdue").first().waitFor({ state: "visible" });
      await page.getByText("Due Today").first().waitFor({ state: "visible" });
      assert.equal(await page.getByRole("button", { name: "Simulate HQ approve" }).count(), 0);
    });

    await runTest("BR-03 (c) Create Loan: Cash guard, Staff+Manager PIN, compulsory Loan Agreement ORIGINAL", page, async () => {
      await page.getByRole("button", { name: /Create Loan Receivable/i }).click();
      // Blocked above branch usable cash (490,700 AED)
      await page.locator("#ln-amt").fill("9999999");
      await page.getByRole("button", { name: "Create & Disburse" }).click();
      await page.getByText(/Disbursement exceeds branch Usable Physical Cash/i).waitFor({ state: "visible" });

      await page.locator("#ln-amt").fill("1500");
      await page.getByRole("button", { name: "Create & Disburse" }).click();
      await enterPin(page, "1234");
      await enterPin(page, "1234");

      // Compulsory Loan Agreement dialog: no Skip button
      const dlg = page.getByRole("dialog");
      await dlg.waitFor({ state: "visible" });
      assert.equal(await dlg.getByRole("button", { name: /Skip/i }).count(), 0);
      await page.keyboard.press("Escape");
      await dlg.waitFor({ state: "hidden" });

      // Leaving without printing shows "Print pending"
      await page.getByText("Print pending").first().waitFor({ state: "visible" });

      // Print from Details drawer -> opens LoanAgreementDialog -> click Print ORIGINAL -> sets Printed
      await page.getByRole("button", { name: "Details" }).first().click();
      await page.evaluate(() => { window.print = () => {}; });
      await page.getByRole("button", { name: "Print Loan Agreement ORIGINAL" }).click();
      await page.getByRole("button", { name: "Print ORIGINAL" }).click();
      await page.getByText(/Loan Agreement ORIGINAL printed/i).waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      assert.equal(await page.getByText("Print pending").count(), 0);
    });

    await runTest("BR-03 (d) Partial repayment, over-repayment block, full repayment -> Repaid", page, async () => {
      // LR-UAE-108 has AED 3,500.00 remaining
      await page.getByLabel("Search loans").fill("LR-UAE-108");
      await page.getByRole("button", { name: "Record Repayment" }).first().click();
      await page.locator("#rep-amt").fill("9999");
      await page.getByRole("button", { name: "Confirm Repayment" }).click();
      await page.getByText(/exceeds remaining principal/i).waitFor({ state: "visible" });

      // Partial 1,500
      await page.locator("#rep-amt").fill("1500");
      await page.getByRole("button", { name: "Confirm Repayment" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();
      await page.getByText("AED 2,000.00").first().waitFor({ state: "visible" });

      // Full remaining 2,000 -> Repaid
      await page.getByRole("button", { name: "Record Repayment" }).first().click();
      await page.locator("#rep-amt").fill("2000");
      await page.getByRole("button", { name: "Confirm Repayment" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();
      await page.getByText("Repaid", { exact: true }).first().waitFor({ state: "visible" });
      await page.getByLabel("Search loans").fill("");
    });

    await runTest("BR-03 (e) Cross-currency repayment (AED loan repaid in PKR) + out-of-guardrail Manager PIN", page, async () => {
      await page.getByLabel("Search loans").fill("LR-UAE-105");
      await page.getByRole("button", { name: "Record Repayment" }).first().click();
      await page.locator("#rep-ccy").click();
      await page.getByRole("option", { name: "PKR" }).click();
      await page.locator("#rep-amt").fill("38500");
      // Out of guardrail rate: 0.0150 vs ref 0.0128
      await page.locator("#rep-rate").fill("0.0150");
      await page.getByRole("button", { name: "Confirm Repayment" }).click();
      await page.getByText(/Rate is outside guardrail; enter an override reason/i).waitFor({ state: "visible" });
      await page.locator("#rep-override-reason").fill("Agreed FX rate");
      await page.getByRole("button", { name: "Confirm Repayment" }).click();
      await enterPin(page, "1234"); // Manager PIN
      await enterPin(page, "1234"); // Staff PIN
      await page.getByRole("button", { name: "Skip (no print)" }).click();
      await page.getByLabel("Search loans").fill("");

      // Check 2 linked rows in Register (FX Conversion & Loan Repayment)
      await page.getByRole("tab", { name: /1\. Local Transaction Register/i }).click();
      await page.getByText("FX Conversion").first().waitFor({ state: "visible" });
      await page.getByText("Loan Repayment").first().waitFor({ state: "visible" });
      await page.getByRole("tab", { name: /2\. Active Loans & Dues/i }).click();
    });

    await runTest("BR-03 (f) Cross-branch repayment shows Internal clearing pending", page, async () => {
      await page.getByLabel("Search loans").fill("LR-UAE-104");
      await page.getByRole("button", { name: "Record Repayment" }).first().click();
      await page.getByText("Internal clearing pending with Pakistan").waitFor({ state: "visible" });
      await page.locator("#rep-amt").fill("2000");
      await page.getByRole("button", { name: "Confirm Repayment" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();
      await page.getByRole("button", { name: "Details" }).first().click();
      await page.getByText(/Internal clearing pending with Pakistan/i).first().waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      await page.getByLabel("Search loans").fill("");
    });

    await runTest("BR-03 (g) Reverse same-day repayment, Reallocate, prior-day -> Pending HQ approval", page, async () => {
      // LR-UAE-101 has 1 today repayment (RCP-UAE-101) & 1 yesterday repayment (RCP-UAE-098)
      await page.getByLabel("Search loans").fill("LR-UAE-101");
      await page.getByRole("button", { name: "Details" }).first().click();
      // Reverse today's repayment (first Reverse / Reallocate button)
      await page.getByRole("button", { name: "Reverse / Reallocate" }).first().click();
      await page.locator("#m7-reason").fill("Mistaken allocation");
      await page.getByRole("button", { name: "Confirm with Manager PIN" }).click();
      await enterPin(page, "1234");
      await page.getByText("Reversed", { exact: true }).first().waitFor({ state: "visible" });

      // Prior-day repayment -> Pending HQ approval
      await page.getByRole("button", { name: "Reverse / Reallocate" }).first().click();
      await page.locator("#m7-reason").fill("Prior day correction");
      await page.getByRole("button", { name: "Confirm with Manager PIN" }).click();
      await enterPin(page, "1234");
      await page.getByText(/Pending HQ approval/i).first().waitFor({ state: "visible" });
      await page.keyboard.press("Escape");

      // Phase 3b gap 1: Reallocate a same-day repayment from LR-UAE-102 to LR-UAE-101
      await page.getByLabel("Search loans").fill("LR-UAE-102");
      await page.getByRole("button", { name: "Record Repayment" }).first().click();
      await page.locator("#rep-amt").fill("500");
      await page.getByRole("button", { name: "Confirm Repayment" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();

      await page.getByRole("button", { name: "Details" }).first().click();
      await page.getByRole("button", { name: "Reverse / Reallocate" }).first().click();
      await page.locator("#m7-mode").click();
      await page.getByRole("option", { name: /Reallocate to Another Loan/i }).click();
      await page.locator("#m7-reason").fill("Reallocate to LR-UAE-101");
      await page.getByRole("button", { name: "Confirm with Manager PIN" }).click();
      await enterPin(page, "1234");
      await page.getByText("Reallocated", { exact: true }).first().waitFor({ state: "visible" });
      await page.keyboard.press("Escape");

      // Phase 3b gap 2: Submit Due-Date Extension on LR-UAE-102
      await page.getByRole("button", { name: "Request Extension" }).first().click();
      await page.locator("#ext-date").fill("2030-01-15");
      await page.locator("#ext-reason").fill("Customer requested extension");
      await page.getByRole("button", { name: "Submit with Staff PIN" }).click();
      await enterPin(page, "1234");
      await page.getByText("Extension Pending HQ").first().waitFor({ state: "visible" });
      await page.getByLabel("Search loans").fill("");
    });

    await runTest("BR-03 (h, i) Extension & Quota Draw + ?dev=1 Simulate HQ approve/reject", page, async () => {
      await page.goto(`${baseUrl}/branch/ledgers?branch=UAE&dev=1`, { waitUntil: "networkidle" });
      await page.getByRole("tab", { name: /2\. Active Loans & Dues/i }).click();

      // Quota Draw (M9): Draw within approved quota (Manager PIN completes immediately)
      await page.getByRole("button", { name: /VIP Overdraft \/ Quota Draw/i }).click();
      await page.locator("#qd-amt").fill("999999");
      await page.getByRole("button", { name: /Draw Within Quota/i }).click();
      await page.getByText(/exceeds Available quota/i).waitFor({ state: "visible" });

      await page.locator("#qd-amt").fill("5000");
      await page.getByRole("button", { name: /Draw Within Quota/i }).click();
      await enterPin(page, "1234");
      await page.getByText(/Quota draw completed/i).waitFor({ state: "visible" });

      // VIP Overdraft (M9): Pending HQ approval -> ?dev=1 Simulate HQ approve/reject
      await page.getByRole("button", { name: /VIP Overdraft \/ Quota Draw/i }).click();
      await page.locator("#qd-mode").click();
      await page.getByRole("option", { name: /VIP Overdraft/i }).click();
      await page.locator("#qd-amt").fill("2500");
      await page.locator("#qd-reason").fill("VIP urgent settlement");
      await page.getByRole("button", { name: /Submit VIP Overdraft for HQ/i }).click();
      await enterPin(page, "1234");
      await page.getByText(/VIP Overdraft submitted/i).waitFor({ state: "visible" });

      // Simulate HQ approve/reject on VIP Overdraft + Extension
      await page.getByRole("button", { name: "Simulate HQ approve" }).first().click();
      await page.getByText(/HQ decision \(simulated\): approve/i).first().waitFor({ state: "visible" });
      await page.getByRole("button", { name: "Simulate HQ reject" }).first().click();
      await page.getByText(/HQ decision \(simulated\): reject/i).first().waitFor({ state: "visible" });
    });

    await runTest("BR-03 (j) Local Reversal Request: same-day contra vs negative block vs prior-day Pending HQ", page, async () => {
      await page.goto(`${baseUrl}/branch/ledgers?branch=UAE`, { waitUntil: "networkidle" });
      // TXN-UAE-1023 is locked same-day Third-Party deposit (+25,000 AED to C-UAE-101)
      await page.getByLabel("Search register").fill("TXN-UAE-1023");
      await page.getByRole("button", { name: "Request Reversal" }).first().click();
      await page.locator("#m10-reason").fill("Duplicate entry");
      await page.getByRole("button", { name: "Confirm with Manager PIN" }).click();
      await enterPin(page, "1234");
      await page.getByText("Reversed", { exact: true }).first().waitFor({ state: "visible" });

      // Switch TimeframeFilter to "All Records" to see prior-day row TXN-UAE-1001
      await page.locator("header").getByRole("combobox").click();
      await page.getByRole("option", { name: "All Records" }).click();
      await page.getByLabel("Search register").fill("TXN-UAE-1001");
      await page.getByRole("button", { name: "Request Reversal" }).first().click();
      await page.locator("#m10-reason").fill("Prior day audit");
      await page.getByRole("button", { name: "Confirm with Manager PIN" }).click();
      await enterPin(page, "1234");
      await page.getByText("Pending HQ approval").first().waitFor({ state: "visible" });
      await page.getByLabel("Search register").fill("");
    });

    await runTest("BR-03 (k, l) Katha-Loan Isolation notice & Overdue customer transacts normally", page, async () => {
      // C-UAE-101 has Overdue loan LR-UAE-102
      await page.getByRole("button", { name: "New Cash Deposit" }).click();
      await page.getByText("This deposit does not repay the customer's loan. To repay a loan use Record Loan Repayment.").waitFor({ state: "visible" });
      await page.locator("#dep-amount").fill("200");
      await page.getByRole("button", { name: "Confirm Deposit" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();

      await page.getByRole("button", { name: "New Cash Withdrawal" }).click();
      await page.locator("#wd-amount").fill("100");
      await page.getByRole("button", { name: "Confirm Withdrawal" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();
    });

    await runTest("BR-03 (m, o) Cross-currency rule & ?empty=1 / ?error=1", page, async () => {
      const hasCombined = await page.evaluate(() => {
        const els = Array.from(document.querySelectorAll("td, span, p, div"));
        return els.some((el) => {
          if (el.children.length > 0) return false;
          const t = el.textContent ?? "";
          return /Total/i.test(t) && /AED/.test(t) && /PKR/.test(t);
        });
      });
      assert.equal(hasCombined, false);

      await page.goto(`${baseUrl}/branch/ledgers?empty=1`, { waitUntil: "networkidle" });
      await page.getByRole("tab", { name: /2\. Active Loans & Dues/i }).click();
      await page.getByText("No active loans").waitFor({ state: "visible" });

      await page.goto(`${baseUrl}/branch/ledgers?error=1`, { waitUntil: "networkidle" });
      await page.getByRole("tab", { name: /2\. Active Loans & Dues/i }).click();
      await page.getByText("Loans & Dues Unavailable").waitFor({ state: "visible" });
    });

    for (const branch of ["UAE", "Pakistan", "KSA"]) {
      for (const vp of [
        { width: 1366, height: 768 },
        { width: 1024, height: 768 },
      ]) {
        await runTest(
          `BR-03 Loans ${branch} at ${vp.width}x${vp.height} (0 overflow, 0 errors)`,
          page,
          async () => {
            await page.setViewportSize(vp);
            await page.goto(`${baseUrl}/branch/ledgers?branch=${branch}`, {
              waitUntil: "networkidle",
            });
            await page.getByRole("tab", { name: /2\. Active Loans & Dues/i }).click();
            await page.waitForTimeout(300);
            const overflow = await page.evaluate(
              () => document.documentElement.scrollWidth > window.innerWidth,
            );
            assert.equal(overflow, false);
          },
        );
      }
    }

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join("; ")}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join("; ")}`);
    assert.equal(externalRequests.length, 0, `External requests: ${externalRequests.join(", ")}`);

    console.log(`\nALL PHASE 3b TESTS PASSED: ${passed}/${total}`);
    console.log(`Console errors: ${consoleErrors.length}, Page errors: ${pageErrors.length}, External requests: ${externalRequests.length}`);
  } finally {
    if (browser) await browser.close();
    killProcessTree(previewProc);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

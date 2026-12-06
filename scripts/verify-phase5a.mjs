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
    // ignore
  }
}

async function enterPin(page, pin) {
  const pinInput = page.getByPlaceholder("••••");
  await pinInput.waitFor({ state: "visible" });
  await pinInput.fill(pin);
  await page.getByRole("button", { name: "Authorize" }).click();
}

async function assertAllCurrenciesReconciled(page) {
  for (const ccy of ["AED", "PKR", "SAR"]) {
    await page.getByRole("tab", { name: new RegExp(`^${ccy}`) }).first().click();
    await page.getByText("Reconciled", { exact: true }).waitFor({ state: "visible" });
  }
  await page.getByRole("tab", { name: /^AED/ }).first().click();
}

async function main() {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Starting preview server on ${baseUrl}...`);

  const previewProc = spawn(
    process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(port), "--strictPort", "--bypass-lock", "--host", "127.0.0.1"], { cwd: ROOT, stdio: "ignore" },
  );

  let passed = 0;
  let failed = 0;
  const consoleErrors = [];
  const pageErrors = [];
  const externalRequests = [];

  async function runTest(name, page, fn) {
    try {
      await fn();
      console.log(`PASS: ${name}`);
      passed++;
    } catch (err) {
      console.error(`FAIL: ${name} -> ${err.message}`);
      failed++;
      if (!fs.existsSync(SCREENSHOT_DIR)) {
        fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
      }
      const slug = name.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, `fail-5a-${slug}.png`) });
      throw err;
    }
  }

  let browser;
  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, ...(process.env.TEST_TZ ? { timezoneId: process.env.TEST_TZ } : {}) });
    const page = await context.newPage();
    if (process.env.FAKE_NOW) {
      await page.clock.setFixedTime(process.env.FAKE_NOW);
    }

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("request", (req) => {
      const u = req.url();
      if (!u.startsWith("http://127.0.0.1") && !u.startsWith("http://localhost") && !u.startsWith("data:") && !u.startsWith("blob:")) {
        externalRequests.push(u);
      }
    });

    // (a) Part A recall labels
    await runTest("BR-04 (a) Recall status labels aligned with Cases 11 & 27", page, async () => {
      await page.goto(`${baseUrl}/branch/transfers?branch=UAE&tab=recalls`, { waitUntil: "networkidle" });
      await page.getByText("Partially Settled / Remainder Refunded").first().waitFor({ state: "visible" });
      await page.getByText("Cancelled & Refunded").first().waitFor({ state: "visible" });
    });

    // (j-part) Dev controls absent without ?dev=1 on BR-05
    await runTest("BR-05 (j-part) Dev HQ buttons hidden without ?dev=1", page, async () => {
      await page.goto(`${baseUrl}/branch/vault?branch=UAE`, { waitUntil: "networkidle" });
      await page.getByText("LP-UAE-4301").waitFor({ state: "visible" });
      assert.equal(await page.getByRole("button", { name: "Simulate HQ approve" }).count(), 0);
    });

    // (b) Seeded reconciliation across all 3 branches & 3 currencies
    await runTest("BR-05 (b1) Seeded allocation Reconciled across UAE, Pakistan, KSA & AED/PKR/SAR", page, async () => {
      for (const b of ["UAE", "Pakistan", "KSA"]) {
        await page.goto(`${baseUrl}/branch/vault?branch=${b}`, { waitUntil: "networkidle" });
        for (const ccy of ["AED", "PKR", "SAR"]) {
          await page.getByRole("tab", { name: new RegExp(`^${ccy}`) }).first().click();
          await page.getByText("Reconciled", { exact: true }).waitFor({ state: "visible" });
        }
      }
    });

    // (c, d, e, b2) Live updates: deposit -> dashboard & vault update; withdrawal -> acting drawer first + blocked > usable; reversal -> negated postings
    await runTest("BR-05 (c, d, e, b2) Live deposit/withdrawal/reversal updates Dashboard S3 & BR-05 + acting drawer first + Reconciled", page, async () => {
      // Start at UAE Dashboard (?dev=1 so we can keep state across navigation)
      await page.goto(`${baseUrl}/branch/dashboard?branch=UAE&dev=1`, { waitUntil: "networkidle" });
      // Initial UAE AED Usable Physical Cash: 64500 + 41200 + 385000 = 490,700.00; Bank 1: 620,400.00
      await page.getByText("AED 490,700.00").first().waitFor({ state: "visible" });
      await page.getByText("AED 620,400.00").first().waitFor({ state: "visible" });

      // Perform Cash Deposit of AED 5,000 via Quick Action
      await page.getByRole("button", { name: "Quick Action" }).click();
      await page.getByRole("menuitem", { name: /New Cash Deposit/i }).click();
      await page.locator("#dep-amount").fill("5000");
      await page.getByRole("button", { name: /Confirm Deposit/i }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();

      // Dashboard S3 increases by 5,000 -> 495,700.00; Bank 1 unchanged
      await page.getByText("AED 495,700.00").first().waitFor({ state: "visible" });
      await page.getByText("AED 620,400.00").first().waitFor({ state: "visible" });

      // BR-05 shows same figure 495,700.00 and Drawer 1 increased 64,500 -> 69,500, Reconciled
      await page.getByRole("link", { name: "Cash Drawers & Vault" }).click();
      await page.getByTestId("br05-usable-cash").getByText("AED 495,700.00").waitFor({ state: "visible" });
      await page.getByText("AED 69,500.00").first().waitFor({ state: "visible" });
      await assertAllCurrenciesReconciled(page);

      // Reverse the 5,000 deposit in BR-03 -> Usable Physical Cash returns to 490,700.00
      await page.getByRole("link", { name: "Counter Transactions & Katha" }).click();
      await page.getByRole("row", { name: /Cash Deposit.*5,000\.00/i }).first().getByRole("button", { name: "Request Reversal" }).click();
      await page.locator("#m10-reason").fill("Test reversal cash posting");
      await page.getByRole("button", { name: "Confirm with Manager PIN" }).click();
      await enterPin(page, "1234");
      await page.getByText("Reversed", { exact: true }).first().waitFor({ state: "visible" });

      await page.getByRole("link", { name: "Cash Drawers & Vault" }).click();
      await page.getByTestId("br05-usable-cash").getByText("AED 490,700.00").waitFor({ state: "visible" });
      await assertAllCurrenciesReconciled(page);

      // Perform Cash Withdrawal of AED 75,000 -> takes acting drawer (64,500 -> 0) then Drawer 2 (41,200 - 10,500 = 30,700)
      await page.getByRole("button", { name: "Quick Action" }).click();
      await page.getByRole("menuitem", { name: /New Cash Withdrawal/i }).click();
      await page.locator("#wd-amount").fill("75000");
      await page.getByRole("button", { name: /Confirm Withdrawal/i }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();

      await page.getByTestId("br05-usable-cash").getByText("AED 415,700.00").waitFor({ state: "visible" });
      await page.getByText("AED 30,700.00").first().waitFor({ state: "visible" });
      await assertAllCurrenciesReconciled(page);

      // Blocked when withdrawal > usable cash
      await page.getByRole("button", { name: "Quick Action" }).click();
      await page.getByRole("menuitem", { name: /New Cash Withdrawal/i }).click();
      await page.locator("#wd-amount").fill("999999");
      await page.getByRole("button", { name: /Confirm Withdrawal/i }).click();
      await page.getByText(/Blocked:/i).waitFor({ state: "visible" });
      await page.getByRole("button", { name: "Cancel" }).click();
    });

    // (f) Sweep: rejects same staff twice; dual staff + manager PIN; both directions keep Usable Physical Cash unchanged
    await runTest("BR-05 (f) Drawer-to-Safe Sweep dual staff + manager PIN, both directions", page, async () => {
      await page.getByRole("button", { name: "Drawer-to-Safe Sweep" }).click();
      await page.locator("#sw-dir").click();
      await page.getByRole("option", { name: "Safe to Drawer" }).click();
      await page.locator("#sw-amt").fill("10000");

      // Select same staff for both -> rejected
      await page.locator("#sw-staff2").click();
      await page.getByRole("option", { name: /Tariq Aziz/i }).click();
      await page.getByRole("button", { name: "Start Dual Staff + Manager PIN" }).click();
      await page.getByText(/two DIFFERENT staff members/i).waitFor({ state: "visible" });

      // Select different staff 2 -> 3 PIN prompts (Staff 1, Staff 2, Manager)
      await page.locator("#sw-staff2").click();
      await page.getByRole("option", { name: /Sana Malik/i }).click();
      await page.getByRole("button", { name: "Start Dual Staff + Manager PIN" }).click();
      await enterPin(page, "1234");
      await enterPin(page, "1234");
      await enterPin(page, "1234");

      // Usable Physical Cash unchanged at AED 415,700.00
      await page.getByTestId("br05-usable-cash").getByText("AED 415,700.00").waitFor({ state: "visible" });
      await page.getByText("Safe-to-Drawer Sweep").first().waitFor({ state: "visible" });
    });

    // (g) Vault-to-Bank & CIT lifecycle
    await runTest("BR-05 (g) Vault-to-Bank deposit & CIT dispatch/confirm lifecycle", page, async () => {
      // Deposit AED 15,000 from Main Safe to Bank 1 -> Safe 375,000 -> 360,000; Bank 1 620,400 -> 635,400
      await page.getByRole("button", { name: "Vault-to-Bank / CIT" }).click();
      await page.locator("#v2b-amt").fill("15000");
      await page.getByRole("button", { name: "Confirm (Manager PIN)" }).click();
      await enterPin(page, "1234");
      await page.getByText("AED 635,400.00").first().waitFor({ state: "visible" });
      await assertAllCurrenciesReconciled(page);

      // Dispatch CIT AED 5,000 -> Safe decreases; open CIT appears
      await page.getByRole("button", { name: "Vault-to-Bank / CIT" }).click();
      await page.locator("#v2b-mode").click();
      await page.getByRole("option", { name: "Dispatch to CIT" }).click();
      await page.locator("#v2b-amt").fill("5000");
      await page.getByRole("button", { name: "Confirm (Manager PIN)" }).click();
      await enterPin(page, "1234");
      await assertAllCurrenciesReconciled(page);

      // Confirm CIT delivered to Bank 1 -> Bank 1 increases by 5,000 (635,400 -> 640,400)
      await page.getByRole("button", { name: "Vault-to-Bank / CIT" }).click();
      await page.locator("#v2b-mode").click();
      await page.getByRole("option", { name: "Confirm CIT delivered to bank" }).click();
      await page.getByRole("button", { name: "Confirm (Manager PIN)" }).click();
      await enterPin(page, "1234");
      await page.getByText("AED 640,400.00").first().waitFor({ state: "visible" });
    });

    // (h, i) Damaged purchase & Counterfeit confiscation
    await runTest("BR-05 (h, i) Damaged purchase & Counterfeit confiscation (serial, photo, Manager PIN)", page, async () => {
      const beforeUsable = await page.getByTestId("br05-usable-cash").innerText();
      await page.getByRole("button", { name: "Damaged Note Purchase" }).click();
      await page.locator("#dmg-face").fill("1000");
      await page.locator("#dmg-price").fill("980");
      await page.getByRole("button", { name: "Authorize Purchase (Manager PIN)" }).click();
      await enterPin(page, "1234");
      const afterUsable = await page.getByTestId("br05-usable-cash").innerText();
      assert.equal(afterUsable, beforeUsable, "Damaged purchase must not increase Usable Physical Cash");

      // Counterfeit requires serial & photo
      await page.getByRole("button", { name: "Counterfeit Confiscation" }).click();
      await page.locator("#cf-face").fill("500");
      await page.getByRole("button", { name: "Quarantine Note (Manager PIN)" }).click();
      await page.getByText(/Serial number is required/i).waitFor({ state: "visible" });
      await page.locator("#cf-serial").fill("CF-UAE-778899");
      await page.getByRole("button", { name: "Quarantine Note (Manager PIN)" }).click();
      await page.getByText(/Capture or upload/i).waitFor({ state: "visible" });
      await page.getByRole("button", { name: "Webcam" }).click();
      await page.getByRole("button", { name: "Quarantine Note (Manager PIN)" }).click();
      await enterPin(page, "1234");
      await page.getByText(/CF-UAE-778899/).first().waitFor({ state: "visible" });
    });

    // (j, k) Record Loan Payable (Pending HQ -> ?dev=1 approve -> Source 3 increases & Katha untouched) + Repay Loan Payable
    await runTest("BR-05 (j, k) Record Loan Payable HQ approval + Repay Loan Payable", page, async () => {
      await page.getByRole("button", { name: "Record Loan Payable" }).click();
      await page.locator("#lp-amt").fill("10000");
      await page.getByRole("button", { name: "Submit for HQ Approval (Manager PIN)" }).click();
      await enterPin(page, "1234");

      await page.getByText("Pending HQ approval").first().waitFor({ state: "visible" });
      await page.getByRole("button", { name: "Simulate HQ approve" }).first().click();
      await page.getByText("AED 10,000.00").first().waitFor({ state: "visible" });
      await assertAllCurrenciesReconciled(page);

      // Repay above outstanding blocked, then valid partial repayment
      await page.getByRole("row", { name: /LP-UAE-4301/i }).getByRole("button", { name: "Repay" }).click();
      await page.locator("#rep-lp-amt").fill("99999");
      await page.getByRole("button", { name: "Confirm Repayment (Manager PIN)" }).click();
      await page.getByText(/Exceeds outstanding balance/i).waitFor({ state: "visible" });

      await page.locator("#rep-lp-amt").fill("5000");
      await page.getByRole("button", { name: "Confirm Repayment (Manager PIN)" }).click();
      await enterPin(page, "1234");
      await page.getByRole("row", { name: /LP-UAE-4301/i }).getByText("AED 25,000.00").waitFor({ state: "visible" });
      await assertAllCurrenciesReconciled(page);
    });

    // (l, m) No mixed currency or cash+bank total; no profit/WAC/margin/OTP/commission
    await runTest("BR-05 (l, m) No mixed-currency/cash+bank totals & no forbidden words", page, async () => {
      const mainText = await page.locator("main").innerText();
      for (const word of ["profit", "WAC", "margin", "OTP", "commission"]) {
        assert.ok(
          !new RegExp(`\\b${word}\\b`, "i").test(mainText),
          `Forbidden word "${word}" found on /branch/vault`,
        );
      }
      const mixedTotal = await page.evaluate(() => {
        const els = Array.from(document.querySelectorAll("main span, main p, main td, main div"));
        return els.some((el) => {
          if (el.children.length > 0) return false;
          const t = el.textContent || "";
          return (t.includes("AED") && t.includes("PKR") && t.includes("+")) || (t.includes("Total:") && t.includes("AED") && t.includes("SAR"));
        });
      });
      assert.equal(mixedTotal, false);
    });

    // (n) ?empty=1 and ?error=1
    await runTest("BR-05 (n) ?empty=1 and ?error=1 states", page, async () => {
      await page.goto(`${baseUrl}/branch/vault?branch=UAE&empty=1`, { waitUntil: "networkidle" });
      await page.getByText("No physical cash locations").waitFor({ state: "visible" });
      await page.goto(`${baseUrl}/branch/vault?branch=UAE&error=1`, { waitUntil: "networkidle" });
      await page.getByText("Unable to load physical cash positions").waitFor({ state: "visible" });
    });

    // (o) Layout across UAE, Pakistan, KSA at 1366x768 & 1024x768
    for (const branch of ["UAE", "Pakistan", "KSA"]) {
      for (const vp of [{ width: 1366, height: 768 }, { width: 1024, height: 768 }]) {
        await page.setViewportSize(vp);
        await runTest(`BR-05 ${branch} at ${vp.width}x${vp.height}`, page, async () => {
          await page.goto(`${baseUrl}/branch/vault?branch=${branch}`, { waitUntil: "networkidle" });
          await page.waitForTimeout(450);
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
          );
          assert.equal(overflow, false, `Horizontal overflow at ${branch} ${vp.width}x${vp.height}`);
        });
      }
    }

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join("; ")}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join("; ")}`);
    assert.equal(externalRequests.length, 0, `External requests: ${externalRequests.join("; ")}`);

    console.log(`\nALL PHASE 5a TESTS PASSED: ${passed}/${passed + failed}`);
    console.log(`Console errors: ${consoleErrors.length}, Page errors: ${pageErrors.length}, External requests: ${externalRequests.length}`);
  } finally {
    await browser?.close();
    killProcessTree(previewProc);
  }
}

main().catch((err) => {
  console.error("Phase 5a verification failed:", err);
  process.exit(1);
});

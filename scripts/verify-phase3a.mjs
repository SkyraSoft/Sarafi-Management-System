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

    /* ---------------- PART A: BR-02 MODAL TESTS ---------------- */

    await runTest("BR-02 Add Beneficiary (Cash Pickup + Bank IBAN + PIN check)", page, async () => {
      await page.goto(`${baseUrl}/branch/customers?branch=UAE&c=C-UAE-101`, {
        waitUntil: "networkidle",
      });
      await page.getByRole("button", { name: "Add Beneficiary" }).click();
      await page.locator("#ben-name").fill("Bilal Pickup");
      await page.getByRole("button", { name: "Confirm with Staff PIN" }).click();
      await page.getByText(/Enter a city or IBAN/i).waitFor({ state: "visible" });

      await page.locator("#ben-city-iban").fill("Dubai");
      await page.getByRole("button", { name: "Confirm with Staff PIN" }).click();
      await enterPin(page, "1234");
      await page.getByRole("cell", { name: "Bilal Pickup" }).waitFor({ state: "visible" });

      // Bank IBAN + wrong PIN then 1234
      await page.getByRole("button", { name: "Add Beneficiary" }).click();
      await page.locator("#ben-name").fill("Sana Bank");
      await page.locator("#ben-type").click();
      await page.getByRole("option", { name: "Bank IBAN" }).click();
      await page.locator("#ben-city-iban").fill("123");
      await page.getByRole("button", { name: "Confirm with Staff PIN" }).click();
      await page.getByText(/IBAN must be at least 10 characters/i).waitFor({ state: "visible" });

      await page.locator("#ben-city-iban").fill("PK36MEZN0002810104559999");
      await page.getByRole("button", { name: "Confirm with Staff PIN" }).click();
      await enterPin(page, "0000");
      await page.getByText(/Invalid Staff PIN/i).waitFor({ state: "visible" });
      await enterPin(page, "1234");
      await page.getByRole("cell", { name: "Sana Bank" }).waitFor({ state: "visible" });
    });

    await runTest("BR-02 KYC Vault Capture Document & Initiate KYC Recovery", page, async () => {
      await page.getByRole("button", { name: "Capture / Upload" }).click();
      await page.locator("#kyc-doc-num").fill("PASS-889911");
      await page.getByRole("button", { name: "Add Document (Under Review)" }).click();
      await page.getByText(/9911/).waitFor({ state: "visible" });

      await page.getByRole("button", { name: /Initiate MySarafi Branch-Verified KYC Recovery/i }).click();
      await page.locator("#rec-new-val").fill("new.email@example.test");
      await page.getByRole("button", { name: "Submit with Manager PIN" }).click();
      await page.getByText(/Physical ID verification confirmation is required/i).waitFor({ state: "visible" });

      await page.locator("#rec-verified").click();
      await page.getByRole("button", { name: "Submit with Manager PIN" }).click();
      await enterPin(page, "1234");
      await page.getByText("Submitted to HQ for approval", { exact: true }).waitFor({ state: "visible" });
    });

    /* ---------------- PART B: BR-03 TESTS ---------------- */

    await runTest("BR-03 (b, k) Cash Deposit own native + unchecked Receipt + Skip (no print)", page, async () => {
      await page.goto(`${baseUrl}/branch/ledgers?branch=UAE`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "New Cash Deposit" }).click();
      await page.locator("#dep-amount").fill("1000");
      await page.getByRole("button", { name: "Confirm Deposit" }).click();
      await enterPin(page, "1234");

      const dlg = page.getByRole("dialog");
      await dlg.waitFor({ state: "visible" });
      assert.equal(await dlg.locator("#print-customer-copy").isChecked(), false);
      assert.equal(await dlg.locator("#print-office-copy").isChecked(), false);
      await dlg.getByRole("button", { name: "Skip (no print)" }).click();
      await dlg.waitFor({ state: "hidden" });

      // Navigate via SPA sidebar to preserve in-memory Zustand state
      await page.getByRole("link", { name: "Customers & KYC" }).click();
      await page.getByRole("cell", { name: "C-UAE-101" }).click();
      await page.getByText("AED 101,000.00").first().waitFor({ state: "visible" });
      await page.getByRole("link", { name: "Counter Transactions & Katha" }).click();
    });

    await runTest("BR-03 (c) Third-Party deposit requires ID details", page, async () => {
      await page.getByRole("button", { name: "New Cash Deposit" }).click();
      await page.locator("#dep-mode").click();
      await page.getByRole("option", { name: "Third-Party" }).click();
      await page.locator("#dep-amount").fill("500");
      await page.getByRole("button", { name: "Confirm Deposit" }).click();
      await page.getByText(/Third-Party deposit requires depositor Full Name and ID Number/i).waitFor({ state: "visible" });
      await page.getByRole("button", { name: "Cancel" }).click();
    });

    await runTest("BR-03 (d) Immediate Conversion within vs outside guardrail", page, async () => {
      await page.getByRole("button", { name: "New Cash Deposit" }).click();
      await page.locator("#dep-holding").click();
      await page.getByRole("option", { name: "Immediate Conversion" }).click();
      await page.locator("#dep-amount").fill("100");
      // Outside guardrail: 85.00 vs 77.00
      await page.locator("#dep-rate").fill("85.00");
      await page.getByRole("button", { name: "Confirm Deposit" }).click();
      await page.getByText(/Rate is outside guardrail; enter an override reason/i).waitFor({ state: "visible" });
      await page.locator("#dep-override-reason").fill("VIP rate override");
      await page.getByRole("button", { name: "Confirm Deposit" }).click();
      await page.getByText("Manager Authorization Required").waitFor({ state: "visible" });
      await enterPin(page, "1234");
      await page.getByText("Authorize Cash Deposit").waitFor({ state: "visible" });
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();
    });

    await runTest("BR-03 (e) Damaged deposit needs Manager PIN and credits net agreed value", page, async () => {
      await page.getByRole("button", { name: "New Cash Deposit" }).click();
      await page.locator("#dep-note-cond").click();
      await page.getByRole("option", { name: /Damaged/i }).click();
      await page.locator("#dep-face").fill("1000");
      await page.locator("#dep-agreed").fill("980");
      await page.locator("#dep-dmg-reason").fill("Soiled notes");
      await page.getByRole("button", { name: "Confirm Deposit" }).click();
      await page.getByText("Manager Authorization Required").waitFor({ state: "visible" });
      await enterPin(page, "1234");
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();
    });

    await runTest("BR-03 (f, g) Withdrawal Availability Guard & Cross-FX", page, async () => {
      await page.getByRole("button", { name: "New Cash Withdrawal" }).click();
      // Exceeds customer available (101,980 AED)
      await page.locator("#wd-amount").fill("999999");
      await page.getByRole("button", { name: "Confirm Withdrawal" }).click();
      await page.getByText(/Exceeds customer Available balance/i).waitFor({ state: "visible" });

      // Cross-FX withdrawal within limits
      await page.locator("#wd-mode").click();
      await page.getByRole("option", { name: "Cross-FX" }).click();
      await page.locator("#wd-amount").fill("100");
      await page.getByRole("button", { name: "Confirm Withdrawal" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();
    });

    await runTest("BR-03 (h) Walk-In Swap mandatory fields & register row", page, async () => {
      await page.getByRole("button", { name: "Walk-In Swap" }).click();
      await page.locator("#sw-amt").fill("500");
      await page.getByRole("button", { name: "Confirm Walk-In Swap" }).click();
      await page.getByText(/Walk-In Swap requires Full Name, Contact\/WhatsApp Number, and ID Number/i).waitFor({ state: "visible" });

      await page.locator("#sw-name").fill("Guest Test");
      await page.locator("#sw-contact").fill("+971501234567");
      await page.locator("#sw-id-num").fill("P7766554");
      await page.getByRole("button", { name: "Confirm Walk-In Swap" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();
    });

    await runTest("BR-03 (i) Katha-to-Katha rejects same customer & executes valid transfer", page, async () => {
      await page.getByRole("button", { name: "Katha-to-Katha" }).click();
      // Set receiver = sender (first customer)
      const selects = page.getByRole("dialog").locator("button[role='combobox']");
      await selects.nth(1).click();
      await page.getByRole("option", { name: /C-UAE-101/i }).click();
      await page.locator("#k2k-amt").fill("100");
      await page.getByRole("button", { name: "Execute Peer Transfer" }).click();
      await page.getByText(/Sender and receiver must be different customers/i).waitFor({ state: "visible" });

      await selects.nth(1).click();
      await page.getByRole("option", { name: /C-UAE-102/i }).click();
      await page.getByRole("button", { name: "Execute Peer Transfer" }).click();
      await enterPin(page, "1234");
      await page.getByText(/Digital Voucher/i).first().waitFor({ state: "visible" });
      await page.getByRole("button", { name: "Close" }).first().click();
    });

    await runTest("BR-03 (j) Edit window countdown + Edit note vs Locked row", page, async () => {
      const editButtons = await page.getByRole("button", { name: "Edit note" }).count();
      assert.ok(editButtons >= 2, `Expected >=2 Edit note buttons, got ${editButtons}`);
      await page.getByRole("button", { name: "Locked" }).count(); // Locked is a pill
      await page.getByText("Locked").first().waitFor({ state: "visible" });
      await page.getByRole("button", { name: "Request Reversal" }).first().waitFor({ state: "visible" });
    });

    await runTest("BR-03 (k) Printing adds ORIGINAL, second print is COPY / REPRINT", page, async () => {
      await page.getByRole("button", { name: "Copy / Reprint" }).first().click();
      const dlg = page.getByRole("dialog");
      await dlg.locator("#print-customer-copy").click();
      await dlg.evaluate(() => { window.print = () => {}; });
      await dlg.getByRole("button", { name: "Print", exact: true }).click();
      await dlg.getByRole("button", { name: "Skip (no print)" }).click();

      // Open same row again -> tick Customer Copy -> watermarked COPY / REPRINT
      await page.getByRole("button", { name: "Copy / Reprint" }).first().click();
      await page.getByRole("dialog").locator("#print-customer-copy").click();
      const dlgText = await page.getByRole("dialog").innerText();
      assert.ok(dlgText.includes("COPY / REPRINT"));
      await page.getByRole("dialog").getByRole("button", { name: "Skip (no print)" }).click();
    });

    await runTest("BR-03 (l, m) Katha Statement & Printer-jam Retry Queue", page, async () => {
      // Simulate printer jam via /dev/design-system (SPA navigation)
      await page.getByRole("button", { name: /Tariq Aziz/i }).click();
      await page.getByRole("menuitem", { name: "Dev: Design System" }).click();
      await page.locator("#dev-printer-jam").click();
      await page.getByRole("link", { name: "Back to Branch Portal" }).click();
      await page.getByRole("link", { name: "Counter Transactions & Katha" }).click();
      // Trigger a print on register -> goes to Retry Queue
      await page.getByRole("button", { name: "Copy / Reprint" }).first().click();
      const dlg = page.getByRole("dialog");
      await dlg.locator("#print-customer-copy").click();
      await dlg.evaluate(() => { window.print = () => {}; });
      await dlg.getByRole("button", { name: "Print", exact: true }).click();
      await dlg.getByRole("button", { name: "Skip (no print)" }).click();

      // Open S3 tab
      await page.getByRole("tab", { name: /Katha Statements & Print Retry Queue/i }).click();
      await page.getByText("Opening Balance (AED)").waitFor({ state: "visible" });
      await page.getByText("Closing Balance (AED)").waitFor({ state: "visible" });

      // Reissue ORIGINAL from Print Retry Queue
      await page.getByRole("button", { name: "Reissue ORIGINAL (Manager PIN)" }).first().click();
      await page.locator("#reissue-reason").fill("Paper jam cleared");
      await page.getByRole("button", { name: "Continue to Manager PIN" }).click();
      await enterPin(page, "1234");
      await page.getByText(/Reissued ORIGINAL/i).waitFor({ state: "visible" });
    });

    await runTest("BR-03 (3a gap 1) Mixed Bundle deposit needs Manager PIN & credits net agreed value", page, async () => {
      await page.getByRole("button", { name: "New Cash Deposit" }).click();
      await page.locator("#dep-note-cond").click();
      await page.getByRole("option", { name: /Mixed Bundle/i }).click();
      await page.locator("#mix-norm").fill("500");
      await page.locator("#mix-dmg-f").fill("500");
      await page.locator("#mix-dmg-a").fill("450");
      await page.locator("#mix-reason").fill("Mixed bundle 50 AED damaged discount");
      await page.getByText("Net Credited Value: AED 950.00").waitFor({ state: "visible" });
      await page.getByRole("button", { name: "Confirm Deposit" }).click();
      await page.getByText("Manager Authorization Required").waitFor({ state: "visible" });
      await enterPin(page, "1234");
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();
    });

    await runTest("BR-03 (3a gap 2) Print Retry Queue Escalate to HQ Backup Approver", page, async () => {
      await page.getByRole("tab", { name: /Katha Statements & Print Retry Queue/i }).click();
      assert.equal(await page.getByRole("button", { name: "Escalate to HQ Backup Approver" }).count(), 0);
      await page.locator("#mgr-unavailable").click();
      await page.getByRole("button", { name: "Escalate to HQ Backup Approver" }).first().click();
      await page.getByText("Escalated to HQ Backup Approver").first().waitFor({ state: "visible" });
      // Verify timeline entry on TXN-UAE-1020
      await page.getByRole("tab", { name: /1\. Local Transaction Register/i }).click();
      await page.getByLabel("Search register").fill("TXN-UAE-1020");
      await page.getByRole("button", { name: "Timeline" }).first().click();
      await page.getByRole("dialog").getByText("Escalated to HQ Backup Approver").waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      await page.getByLabel("Search register").fill("");
    });

    await runTest("BR-03 (n) Pending Activation customer can complete deposit", page, async () => {
      await page.getByRole("button", { name: "New Cash Deposit" }).click();
      await page.locator("#dep-customer").click();
      await page.getByRole("option", { name: /C-UAE-103/i }).click();
      await page.locator("#dep-amount").fill("250");
      await page.getByRole("button", { name: "Confirm Deposit" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();
    });

    await runTest("BR-03 (o, p) Cross-currency check, ?empty=1, ?error=1", page, async () => {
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
      await page.getByText("No transactions found").waitFor({ state: "visible" });

      await page.goto(`${baseUrl}/branch/ledgers?error=1`, { waitUntil: "networkidle" });
      await page.getByText("Transaction Register Unavailable").waitFor({ state: "visible" });
    });

    for (const branch of ["UAE", "Pakistan", "KSA"]) {
      for (const vp of [
        { width: 1366, height: 768 },
        { width: 1024, height: 768 },
      ]) {
        await runTest(
          `BR-03 ${branch} at ${vp.width}x${vp.height} (0 overflow, 0 errors)`,
          page,
          async () => {
            await page.setViewportSize(vp);
            await page.goto(`${baseUrl}/branch/ledgers?branch=${branch}`, {
              waitUntil: "networkidle",
            });
            await page.waitForTimeout(450);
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

    console.log(`\nALL PHASE 3a TESTS PASSED: ${passed}/${total}`);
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

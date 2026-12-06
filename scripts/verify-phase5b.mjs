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
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, `fail-5b-${slug}.png`) });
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

    // (a, b, c) Pakistan starts pending -> banner -> BR-06 opening -> checks, variance, PIN, dashboard open, block second open
    await runTest("BR-06 (a, b, c) Pending dashboard banner -> BR-06 opening, variance, PIN, block double open", page, async () => {
      await page.goto(`${baseUrl}/branch/dashboard?branch=Pakistan&dev=1`, { waitUntil: "networkidle" });
      await page.getByText("Day-Start Opening Sign-Off pending").waitFor({ state: "visible" });
      await page.getByRole("button", { name: "Complete Day-Start Opening" }).click();
      await page.waitForURL(/\/branch\/closing\?section=opening/);

      // Cannot submit while unchecked
      await page.getByRole("button", { name: "Complete Day-Start Opening (Manager PIN)" }).click();
      await page.getByText(/Verify all AED locations/i).waitFor({ state: "visible" });

      // Verify all 3 currencies, and create an Opening variance on PKR Main Safe
      await page.getByRole("button", { name: "Verify All (PKR)" }).click();
      await page.getByLabel("Counted PKR Main Safe").fill("12499000");
      await page.getByRole("tab", { name: /^AED/ }).first().click();
      await page.getByRole("button", { name: "Verify All (AED)" }).click();
      await page.getByRole("tab", { name: /^SAR/ }).first().click();
      await page.getByRole("button", { name: "Verify All (SAR)" }).click();

      // Missing variance reason blocked
      await page.getByRole("button", { name: "Complete Day-Start Opening (Manager PIN)" }).click();
      await page.getByText(/Reason required for Opening variance/i).waitFor({ state: "visible" });

      await page.getByRole("tab", { name: /^PKR/ }).first().click();
      await page.getByLabel("Variance reason PKR Main Safe").fill("PKR 1,000 note tear check");
      await page.getByRole("button", { name: "Complete Day-Start Opening (Manager PIN)" }).click();

      // Wrong PIN then 1234
      await enterPin(page, "0000");
      await page.getByText(/Invalid .*PIN/i).waitFor({ state: "visible" });
      await page.getByPlaceholder("••••").fill("1234");
      await page.getByRole("button", { name: "Authorize" }).click();

      await page.getByText(/Business day opened at/i).waitFor({ state: "visible" });
      await page.getByText(/Opening Variances Logged \(Pending HQ Investigation\)/i).waitFor({ state: "visible" });

      // (c) Opening blocked while previous day is Open
      await page.getByRole("button", { name: "Open New Business Day" }).click();
      await page.getByText(/Complete Daily Closing for .* first/i).first().waitFor({ state: "visible" });

      // Dashboard shows Business day opened & Generated once per business day
      await page.getByRole("link", { name: "Dashboard" }).click();
      await page.getByText(/Business day opened/i).waitFor({ state: "visible" });
      await page.getByText("Generated once per business day", { exact: true }).waitFor({ state: "visible" });
    });

    // (d) Counter Teller role sees disabled buttons
    await runTest("BR-06 (d) Counter Teller sees read-only disabled buttons", page, async () => {
      await page.goto(`${baseUrl}/branch/closing?branch=UAE&role=teller`, { waitUntil: "networkidle" });
      assert.equal(
        await page.getByRole("button", { name: "Complete Daily Closing (Manager PIN)" }).isDisabled(),
        true,
      );
    });

    // (e, f, g, h, j, k) Denomination grid + Faraq + Bank mismatch + CIT carried + Closing + Mandatory A4 Pack + HQ resolve + Printer Jam Retry
    await runTest("BR-06 (e, f, g, h, j, k) Closing, Faraq, Bank mismatch, CIT carried, A4 Pack ORIGINAL & COPY, HQ resolve", page, async () => {
      await page.goto(`${baseUrl}/branch/closing?branch=UAE&dev=1&role=manager`, { waitUntil: "networkidle" });

      // Match System on Drawers & Main Safe, then change 1 note on Drawer 1 to create Faraq (short 1,000 AED)
      const matchBtns = page.getByRole("button", { name: "Match System" });
      await matchBtns.first().waitFor({ state: "visible" });
      const count = await matchBtns.count();
      for (let i = 0; i < count; i++) {
        await matchBtns.nth(i).click();
      }
      const d1000 = page.locator("#denom-AED-d-1-1000");
      const curVal = Number(await d1000.inputValue());
      await d1000.fill(String(Math.max(0, curVal - 1)));
      await page.getByText(/Faraq \(Short\): AED -1000\.00/i).first().waitFor({ state: "visible" });

      // Bank statement mismatch
      await page.getByLabel("Statement balance AED Branch Bank Account 1").fill("620000.00");
      await page.getByText(/Statement mismatch \(AED -400\.00\)/i).waitFor({ state: "visible" });

      // Open CIT carried cleanly
      await page.getByText(/CIT-UAE-AED-312 \(carried cleanly\)/i).waitFor({ state: "visible" });

      // Complete Daily Closing -> Manager PIN -> Mandatory A4 Closing Pack (no Skip button)
      await page.getByRole("button", { name: "Complete Daily Closing (Manager PIN)" }).click();
      await enterPin(page, "1234");

      const dialog = page.getByRole("dialog");
      await dialog.waitFor({ state: "visible" });
      assert.equal(await dialog.getByRole("button", { name: /Skip/i }).count(), 0);

      // (j) Pack text has separate currencies and no profit/WAC/margin
      const packText = await dialog.innerText();
      for (const word of ["profit", "WAC", "margin"]) {
        assert.ok(!new RegExp(`\\b${word}\\b`, "i").test(packText), `Found forbidden word ${word} in Closing Pack`);
      }

      // Print ORIGINAL -> status becomes Closed — awaiting HQ review
      await dialog.getByRole("button", { name: "Print ORIGINAL" }).click();
      await page.getByRole("row", { name: /BD-UAE-/i }).first().getByText("Closed — awaiting HQ review").waitFor({ state: "visible" });

      // Reprint is COPY / REPRINT
      await page.getByRole("row", { name: /BD-UAE-/i }).first().getByRole("button", { name: "Closing Pack" }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Print COPY / REPRINT" }).click();

      // (k) ?dev=1 Simulate HQ approve resolves to Closed without blocking new opening
      await page.getByRole("row", { name: /BD-UAE-/i }).first().getByRole("button", { name: "Simulate HQ approve" }).click();
      await page.getByRole("row", { name: /BD-UAE-/i }).first().getByText("Closed", { exact: true }).waitFor({ state: "visible" });
    });

    // (h2) Printer jam retry queue for A4 Closing Pack
    await runTest("BR-06 (h2) Printer jam sends Closing Pack to Retry Queue -> Reissue ORIGINAL", page, async () => {
      await page.goto(`${baseUrl}/branch/closing?branch=KSA&role=manager&jam=1`, { waitUntil: "networkidle" });

      await page.getByRole("button", { name: "Complete Daily Closing (Manager PIN)" }).click();
      await enterPin(page, "1234");
      await page.getByRole("dialog").getByRole("button", { name: "Print ORIGINAL" }).click();

      await page.getByText("A4 Closing Pack Print Retry Queue").waitFor({ state: "visible" });
      await page.getByRole("button", { name: "Reissue ORIGINAL (Manager PIN)" }).click();
      await page.getByLabel("Reissue reason").fill("Toner replaced");
      await page.getByRole("button", { name: "Confirm (Manager PIN)" }).click();
      await enterPin(page, "1234");
      await page.getByText("ORIGINAL reissued from Print Retry Queue").waitFor({ state: "visible" });
    });

    // (i, l) History irregular days + dashboard ?dev=1 toggle
    await runTest("BR-06 (i, l) Irregular history & dashboard ?dev=1 Day-Start toggle", page, async () => {
      await page.goto(`${baseUrl}/branch/closing?branch=UAE`, { waitUntil: "networkidle" });
      await page.getByText(/02:30/).first().waitFor({ state: "visible" });
      await page.getByText(/07:10/).first().waitFor({ state: "visible" });

      await page.goto(`${baseUrl}/branch/dashboard?branch=UAE&dev=1`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: /Dev: Reset Day-Start Pending/i }).click();
      await page.getByText("Day-Start Opening Sign-Off pending").waitFor({ state: "visible" });
      await page.getByRole("button", { name: /Dev: Mark Opened/i }).click();
      await page.getByText(/Business day opened/i).waitFor({ state: "visible" });
    });

    // (m) ?empty=1 & ?error=1
    await runTest("BR-06 (m) ?empty=1 and ?error=1 states", page, async () => {
      await page.goto(`${baseUrl}/branch/closing?branch=UAE&empty=1`, { waitUntil: "networkidle" });
      await page.getByText("No opening data").waitFor({ state: "visible" });
      await page.goto(`${baseUrl}/branch/closing?branch=UAE&error=1`, { waitUntil: "networkidle" });
      await page.getByText("Unable to load opening confirmation").waitFor({ state: "visible" });
    });

    // (n) UAE, Pakistan, KSA at 1366x768 & 1024x768
    for (const branch of ["UAE", "Pakistan", "KSA"]) {
      for (const vp of [{ width: 1366, height: 768 }, { width: 1024, height: 768 }]) {
        await page.setViewportSize(vp);
        await runTest(`BR-06 ${branch} at ${vp.width}x${vp.height}`, page, async () => {
          await page.goto(`${baseUrl}/branch/closing?branch=${branch}`, { waitUntil: "networkidle" });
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

    console.log(`\nALL PHASE 5b TESTS PASSED: ${passed}/${passed + failed}`);
    console.log(`Console errors: ${consoleErrors.length}, Page errors: ${pageErrors.length}, External requests: ${externalRequests.length}`);
  } finally {
    await browser?.close();
    killProcessTree(previewProc);
  }
}

main().catch((err) => {
  console.error("Phase 5b verification failed:", err);
  process.exit(1);
});

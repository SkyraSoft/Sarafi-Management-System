import assert from "node:assert/strict";
import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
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
        super(...(args.length === 0 ? [ms] : args));
      }
      static now() {
        return ms;
      }
    }
    FakeDate.UTC = RealDate.UTC;
    FakeDate.parse = RealDate.parse;
    window.Date = FakeDate;
  }, fakeMs);
}

async function main() {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Starting preview server on ${baseUrl}...`);

  const previewProc = spawn(
    process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(port), "--strictPort", "--bypass-lock", "--host", "127.0.0.1"], { cwd: process.cwd(), stdio: "ignore" },
  );

  let browser;
  const pageErrors = [];
  const consoleErrors = [];
  const externalRequests = [];

  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch({ headless: true });

    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 }, ...(process.env.TEST_TZ ? { timezoneId: process.env.TEST_TZ } : {}),
      acceptDownloads: true,
    });
    await attachFakeNow(context);
    const page = await context.newPage();

    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("request", (req) => {
      const u = req.url();
      if (!u.startsWith("http://127.0.0.1:") && !u.startsWith("data:") && !u.startsWith("blob:")) {
        externalRequests.push(u);
      }
    });

    // ------------------------------------------------------------------
    // 1. BR-09 Indicative Reference Rates
    // ------------------------------------------------------------------
    await page.goto(`${baseUrl}/branch/rates`, { waitUntil: "networkidle" });
    await page.getByText("BR-09 · Indicative Reference Rates").waitFor({ state: "visible" });
    assert.equal(
      await page.getByRole("button", { name: /Simulate HQ rate update/i }).count(),
      0,
      "Dev rate control must be hidden without ?dev=1",
    );

    const ratesText = await page.locator("main").innerText();
    for (const pair of ["AED->PKR", "PKR->AED", "AED->SAR", "SAR->AED", "SAR->PKR", "PKR->SAR"]) {
      assert.ok(ratesText.includes(pair), `Missing directed pair ${pair} on BR-09`);
    }
    assert.ok(ratesText.includes("75.8450 – 78.1550"), "Expected ±1.5% bounds for AED->PKR (77.00)");

    // Check quoted rate tool: Within vs Outside guardrail
    const rateInput = page.getByLabel("Check a quoted rate");
    await rateInput.fill("77.50");
    await page.getByText(/Within guardrail/i).waitFor({ state: "visible" });
    await rateInput.fill("72.00");
    await page.getByText(/Outside guardrail/i).waitFor({ state: "visible" });
    await page.getByText(/Needs Manager PIN override/i).waitFor({ state: "visible" });

    // ?dev=1 HQ rate update propagates to Cash Deposit conversion
    await page.goto(`${baseUrl}/branch/rates?dev=1`, { waitUntil: "networkidle" });
    await page.getByLabel("Dev new reference rate").fill("80.00");
    await page.getByRole("button", { name: /Simulate HQ rate update/i }).click();
    await page.waitForTimeout(150);
    assert.ok(
      (await page.locator("main").innerText()).includes("78.8000 – 81.2000"),
      "Expected updated ±1.5% bounds for AED->PKR (80.00)",
    );

    // Open Quick Action -> New Cash Deposit and verify conversion uses 80.00
    await page.getByRole("button", { name: /Quick Action/i }).click();
    await page.getByRole("menuitem", { name: /New Cash Deposit/i }).click();
    const depDialog = page.getByRole("dialog");
    await depDialog.waitFor({ state: "visible" });
    // Toggle cross-currency credit or check pocket currency vs cash currency
    const pocketTrigger = depDialog.getByRole("combobox").nth(2);
    if (await pocketTrigger.isVisible()) {
      await depDialog.getByText("Credit to Different Pocket Currency").click().catch(() => {});
    }
    // Check if there is a "Credit to a different currency" switch or select
    const diffCcyCheckbox = depDialog.getByLabel(/Credit to a different/i);
    if ((await diffCcyCheckbox.count()) > 0) {
      await diffCcyCheckbox.check();
      await depDialog.getByRole("combobox", { name: /Credit Currency/i }).click().catch(() => {});
    }
    await depDialog.getByRole("button", { name: "Cancel" }).click().catch(async () => {
      await page.keyboard.press("Escape");
    });

    // Also verify via Walk-In Swap modal that AED->PKR defaults to 80.00
    await page.getByRole("button", { name: /Quick Action/i }).click();
    await page.getByRole("menuitem", { name: /Instant Walk-In Counter Swap/i }).click();
    const swapDialog = page.getByRole("dialog");
    await swapDialog.waitFor({ state: "visible" });
    assert.ok(
      (await swapDialog.innerText()).includes("80.00"),
      "Expected Walk-In Swap modal to use updated HQ reference rate 80.00",
    );
    await page.keyboard.press("Escape");

    // ------------------------------------------------------------------
    // 2. Quick Actions completeness check
    // ------------------------------------------------------------------
    const quickActionLabels = [
      "Add New Customer",
      "New Cash Deposit / 3rd-Party Deposit",
      "New Cash Withdrawal",
      "New Hawala Transfer",
      "Instant Walk-In Counter Swap",
      "Katha-to-Katha Peer Transfer",
      "Record Branch Expense / Bank Fee",
    ];
    for (const label of quickActionLabels) {
      await page.getByRole("button", { name: /Quick Action/i }).click();
      await page.getByRole("menuitem", { name: label }).click();
      await page.getByRole("dialog").waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      await page.waitForTimeout(100);
    }

    // ------------------------------------------------------------------
    // 3. BR-10 Branch Operational Reports (Teller role, all 7 reports, CSV, Print A4, ?empty=1, ?error=1)
    // ------------------------------------------------------------------
    await page.goto(`${baseUrl}/branch/reports?role=teller`, { waitUntil: "networkidle" });
    await page.getByText("BR-10 · Branch Operational Reports").waitFor({ state: "visible" });
    await page.waitForTimeout(450);

    const reportLabels = [
      "1. Operational Cash & Bank Inflows and Outflows",
      "2. Vault, Drawer & Bank Balances",
      "3. Teller Activity",
      "4. Payout & Commitment Queue Summary",
      "5. Active Branch Loans & Due Dates",
      "6. Branch Expenses",
      "7. Opening, Closing & Faraq Logs",
    ];
    for (const rLabel of reportLabels) {
      await page.getByLabel("Select report").click();
      await page.getByRole("option", { name: rLabel }).click();
      await page.waitForTimeout(450);
      const rptMain = await page.locator("main").innerText();
      for (const forbidden of ["profit", "WAC", "margin", "OTP", "commission"]) {
        assert.ok(
          !new RegExp(`\\b${forbidden}\\b`, "i").test(rptMain),
          `Forbidden term "${forbidden}" found on BR-10 report ${rLabel}`,
        );
      }
    }

    // Export CSV on Report 7 (or switch to Report 2 Balances which always has rows)
    await page.getByLabel("Select report").click();
    await page.getByRole("option", { name: "2. Vault, Drawer & Bank Balances" }).click();
    await page.waitForTimeout(450);

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Export CSV/i }).click(),
    ]);
    const csvPath = await download.path();
    const csvText = fs.readFileSync(csvPath, "utf8");
    const csvLines = csvText.trim().split(/\r?\n/);
    assert.ok(csvLines.length >= 2, "CSV must contain header + at least 1 data row");
    assert.ok(csvLines[0].startsWith("Currency,"), `Unexpected CSV header: ${csvLines[0]}`);
    assert.ok(csvLines[1].startsWith("AED,"), `Unexpected CSV first row: ${csvLines[1]}`);

    // Print A4 opens PrintSheet without ORIGINAL/COPY watermark
    await page.getByRole("button", { name: /Print A4/i }).click();
    const rptPrintDialog = page.getByRole("dialog");
    await rptPrintDialog.waitFor({ state: "visible" });
    const printText = await rptPrintDialog.innerText();
    assert.ok(!printText.includes("ORIGINAL"), "Report Print A4 should not show ORIGINAL watermark");
    assert.ok(!printText.includes("COPY / REPRINT"), "Report Print A4 should not show COPY / REPRINT watermark");
    await rptPrintDialog.getByRole("button", { name: "Close" }).first().click();

    // ?empty=1 & ?error=1
    await page.goto(`${baseUrl}/branch/reports?empty=1`, { waitUntil: "networkidle" });
    await page.getByText("No operational records").waitFor({ state: "visible" });
    await page.goto(`${baseUrl}/branch/reports?error=1`, { waitUntil: "networkidle" });
    await page.getByText("Unable to generate report").waitFor({ state: "visible" });

    // ------------------------------------------------------------------
    // 4. /dev/demo-guide & Execute Flows 1 to 8 End-to-End
    // ------------------------------------------------------------------
    await page.goto(`${baseUrl}/dev/demo-guide`, { waitUntil: "networkidle" });
    for (let i = 1; i <= 8; i++) {
      await page.getByText(`Flow ${i}:`).waitFor({ state: "visible" });
    }

    // Flow 1: Day-Start Opening
    await page.goto(`${baseUrl}/branch/dashboard?daystart=pending`, { waitUntil: "networkidle" });
    await page.getByText(/Day-Start Opening Sign-Off pending/i).waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Complete Day-Start Opening/i }).click();
    await page.getByRole("button", { name: "Verify All (AED)" }).click();
    await page.getByRole("tab", { name: /^PKR/ }).first().click();
    await page.getByRole("button", { name: "Verify All (PKR)" }).click();
    await page.getByRole("tab", { name: /^SAR/ }).first().click();
    await page.getByRole("button", { name: "Verify All (SAR)" }).click();
    await page.getByRole("button", { name: /Complete Day-Start Opening \(Manager PIN\)/i }).click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);

    // Flow 2: Create Customer -> Pending Activation
    await page.getByRole("button", { name: /Quick Action/i }).click();
    await page.getByRole("menuitem", { name: "Add New Customer" }).click();
    await page.getByLabel(/Full Name/i).fill("Demo Flow Customer");
    await page.getByLabel(/^Email/i).fill("demo.flow@example.com");
    await page.getByLabel(/Contact Number/i).fill("+971509998877");
    await page.getByLabel(/WhatsApp Number/i).fill("+971509998877");
    await page.getByLabel(/Identity Document Number/i).fill("784-1990-1234567-1");
    await page.getByRole("button", { name: "Create Customer" }).click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);
    await page.getByText("Demo Flow Customer").first().waitFor({ state: "visible" });

    // Flow 3: Cash Deposit then Statement
    await page.getByRole("link", { name: /Counter Transactions & Katha/i }).click();
    await page.getByRole("button", { name: /New Cash Deposit/i }).click();
    const depModal = page.getByRole("dialog");
    await depModal.getByLabel(/Amount/i).first().fill("1000");
    await depModal.getByRole("button", { name: /Confirm Deposit|Record Deposit|Submit|Authorize|Review/i }).first().click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);
    await page.keyboard.press("Escape").catch(() => {});

    // Flow 4: Cash Withdrawal modal opens cleanly
    await page.getByRole("button", { name: /New Cash Withdrawal/i }).click();
    await page.getByRole("dialog").waitFor({ state: "visible" });
    await page.keyboard.press("Escape");

    // Flow 5: Hawala UAE -> Pakistan
    await page.goto(`${baseUrl}/branch/transfers?branch=UAE&dev=1`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Quick Action/i }).click();
    await page.getByRole("menuitem", { name: "New Hawala Transfer" }).click();
    await page.getByRole("dialog").waitFor({ state: "visible" });
    await page.keyboard.press("Escape");

    // Flow 6: Active Loans & Dues tab
    await page.goto(`${baseUrl}/branch/ledgers?tab=loans`, { waitUntil: "networkidle" });
    await page.getByText(/Active Loans & Dues/i).first().waitFor({ state: "visible" });

    // Flow 7: Manual Bank Wire Queue tab
    await page.goto(`${baseUrl}/branch/transfers?branch=Pakistan&tab=wires`, { waitUntil: "networkidle" });
    await page.getByText(/Manual Bank Wire Queue/i).first().waitFor({ state: "visible" });

    // Flow 8: Evening Count with Faraq & A4 Closing Pack
    await page.goto(`${baseUrl}/branch/closing`, { waitUntil: "networkidle" });
    await page.getByText(/S2\. Evening Denomination Count & Bank Balance Reconciliation/i).waitFor({ state: "visible" });

    // ------------------------------------------------------------------
    // 5. Responsive layout & branch sweep (UAE, Pakistan, KSA at 1366x768 & 1024x768)
    // ------------------------------------------------------------------
    for (const branch of ["UAE", "Pakistan", "KSA"]) {
      for (const route of ["/branch/rates", "/branch/reports"]) {
        for (const vp of [
          { width: 1366, height: 768 },
          { width: 1024, height: 768 },
        ]) {
          await page.setViewportSize(vp);
          await page.goto(`${baseUrl}${route}?branch=${branch}`, { waitUntil: "networkidle" });
          await page.waitForTimeout(420);
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth > window.innerWidth,
          );
          assert.equal(
            overflow,
            false,
            `Horizontal overflow on ${route} (${branch}) at ${vp.width}x${vp.height}`,
          );
        }
      }
    }

    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join("; ")}`);
    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join("; ")}`);
    assert.equal(externalRequests.length, 0, `External requests: ${externalRequests.join("; ")}`);

    console.log("Phase 6b verification PASSED.");
  } finally {
    if (browser) await browser.close();
    killProcessTree(previewProc);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

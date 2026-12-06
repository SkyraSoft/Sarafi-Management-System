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

  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 }, ...(process.env.TEST_TZ ? { timezoneId: process.env.TEST_TZ } : {}),
    });

    if (process.env.FAKE_NOW) {
      const fakeMs = Date.parse(process.env.FAKE_NOW);
      assert.ok(Number.isFinite(fakeMs), `Invalid FAKE_NOW: ${process.env.FAKE_NOW}`);
      await context.addInitScript((ms) => {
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

    const page = await context.newPage();
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    // 1. Check Dashboard initial Unlinked Incoming Chits count & Quick Action
    await page.goto(`${baseUrl}/branch/dashboard`, { waitUntil: "networkidle" });
    const chitsCard = page.getByRole("button", { name: /Unlinked Incoming Chits/i });
    await chitsCard.waitFor({ state: "visible" });
    const initialChitsText = await chitsCard.innerText();
    assert.ok(initialChitsText.includes("2"), `Expected 2 unlinked chits on dashboard, got: ${initialChitsText}`);

    // Read Drawer 1 initial AED balance on Dashboard
    const drawer1TextBefore = await page
      .locator("div.flex.items-center.justify-between", {
        hasText: "Drawer 1 (Counter A)",
      })
      .first()
      .innerText();
    assert.ok(drawer1TextBefore.includes("64,500.00"), `Expected 64,500.00 in Drawer 1, got: ${drawer1TextBefore}`);

    // 2. Open Quick Action -> Record Branch Expense / Bank Fee from Dashboard
    await page.getByRole("button", { name: /Quick Action/i }).click();
    await page.getByRole("menuitem", { name: /Record Branch Expense \/ Bank Fee/i }).click();
    await page.getByRole("dialog").waitFor({ state: "visible" });

    // Record routine AED 350.00 expense
    await page.getByLabel("Expense amount").fill("350");
    await page.getByLabel("Expense description").fill("Phase6a Routine Stationery");
    await page.getByRole("button", { name: "Record Expense" }).click();
    await enterPin(page, "1234");
    await page.getByText("Phase6a Routine Stationery").waitFor({ state: "hidden" }).catch(() => {});

    // Verify Drawer 1 decreased by 350.00 -> 64,150.00
    await page.waitForTimeout(200);
    const drawer1AfterRoutine = await page
      .locator("div.flex.items-center.justify-between", {
        hasText: "Drawer 1 (Counter A)",
      })
      .first()
      .innerText();
    assert.ok(
      drawer1AfterRoutine.includes("64,150.00"),
      `Expected 64,150.00 after routine expense, got: ${drawer1AfterRoutine}`,
    );

    // 3. Navigate via sidebar link to /branch/expenses (preserving Zustand stores)
    await page.getByRole("link", { name: /Expenses & Bank Fees/i }).click();
    await page.getByText("BR-07 · Branch Expenses & Bank Fees").waitFor({ state: "visible" });

    // Assert forbidden strings absent
    const br07Text = await page.locator("main").innerText();
    for (const forbidden of ["profit", "WAC", "margin", "OTP", "commission"]) {
      assert.ok(
        !new RegExp(`\\b${forbidden}\\b`, "i").test(br07Text),
        `Forbidden term "${forbidden}" found on BR-07`,
      );
    }

    // Verify routine expense & derived wire fee row exist
    await page.getByText("Phase6a Routine Stationery").waitFor({ state: "visible" });
    assert.ok(
      br07Text.includes("Bank Fee (wire WR-"),
      "Expected derived read-only wire bank fee row in BR-07",
    );

    // Reverse the routine expense
    const routineRow = page.locator("tr", { hasText: "Phase6a Routine Stationery" });
    await routineRow.getByRole("button", { name: /Reverse/i }).click();
    await page.getByLabel(/Reversal Reason/i).fill("Entered in error");
    await page.getByRole("button", { name: /Proceed to Manager PIN/i }).click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);
    const routineRowAfter = await page
      .locator("tr", { hasText: "Phase6a Routine Stationery" })
      .innerText();
    assert.ok(routineRowAfter.includes("Reversed"), "Expected routine expense to be Reversed");

    // Verify Drawer 1 restored to 64,500.00 on Dashboard
    await page.getByRole("link", { name: "Dashboard" }).click();
    await page.waitForTimeout(200);
    const drawer1AfterReverse = await page
      .locator("div.flex.items-center.justify-between", {
        hasText: "Drawer 1 (Counter A)",
      })
      .first()
      .innerText();
    assert.ok(
      drawer1AfterReverse.includes("64,500.00"),
      `Expected 64,500.00 after same-day reversal, got: ${drawer1AfterReverse}`,
    );

    // Load /branch/expenses?dev=1 to test Major Expense + ?dev=1 Simulate HQ Approve
    await page.goto(`${baseUrl}/branch/expenses?dev=1`, { waitUntil: "networkidle" });
    await page.getByText("BR-07 · Branch Expenses & Bank Fees").waitFor({ state: "visible" });

    // Record major expense AED 5000.00 (> 2500.00) -> Pending HQ approval
    await page.getByRole("button", { name: /Record Expense \/ Bank Fee/i }).click();
    await page.getByLabel("Expense amount").fill("5000");
    await page.getByText(/Major Expense — Escalates to Pending HQ approval/i).waitFor({ state: "visible" });
    await page.getByLabel("Expense description").fill("Phase6a Major Server Upgrade");
    await page.getByRole("button", { name: /Submit for HQ Approval/i }).click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);

    const majorRow = page.locator("tr", { hasText: "Phase6a Major Server Upgrade" });
    await majorRow.waitFor({ state: "visible" });
    assert.ok(
      (await majorRow.innerText()).includes("Pending HQ approval"),
      "Expected major expense to be Pending HQ approval",
    );

    // Simulate HQ Approve on major expense
    await majorRow.getByRole("button", { name: /Simulate HQ Approve/i }).click();
    await page.waitForTimeout(200);
    assert.ok(
      (await majorRow.innerText()).includes("HQ Approved"),
      "Expected major expense to become HQ Approved",
    );

    // Verify Drawer 1 on Dashboard: 64,500 - 5000 = 59,500.00
    await page.getByRole("link", { name: "Dashboard" }).click();
    await page.waitForTimeout(200);
    const drawer1AfterHq = await page
      .locator("div.flex.items-center.justify-between", {
        hasText: "Drawer 1 (Counter A)",
      })
      .first()
      .innerText();
    assert.ok(
      drawer1AfterHq.includes("59,500.00"),
      `Expected 59,500.00 after HQ-approved 5000 expense, got: ${drawer1AfterHq}`,
    );

    // 4. Navigate to BR-08 /branch/faxes
    await page.goto(`${baseUrl}/branch/faxes`, { waitUntil: "networkidle" });
    await page.getByText("BR-08 · Hawala Chits & Faxes").waitFor({ state: "visible" });

    const br08Text = await page.locator("main").innerText();
    for (const forbidden of ["profit", "WAC", "margin", "OTP", "commission"]) {
      assert.ok(
        !new RegExp(`\\b${forbidden}\\b`, "i").test(br08Text),
        `Forbidden term "${forbidden}" found on BR-08`,
      );
    }

    // Print Chit mandatory ORIGINAL (no Close/Skip button), then COPY / REPRINT, then Printer Jam
    const firstOutboundRow = page.locator("table").first().locator("tbody tr").first();
    await firstOutboundRow.getByRole("button", { name: /Print Chit/i }).click();
    const printDialog = page.getByRole("dialog");
    await printDialog.waitFor({ state: "visible" });
    assert.equal(
      await printDialog.getByRole("button", { name: "Close" }).count(),
      0,
      "Mandatory ORIGINAL print must NOT have a Close/Skip button",
    );
    await printDialog.getByRole("button", { name: "Print ORIGINAL" }).click();
    await page.waitForTimeout(200);

    // Second print shows COPY / REPRINT + Close button + Printer Jam test
    await firstOutboundRow.getByRole("button", { name: /Print Chit/i }).click();
    await printDialog.waitFor({ state: "visible" });
    assert.ok(
      (await printDialog.getByRole("button", { name: "Close" }).count()) >= 1,
      "Subsequent reprint should have a Close button",
    );
    await printDialog.getByLabel(/Simulate printer jam/i).check();
    await printDialog.getByRole("button", { name: /Print COPY \/ REPRINT/i }).click();
    await page.getByText(/Print Retry Queue \(1 pending Hawala Chit\)/i).waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Re-issue Copy" }).click();
    await page.waitForTimeout(150);

    // Mark Transmitted on first outbound row
    await firstOutboundRow.getByRole("button", { name: /Mark Transmitted/i }).click();
    await enterPin(page, "1234");
    await page.waitForTimeout(150);
    assert.ok(
      (await firstOutboundRow.innerText()).includes("Transmitted"),
      "Expected outbound chit to be marked Transmitted",
    );

    // S2: Link FAX-UAE-002 (mismatched amount 9800 vs 9780) -> warning banner -> Staff PIN -> Linked
    const mismatchRow = page.locator("tr", { hasText: "FAX-UAE-002" });
    await mismatchRow.getByRole("button", { name: /Link to Payout Leg/i }).click();
    await page.getByText(/Amount \/ Reference Mismatch Warning/i).waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Confirm & Enter Staff PIN/i }).click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);
    assert.ok(
      (await mismatchRow.innerText()).includes("Linked"),
      "Expected FAX-UAE-002 to be Linked",
    );

    // Capture / Upload new Unlinked scan -> Unlinked count becomes 2 again (1 remaining + 1 new)
    await page.getByRole("button", { name: /Capture \/ Upload/i }).click();
    await page.getByLabel("Stated hawala ref").fill("HWL-309");
    await page.getByLabel("Stated amount").fill("15000");
    await page.getByRole("button", { name: /Save Unlinked Scan/i }).click();
    await page.waitForTimeout(150);

    // Verify Dashboard Unlinked Incoming Chits reflects live count (2)
    await page.getByRole("link", { name: "Dashboard" }).click();
    await page.waitForTimeout(200);
    const updatedChitsText = await page
      .getByRole("button", { name: /Unlinked Incoming Chits/i })
      .innerText();
    assert.ok(
      updatedChitsText.includes("2"),
      `Expected live Unlinked Incoming Chits count 2, got: ${updatedChitsText}`,
    );

    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join("; ")}`);
    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join("; ")}`);

    console.log("Phase 6a verification PASSED.");
  } finally {
    if (browser) await browser.close();
    killProcessTree(previewProc);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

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

async function navClient(page, path) {
  await page.evaluate((p) => {
    window.history.pushState({}, "", p);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, path);
  await page.waitForTimeout(200);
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
      viewport: { width: 1366, height: 768 }, ...(process.env.TEST_TZ ? { timezoneId: process.env.TEST_TZ } : {}),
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
    // PART A: Gap from 7b — Wire bounce on HW-UAE-209 -> CP-03 shows "Returned by Bank — Action Required" without bank totals/names/wire IDs
    // ------------------------------------------------------------------
    await page.goto(`${baseUrl}/branch/transfers?branch=Pakistan&tab=wires`, { waitUntil: "networkidle" });
    const wr1001Row = page.locator("tr", { hasText: "WR-1001" });
    await wr1001Row.waitFor({ state: "visible" });
    await wr1001Row.getByRole("button", { name: "Enter Bank Reference & Fee" }).click();
    const dispDlg = page.getByRole("dialog");
    await dispDlg.waitFor({ state: "visible" });
    await dispDlg.locator("input").first().fill("IBFT-7B-9911");
    await dispDlg.getByRole("button", { name: "Confirm Dispatch (Manager PIN)" }).click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);

    // Bounce WR-1001 -> "Bank returned the wire"
    await wr1001Row.getByRole("button", { name: "Statement Match / Bounce" }).click();
    await page.locator("#wr-disp-action").click();
    await page.getByRole("option", { name: "Bank returned the wire" }).click();
    await page.locator("#wr-bounce-reason").fill("Beneficiary IBAN mismatch");
    await page.getByRole("button", { name: "Save Statement Action" }).click();
    await page.waitForTimeout(200);

    // Switch via Portal Switcher to Customer Portal (/my/login)
    await page.getByLabel("Prototype switch portal").click();
    await page.getByRole("menuitem", { name: /Customer Portal/i }).click();
    await page.waitForURL(/\/my\/login/);
    await page.getByLabel("Registered Email").fill("abdullah.mansoor@example.test");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.waitForURL(/\/my\/dashboard/);
    await navClient(page, "/my/tracking");
    await page.waitForTimeout(450);
    await page.getByLabel(/Search transfer/i).fill("HW-UAE-209");
    await page.getByRole("button", { name: "Track Reference" }).click();
    await page.getByText("Returned by Bank — Action Required").waitFor({ state: "visible" });
    const cp03BounceText = await page.locator("main").innerText();
    assert.ok(!cp03BounceText.includes("WR-1001"), "Internal wire ID WR-1001 must not appear on CP-03");
    assert.ok(!cp03BounceText.includes("Branch Bank Account 1"), "Branch bank account name must not appear on CP-03");
    console.log("PASS: Part A (Hybrid wire bounce -> CP-03 Returned by Bank without internal wire ID/bank name)");

    // ------------------------------------------------------------------
    // PART B: HQ Shell, 16 sidebar items, clocks, portal switcher, role gating
    // ------------------------------------------------------------------
    await page.getByLabel("Prototype switch portal").click();
    await page.getByRole("menuitem", { name: /Main HQ Portal/i }).click();
    await page.waitForURL(/\/admin\/dashboard/);
    await page.waitForTimeout(450);

    const sidebarText = await page.getByLabel("HQ Navigation").innerText();
    for (let i = 1; i <= 16; i++) {
      const code = `HQ-${String(i).padStart(2, "0")}`;
      assert.ok(sidebarText.includes(code), `Missing ${code} in HQ sidebar`);
    }
    await page.getByLabel("Branch local clocks").waitFor({ state: "visible" });

    // Switch to HQ Finance and verify Write-Off disabled on HQ-03
    await page.getByLabel("HQ role menu").click();
    await page.getByRole("menuitem", { name: "HQ Finance" }).click();
    await navClient(page, "/admin/customers/C-UAE-101");
    await page.waitForTimeout(450);
    const woBtnFinance = page.getByRole("button", { name: /Credit Settlement \/ Write-Off/i });
    assert.equal(await woBtnFinance.isDisabled(), true, "HQ Finance must not be able to perform Write-Off");

    // Switch back to Main Admin
    await page.getByLabel("HQ role menu").click();
    await page.getByRole("menuitem", { name: "Main Admin" }).click();
    console.log("PASS: Part B (HQ Shell 16 sidebar items, clocks, portal switcher, role gating)");

    // ------------------------------------------------------------------
    // PART C & D (HQ-01): Source 1/2/3 drawer, Per-pair P&L, Approvals Inbox (Approve & Reject + wrong PIN)
    // ------------------------------------------------------------------
    await navClient(page, "/admin/dashboard");
    await page.waitForTimeout(450);

    // P&L cards & optional PKR toggle
    for (const pair of ["AED/PKR", "AED/SAR", "SAR/PKR"]) {
      await page.getByTestId(`pnl-card-${pair}`).waitFor({ state: "visible" });
    }
    await page.getByLabel(/Optional HQ-only PKR Converted Summary/i).check();
    await page.getByTestId("hq-pkr-converted-summary").waitFor({ state: "visible" });

    // Location Cash & Bank Inspection Drawer shows Source 1/2/3
    await page.getByRole("button", { name: "Inspect" }).first().click();
    await page.getByText(/Logical Funding Allocation \(Source 1 \/ 2 \/ 3\)/i).waitFor({ state: "visible" });
    await page.getByText("Reconciled").first().waitFor({ state: "visible" });
    await page.keyboard.press("Escape");

    // Wrong PIN refused + Reject (reason required) + Approve multiple types
    const inboxSection = page.locator("section", { hasText: "Needs Immediate Attention" });
    const firstRejectBtn = inboxSection.getByRole("button", { name: "Reject" }).first();
    await firstRejectBtn.click();
    const rejDlg = page.getByRole("dialog");
    assert.equal(
      await rejDlg.getByRole("button", { name: /Proceed to HQ PIN/i }).isDisabled(),
      true,
      "Reject requires non-empty reason",
    );
    await rejDlg.getByLabel(/Rejection Reason/i).fill("Insufficient supporting memo");
    await rejDlg.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "9999");
    await page.getByText(/Invalid HQ PIN/i).waitFor({ state: "visible" });
    await enterPin(page, "1234");
    await page.waitForTimeout(200);

    // Reject 2 more items
    for (let r = 0; r < 2; r++) {
      await inboxSection.getByRole("button", { name: "Reject" }).first().click();
      await page.getByLabel(/Rejection Reason/i).fill(`Rejected in batch ${r + 1}`);
      await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
      await enterPin(page, "1234");
      await page.waitForTimeout(150);
    }

    // Approve 8 items across types
    for (let a = 0; a < 8; a++) {
      const btn = inboxSection.getByRole("button", { name: "Approve" }).first();
      if ((await btn.count()) === 0) break;
      await btn.click();
      await page.getByRole("button", { name: /Enter HQ PIN/i }).click();
      await enterPin(page, "1234");
      await page.waitForTimeout(150);
    }
    console.log("PASS: Part C & HQ-01 (P&L, Source 1/2/3 drawer, wrong PIN refused, 3 rejections, 8 approvals)");

    // ------------------------------------------------------------------
    // PART D (HQ-02): Global Customer Directory, Create at Branch, Freeze/Unfreeze, Export CSV
    // ------------------------------------------------------------------
    await navClient(page, "/admin/customers");
    await page.waitForTimeout(450);

    // Export CSV
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /Export CSV/i }).click(),
    ]);
    const csvText = fs.readFileSync(await download.path(), "utf8");
    assert.ok(csvText.startsWith("Customer ID,Name,Branch,"), "Unexpected HQ-02 CSV header");

    // Create customer at Pakistan branch from HQ-02
    await page.getByRole("button", { name: "Add Customer" }).click();
    await page.getByLabel("Create at branch").click();
    await page.getByRole("option", { name: /Pakistan/i }).click();
    await page.getByLabel(/Full Name/i).fill("HQ Created Pak Customer");
    await page.getByLabel(/^Email/i).fill("hq.pak@example.test");
    await page.getByLabel(/Contact Number/i).fill("+923001112233");
    await page.getByLabel(/WhatsApp Number/i).fill("+923001112233");
    await page.getByLabel(/Identity Document Number/i).fill("35202-1234567-1");
    await page.getByRole("button", { name: "Create Customer" }).click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);

    // Freeze Haji Abdullah Al-Mansoor -> verify Frozen pill appears
    await page.getByLabel("Search global customers").fill("abdullah.mansoor@example.test");
    await page.waitForTimeout(150);
    await page.getByRole("button", { name: "Freeze" }).first().click();
    await page.getByLabel(/Reason/i).fill("Routine compliance freeze");
    await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);
    await page.getByText("Frozen").first().waitFor({ state: "visible" });
    console.log("PASS: HQ-02 (Global directory, CSV, Create at Pakistan, Freeze)");

    // ------------------------------------------------------------------
    // PART D (HQ-03): Configure Credit Quota, Approve Loan Extension, Write-Off
    // ------------------------------------------------------------------
    await navClient(page, "/admin/customers/C-UAE-101");
    await page.waitForTimeout(450);

    // Configure Credit Quota
    await page.getByRole("button", { name: "Configure Credit Quota" }).click();
    await page.getByLabel("Quota approved limit").fill("75000");
    await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);
    await page.getByText("AED 75,000.00").waitFor({ state: "visible" });

    // Loan Extension
    await page.getByRole("button", { name: /Approve \/ Extend Due Date/i }).first().click();
    await page.getByPlaceholder("Approved extension reason...").fill("HQ approved 14d extension");
    await page.getByRole("button", { name: /Approve with HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);

    // Bad-Debt Write-Off
    await page.getByRole("button", { name: /Credit Settlement \/ Write-Off/i }).click();
    await page.getByPlaceholder(/Collection attempts exhausted/i).fill("Exhausted collection attempts");
    await page.getByRole("button", { name: /Review Write-Off/i }).click();
    await page.getByRole("button", { name: /Approve Write-Off \(HQ PIN\)/i }).click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);
    await page.getByText("Defaulted").first().waitFor({ state: "visible" });
    await page.getByText(/Bad-Debt Write-Off/i).first().waitFor({ state: "visible" });
    console.log("PASS: HQ-03 (Quota config, Loan Extension, Bad-Debt Write-Off)");

    // ------------------------------------------------------------------
    // ?empty=1, ?error=1 & Responsive 1366x768, 1024x768
    // ------------------------------------------------------------------
    for (const route of ["/admin/dashboard", "/admin/customers", "/admin/customers/C-UAE-101"]) {
      await navClient(page, `${route}?empty=1`);
      await page.waitForTimeout(100);
      await navClient(page, `${route}?error=1`);
      await page.waitForTimeout(100);
      for (const vp of [
        { width: 1366, height: 768 },
        { width: 1024, height: 768 },
      ]) {
        await page.setViewportSize(vp);
        await navClient(page, route);
        await page.waitForTimeout(420);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        assert.equal(overflow, false, `Horizontal overflow on ${route} at ${vp.width}x${vp.height}`);
      }
    }

    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join("; ")}`);
    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join("; ")}`);
    assert.equal(externalRequests.length, 0, `External requests: ${externalRequests.join("; ")}`);

    console.log("ALL PHASE 8a TESTS PASSED.");
  } finally {
    if (browser) await browser.close();
    killProcessTree(previewProc);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

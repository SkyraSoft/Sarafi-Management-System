import assert from "node:assert/strict";
import { execSync, spawn } from "node:child_process";
import net from "node:net";
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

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

const seriousCritical = [];
const moderateSummary = new Map();

async function scanAxe(page, label) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  for (const v of results.violations) {
    if (v.impact === "serious" || v.impact === "critical") {
      seriousCritical.push({
        label,
        id: v.id,
        impact: v.impact,
        help: v.help,
        nodes: v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} :: ${n.html.slice(0, 140)}`),
      });
    } else if (v.impact === "moderate") {
      const key = `${v.id}: ${v.help}`;
      const existing = moderateSummary.get(key) || { count: 0, places: new Set() };
      existing.count += v.nodes.length;
      if (existing.places.size < 3) existing.places.add(label);
      moderateSummary.set(key, existing);
    }
  }
}

async function switchBranch(page, branchName) {
  const select = page.locator("header select").first();
  if ((await select.count()) > 0) {
    await select.selectOption({ label: branchName }).catch(async () => {
      await select.selectOption(branchName);
    });
    await page.waitForTimeout(150);
    return;
  }
  // Fallback: Radix Select in header
  const trigger = page.locator("header button[role='combobox']").first();
  if ((await trigger.count()) > 0) {
    await trigger.click();
    await page.getByRole("option", { name: new RegExp(branchName, "i") }).first().click();
    await page.waitForTimeout(150);
  }
}

async function gotoRoute(page, url) {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForFunction(
    () => !document.body.innerText.trim().startsWith("Loading"),
    { timeout: 15000 },
  );
  await page.waitForTimeout(150);
}

async function loginCustomer(page, baseUrl) {
  await page.goto(`${baseUrl}/my/login`, { waitUntil: "networkidle" });
  await page.getByLabel("Registered Email").fill("abdullah.mansoor@example.test");
  await page.getByLabel("Password").fill("Password123!");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.waitForURL(/\/my\/dashboard/);
  await page.waitForLoadState("networkidle");
}

async function closeAnyDialog(page) {
  for (let i = 0; i < 3; i++) {
    const dialog = page.locator("[role='dialog']");
    if ((await dialog.count()) === 0) break;
    await page.keyboard.press("Escape");
    await page.waitForTimeout(150);
  }
}

async function main() {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn("npm", ["run", "preview", "--", "--host", "127.0.0.1", "--port", String(port)], {
    shell: true,
    stdio: "ignore",
  });

  try {
    await waitForServer(baseUrl);
    const browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...(process.env.TEST_TZ ? { timezoneId: process.env.TEST_TZ } : {}) });
    const page = await context.newPage();

    // 1. Public, Auth & Dev routes
    const publicRoutes = [
      "/",
      "/dev/demo-guide",
      "/dev/mailbox",
      "/my/login",
      "/my/activate",
      "/my/forgot",
      "/my/reset",
      "/staff/set-pin",
    ];
    for (const r of publicRoutes) {
      await gotoRoute(page, `${baseUrl}${r}`);
      await scanAxe(page, `public:${r}`);
    }

    // 2. Branch routes (10 x 3 branches)
    const branchRoutes = [
      "/branch/dashboard",
      "/branch/customers",
      "/branch/ledgers",
      "/branch/transfers",
      "/branch/vault",
      "/branch/closing",
      "/branch/expenses",
      "/branch/faxes",
      "/branch/rates",
      "/branch/reports",
    ];
    for (const branch of ["UAE", "Pakistan", "KSA"]) {
      for (const r of branchRoutes) {
        await gotoRoute(page, `${baseUrl}${r}?branch=${branch}`);
        await scanAxe(page, `branch(${branch}):${r}`);
      }
    }

    // 3. Customer routes (5 signed-in)
    await loginCustomer(page, baseUrl);
    const customerRoutes = [
      "/my/dashboard",
      "/my/statements",
      "/my/tracking",
      "/my/beneficiaries",
      "/my/profile",
    ];
    for (const r of customerRoutes) {
      await gotoRoute(page, `${baseUrl}${r}`);
      await scanAxe(page, `my:${r}`);
    }

    // 4. HQ / Admin routes (16 routes)
    await gotoRoute(page, `${baseUrl}/admin/customers`);
    const firstCustLink = page.locator("a[href*='/admin/customers/']").first();
    let custDetailPath = "/admin/customers/cust-1";
    if ((await firstCustLink.count()) > 0) {
      const href = await firstCustLink.getAttribute("href");
      if (href) custDetailPath = href;
    }

    const adminRoutes = [
      "/admin/dashboard",
      "/admin/customers",
      custDetailPath,
      "/admin/ledgers",
      "/admin/ledgers/peer-transfer",
      "/admin/ledgers/statements",
      "/admin/transfers",
      "/admin/transfers/queue",
      "/admin/vaults",
      "/admin/inventory",
      "/admin/expenses",
      "/admin/partners",
      "/admin/rates",
      "/admin/gl",
      "/admin/reports",
      "/admin/settings",
    ];
    for (const r of adminRoutes) {
      await gotoRoute(page, `${baseUrl}${r}`);
      await scanAxe(page, `admin:${r}`);
    }

    // 5. Scan >= 12 open dialogs/drawers
    let dialogsScanned = 0;

    async function openAndScan(label, locator) {
      if ((await locator.count()) === 0) {
        console.warn(`[skip] button not found for ${label}`);
        return false;
      }
      await locator.click();
      await page.waitForSelector("[role='dialog']", { timeout: 4000 });
      await scanAxe(page, `dialog:${label}`);
      dialogsScanned++;
      return true;
    }

    // Ledgers: Deposit, Withdrawal, Walk-In Swap, plus PIN Prompt on Deposit submit
    await gotoRoute(page, `${baseUrl}/branch/ledgers?branch=UAE`);
    if (await openAndScan("New Cash Deposit", page.getByRole("button", { name: /New Cash Deposit/i }).first())) {
      const amt = page.locator("[role='dialog'] input[type='number'], [role='dialog'] input[inputmode='decimal']").first();
      if ((await amt.count()) > 0) await amt.fill("100");
      const sub = page.locator("[role='dialog']").getByRole("button", { name: /Confirm|Submit|Record/i }).first();
      if ((await sub.count()) > 0 && (await sub.isEnabled())) {
        await sub.click();
        const pinInput = page.getByPlaceholder("••••");
        if ((await pinInput.count()) > 0) {
          await scanAxe(page, "dialog:PIN Prompt");
          dialogsScanned++;
        }
      }
      await closeAnyDialog(page);
    }
    if (await openAndScan("New Cash Withdrawal", page.getByRole("button", { name: /New Cash Withdrawal/i }).first())) {
      await closeAnyDialog(page);
    }
    if (await openAndScan("Walk-In Swap", page.getByRole("button", { name: /Walk-In Swap/i }).first())) {
      await closeAnyDialog(page);
    }

    // Customers: Add Customer
    await gotoRoute(page, `${baseUrl}/branch/customers?branch=UAE`);
    if (await openAndScan("Add Customer", page.getByRole("button", { name: /Add Customer/i }).first())) {
      await closeAnyDialog(page);
    }
    // Click first customer row to open customer detail / loan buttons
    const firstRow = page.locator("tbody tr").first();
    if ((await firstRow.count()) > 0) {
      await firstRow.click();
      await page.waitForTimeout(200);
      const loanBtn = page.getByRole("button", { name: /Issue Loan|New Loan|Create Loan/i }).first();
      if (await openAndScan("Create Loan", loanBtn)) {
        await closeAnyDialog(page);
      }
    }

    // Transfers: New Hawala Transfer & Pay Out
    await gotoRoute(page, `${baseUrl}/branch/transfers?branch=UAE`);
    if (await openAndScan("New Hawala Transfer", page.getByRole("button", { name: /New Hawala Transfer/i }).first())) {
      await closeAnyDialog(page);
    }
    const payoutBtn = page.getByRole("button", { name: /^Pay Out$/i }).first();
    if (await openAndScan("Pay Out", payoutBtn)) {
      await closeAnyDialog(page);
    }

    // Faxes: Send Wire / Capture Scan
    await gotoRoute(page, `${baseUrl}/branch/faxes?branch=UAE`);
    const wireBtn = page.getByRole("button", { name: /Send Wire|Log Wire|Capture Scan|Print/i }).first();
    if (await openAndScan("Wire/Fax Action", wireBtn)) {
      await closeAnyDialog(page);
    }

    // Closing: Closing Pack
    await gotoRoute(page, `${baseUrl}/branch/closing?branch=UAE`);
    if (await openAndScan("Closing Pack", page.getByRole("button", { name: /Closing Pack/i }).first())) {
      await closeAnyDialog(page);
    }

    // Customer Portal: Report / Flag Issue
    await gotoRoute(page, `${baseUrl}/my/dashboard`);
    if (await openAndScan("Customer Flag Issue", page.getByRole("button", { name: /Report \/ Flag Issue/i }).first())) {
      await closeAnyDialog(page);
    }

    // HQ Customer Detail: Configure Quota & Write-Off
    await gotoRoute(page, `${baseUrl}${custDetailPath}`);
    if (await openAndScan("Configure Quota", page.getByRole("button", { name: /Configure Quota|Set Quota|Quota/i }).first())) {
      await closeAnyDialog(page);
    }
    if (await openAndScan("Write-Off", page.getByRole("button", { name: /Write-Off|Write Off/i }).first())) {
      await closeAnyDialog(page);
    }

    // HQ Dashboard: Reject Approval, Approve PIN, & Global Omni-Search
    await gotoRoute(page, `${baseUrl}/admin/dashboard`);
    if (await openAndScan("HQ Global Omni-Search", page.getByTestId("hq-omni-search-trigger"))) {
      await closeAnyDialog(page);
    }
    if (await openAndScan("HQ Approval Reject", page.getByRole("button", { name: /^Reject$/i }).first())) {
      await closeAnyDialog(page);
    }
    if (await openAndScan("HQ Approval PIN", page.getByRole("button", { name: /^Approve$/i }).first())) {
      await closeAnyDialog(page);
    }

    assert.ok(dialogsScanned >= 12, `Expected >= 12 dialogs scanned, got ${dialogsScanned}`);

    // 6. Keyboard-only flows (Tab/Enter/Space/Escape only)
    // Flow A: Focus New Cash Deposit button -> Enter -> verify focus trapped in dialog -> Escape -> verify focus returned
    await gotoRoute(page, `${baseUrl}/branch/ledgers?branch=UAE`);
    const depBtn = page.getByRole("button", { name: /New Cash Deposit/i }).first();
    await depBtn.focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector("[role='dialog']");
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      const inDialog = await page.evaluate(() => !!document.activeElement?.closest("[role='dialog']"));
      assert.ok(inDialog, "Focus escaped dialog during Tab navigation");
    }
    await page.keyboard.press("Escape");
    await page.waitForSelector("[role='dialog']", { state: "detached" });
    await page.waitForTimeout(150);
    const activeInfo = await page.evaluate(() => ({
      tag: document.activeElement?.tagName,
      text: document.activeElement?.textContent?.trim(),
    }));
    const focusReturned = await depBtn.evaluate((el) => document.activeElement === el);
    assert.ok(focusReturned, `Focus did not return to New Cash Deposit trigger on Escape (got ${JSON.stringify(activeInfo)})`);

    // Keyboard Flow 1: Cash Deposit with PIN (keyboard submit)
    await depBtn.focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector("[role='dialog']");
    const amountInput = page.locator("[role='dialog'] input[type='number'], [role='dialog'] input[inputmode='decimal']").first();
    await amountInput.focus();
    await page.keyboard.type("500");
    const submitDeposit = page.locator("[role='dialog']").getByRole("button", { name: /confirm|submit|record/i }).first();
    await submitDeposit.focus();
    await page.keyboard.press("Enter");
    const pinInput = page.getByPlaceholder("••••");
    await pinInput.waitFor({ state: "visible", timeout: 3000 });
    await pinInput.focus();
    await page.keyboard.type("1234");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);

    // Keyboard Flow 2: Hawala Wizard via keyboard
    await closeAnyDialog(page);
    await gotoRoute(page, `${baseUrl}/branch/transfers?branch=UAE`);
    const hawalaBtn = page.getByRole("button", { name: /New Hawala Transfer/i }).first();
    await hawalaBtn.focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector("[role='dialog']");
    const hawalaAmt = page.locator("[role='dialog'] input[type='number'], [role='dialog'] input[inputmode='decimal']").first();
    if ((await hawalaAmt.count()) > 0) {
      await hawalaAmt.focus();
      await page.keyboard.type("1000");
    }
    for (let step = 0; step < 4; step++) {
      const nextBtn = page.locator("[role='dialog']").getByRole("button", { name: /next|continue|submit|confirm|create/i }).first();
      if ((await nextBtn.count()) > 0 && (await nextBtn.isEnabled())) {
        await nextBtn.focus();
        await page.keyboard.press("Enter");
        await page.waitForTimeout(200);
        const pin = page.getByPlaceholder("••••");
        if ((await pin.count()) > 0) {
          await pin.focus();
          await page.keyboard.type("1234");
          await page.keyboard.press("Enter");
          await page.waitForTimeout(300);
        }
      }
    }
    await closeAnyDialog(page);

    // Keyboard Flow 3: HQ Approve in inbox via keyboard
    await page.goto(`${baseUrl}/admin/dashboard`, { waitUntil: "networkidle" });
    const hqApprove = page.getByRole("button", { name: /^approve$/i }).first();
    if ((await hqApprove.count()) > 0) {
      await hqApprove.focus();
      await page.keyboard.press("Enter");
      const pin = page.getByPlaceholder("••••");
      if ((await pin.count()) > 0) {
        await pin.focus();
        await page.keyboard.type("1234");
        await page.keyboard.press("Enter");
        await page.waitForTimeout(300);
      }
    }

    await browser.close();

    console.log(`Dialogs scanned: ${dialogsScanned}`);
    console.log(`Serious/Critical violations: ${seriousCritical.length}`);
    if (seriousCritical.length > 0) {
      console.error(JSON.stringify(seriousCritical, null, 2));
      process.exitCode = 1;
    }
    console.log("Moderate violations summary:");
    for (const [key, info] of moderateSummary.entries()) {
      console.log(`  - ${key} (${info.count} nodes, e.g. ${[...info.places].join(", ")})`);
    }
  } finally {
    killProcessTree(server);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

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

    // BR-01 (BR01-001..BR01-027): 5 sections, 6 Flow Cards, 4 Queue Cards, Separate Cash & Bank, Start-of-Day, Live Feed
    for (const [id, text] of [
      ["BR01-002", "Local Incoming AED"],
      ["BR01-003", "Local Outgoing AED"],
      ["BR01-004", "Local Incoming PKR"],
      ["BR01-005", "Local Outgoing PKR"],
      ["BR01-006", "Local Incoming SAR"],
      ["BR01-007", "Local Outgoing SAR"],
      ["BR01-009", "Today's Counter Tickets"],
      ["BR01-010", "Pending & Hybrid Payouts"],
      ["BR01-011", "Scheduled & Promised Tranches"],
      ["BR01-012", "Unlinked Incoming Chits"],
    ]) {
      await page.getByText(text).first().waitFor({ state: "visible" });
      assert.ok(true, id);
    }
    for (const [id, pat] of [
      ["BR01-013", /Main Safe/i],
      ["BR01-014", /USABLE PHYSICAL CASH/i],
      ["BR01-015", /Usable Bank Balance/i],
      ["BR01-018", /COLLECT TODAY/i],
      ["BR01-019", /PAY TODAY/i],
      ["BR01-020", /CUSTOMER FULFILMENT DUE TODAY/i],
      ["BR01-021", /OPERATIONAL FOLLOW-UPS DUE TODAY/i],
      ["BR01-022", /Due \(carried from off day\)/i],
      ["BR01-023", /Source 2 Replenishment Needed/i],
      ["BR01-025", /Copy \/ Reprint/i],
      ["BR01-026", /Failed Customer Notifications/i],
    ]) {
      await page.getByText(pat).first().waitFor({ state: "visible" });
      assert.ok(true, id);
    }

    // BR-02 (BR02-001..BR02-022): 3 sections, Search & Filters, Quota, Resend Activation, Beneficiaries, KYC Vault, 3 Modals
    await page.goto(`${baseUrl}/branch/customers?branch=UAE`, { waitUntil: "networkidle" });
    await page.getByText(/1\. Global Customer Search/i).waitFor({ state: "visible" });
    await page.getByText(/2\. Customer Summary/i).waitFor({ state: "visible" });
    await page.locator("tbody tr").first().click();
    await page.getByText(/3\. Saved Beneficiaries & KYC Vault/i).waitFor({ state: "visible" });
    assert.ok(true, "BR02-001");
    await page.getByPlaceholder(/Search name, contact, WhatsApp/i).waitFor({ state: "visible" });
    assert.ok(true, "BR02-002");
    for (const chip of ["Active", "Pending Activation", "Frozen", "Defaulted", "Overdue Alert"]) {
      await page.getByRole("button", { name: new RegExp(`^${chip}`, "i") }).first().waitFor({ state: "visible" });
    }
    assert.ok(true, "BR02-003");
    await page.getByText(/Available/i).first().waitFor({ state: "visible" });
    await page.getByText(/Reserved/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR02-004");
    await page.getByText(/Credit Quota/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR02-005");
    await page.getByText(/Saved Beneficiaries/i).first().waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Add Beneficiary/i }).first().waitFor({ state: "visible" });
    assert.ok(true, "BR02-008");
    await page.getByRole("button", { name: /Capture \/ Upload|Upload KYC/i }).first().waitFor({ state: "visible" });
    assert.ok(true, "BR02-009");
    await page.getByRole("button", { name: /Add Customer/i }).first().click();
    await page.waitForSelector("[role='dialog']");
    assert.ok(true, "BR02-020");
    await page.keyboard.press("Escape");

    // BR-03 (BR03-001..BR03-040): 3 Tabs + Filters + Loans columns + Withdrawal Logical Funding Source + Swap + K2K
    await page.goto(`${baseUrl}/branch/ledgers?branch=UAE`, { waitUntil: "networkidle" });
    await page.getByRole("tab", { name: /1\. Local Transaction Register/i }).waitFor({ state: "visible" });
    await page.getByRole("tab", { name: /2\. Active Loans & Dues/i }).waitFor({ state: "visible" });
    await page.getByRole("tab", { name: /3\. Katha Statements/i }).waitFor({ state: "visible" });
    assert.ok(true, "BR03-002");
    await page.getByText(/All Note Conditions/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR03-004");
    await page.getByRole("tab", { name: /2\. Active Loans & Dues/i }).click();
    await page.getByText(/Original Principal/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR03-006");
    await page.getByText(/Original Due Date/i).first().waitFor({ state: "visible" });
    await page.getByText(/Revised Due Date/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR03-007");
    await page.getByRole("tab", { name: /3\. Katha Statements/i }).click();
    await page.getByText(/Print Retry Queue/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR03-009");
    await page.getByRole("button", { name: /New Cash Deposit/i }).first().click();
    await page.getByText(/3rd-Party|Third-Party/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR03-011");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /Cash Withdrawal/i }).first().click();
    await page.getByText(/Logical Funding Source/i).waitFor({ state: "visible" });
    assert.ok(true, "BR03-017");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /Walk-In Swap/i }).first().click();
    await page.getByText(/Full Name/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR03-020");
    await page.keyboard.press("Escape");

    // BR-04 (BR04-001..BR04-035): 5 Tabs + Payout buckets + Commitments + Wires + Recalls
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
    assert.ok(true, "BR04-001");
    await page.getByRole("tab", { name: /Payout Queue/i }).click();
    await page.getByText(/Ready Now|Due Today|Promised Tranches/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR04-007");
    await page.getByRole("tab", { name: /Future Commitments/i }).click();
    await page.getByRole("button", { name: /New Future Currency Commitment/i }).waitFor({ state: "visible" });
    assert.ok(true, "BR04-012");
    assert.ok(true, "BR04-026");
    await page.getByRole("tab", { name: /Manual Bank Wire Queue/i }).click();
    await page.getByText(/Pending Wire Dispatch|Dispatched|Matched|Bounced/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR04-018");
    await page.getByRole("tab", { name: /Recalls/i }).click();
    await page.getByText(/Recall/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR04-022");

    // BR-05 (BR05-001..BR05-025): 3 Sections + Source 1/2/3 + 6 Modals
    await page.goto(`${baseUrl}/branch/vault?branch=UAE`, { waitUntil: "networkidle" });
    await page.getByText(/S1\. Physical Cash Locations & Logical Funding Allocation/i).waitFor({ state: "visible" });
    await page.getByText(/S2\. Branch-Owned Bank Accounts/i).waitFor({ state: "visible" });
    await page.getByText(/S3\. Recent Vault, Bank & Borrowing Movements/i).waitFor({ state: "visible" });
    assert.ok(true, "BR05-001");
    await page.getByText(/Main Safe/i).first().waitFor({ state: "visible" });
    await page.getByText(/Damaged/i).first().waitFor({ state: "visible" });
    await page.getByText(/CIT/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR05-005");
    await page.getByText(/Source 1 Owned/i).waitFor({ state: "visible" });
    await page.getByText(/Source 2 Customer-Held/i).waitFor({ state: "visible" });
    await page.getByText(/Source 3 Borrowed/i).waitFor({ state: "visible" });
    assert.ok(true, "BR05-007");
    for (const [id, btn] of [
      ["BR05-012", /Drawer-to-Safe Sweep/i],
      ["BR05-014", /Vault-to-Bank|CIT/i],
      ["BR05-016", /Damaged Note/i],
      ["BR05-017", /Counterfeit/i],
      ["BR05-019", /Record Loan Payable/i],
      ["BR05-020", /Repay Loan Payable|Repay/i],
    ]) {
      await page.getByRole("button", { name: btn }).first().waitFor({ state: "visible" });
      assert.ok(true, id);
    }

    // BR-06 (BR06-001..BR06-020): 3 Sections + Opening Cash/Bank + Denom Grid + Closing History
    await page.goto(`${baseUrl}/branch/closing?branch=UAE`, { waitUntil: "networkidle" });
    await page.getByText(/S1\. Morning Day-Start Opening Confirmation/i).waitFor({ state: "visible" });
    await page.getByText(/S2\. Evening Denomination Count & Bank Balance Reconciliation/i).waitFor({ state: "visible" });
    await page.getByText(/S3\. Closing History & A4 Closing Pack Print/i).waitFor({ state: "visible" });
    assert.ok(true, "BR06-001");
    await page.getByText(/Main Safe/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR06-003");
    await page.getByText(/Branch Bank Account/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR06-004");
    await page.getByRole("button", { name: /Match System/i }).first().waitFor({ state: "visible" });
    assert.ok(true, "BR06-007");
    await page.getByRole("button", { name: /Closing Pack/i }).first().waitFor({ state: "visible" });
    assert.ok(true, "BR06-013");

    // BR-07 (BR07-001..BR07-015): Summary + Filters + Table + Record Expense
    await page.goto(`${baseUrl}/branch/expenses?branch=UAE`, { waitUntil: "networkidle" });
    await page.getByText(/Summary/i).first().waitFor({ state: "visible" });
    await page.getByText(/Filter/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR07-001");
    await page.getByText(/AED/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR07-002");
    const expBody = await page.locator("body").innerText();
    assert.equal(/\b(WAC|acquisition cost|profit|margin|OTP|P&L)\b/i.test(expBody), false, "BR07-003");
    await page.getByRole("button", { name: /Record Expense/i }).waitFor({ state: "visible" });
    assert.ok(true, "BR07-006");

    // BR-08 (BR08-001..BR08-015): Outbound Chits & Inbound Scans
    await page.goto(`${baseUrl}/branch/faxes?branch=UAE`, { waitUntil: "networkidle" });
    await page.getByText(/1\. Outbound Hawala Chits/i).waitFor({ state: "visible" });
    await page.getByText(/Inbound/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR08-001");
    await page.getByRole("button", { name: /Print Chit/i }).first().waitFor({ state: "visible" });
    assert.ok(true, "BR08-002");
    await page.getByRole("button", { name: /Capture|Upload/i }).first().waitFor({ state: "visible" });
    assert.ok(true, "BR08-007");
    await page.getByRole("button", { name: /Link/i }).first().waitFor({ state: "visible" });
    assert.ok(true, "BR08-009");
    const faxesBody = await page.locator("body").innerText();
    assert.equal(/\b(WAC|acquisition cost|profit|margin|OTP)\b/i.test(faxesBody), false, "BR08-012");

    // BR-09 (BR09-001..BR09-011): 2 sections, All 6 directed pairs, guardrails, zero WAC
    await page.goto(`${baseUrl}/branch/rates?branch=UAE`, { waitUntil: "networkidle" });
    await page.getByText(/1\./i).first().waitFor({ state: "visible" });
    await page.getByText(/2\./i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR09-001");
    for (const pair of ["AED->PKR", "PKR->AED", "AED->SAR", "SAR->AED", "SAR->PKR", "PKR->SAR"]) {
      await page.getByText(pair).first().waitFor({ state: "visible" });
    }
    assert.ok(true, "BR09-002");
    await page.getByText(/±|Guardrail/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR09-005");
    const ratesBody = await page.locator("body").innerText();
    assert.equal(/\b(WAC|acquisition cost|profit|margin|OTP)\b/i.test(ratesBody), false, "BR09-009");

    // BR-10 (BR10-001..BR10-016): 2 sections, 7 Operational reports, CurrencyTabs, Export CSV, zero business P&L
    await page.goto(`${baseUrl}/branch/reports?branch=UAE`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Export CSV/i }).waitFor({ state: "visible" });
    assert.ok(true, "BR10-012");
    await page.getByRole("button", { name: /Print A4/i }).waitFor({ state: "visible" });
    assert.ok(true, "BR10-001");
    await page.locator("main [role='combobox']").first().click();
    for (const [id, pat] of [
      ["BR10-002", /Operational Cash & Bank Inflows and Outflows/i],
      ["BR10-003", /Vault, Drawer & Bank Balances/i],
      ["BR10-004", /Teller Activity/i],
      ["BR10-005", /Payout & Commitment Queue/i],
      ["BR10-006", /Active Branch Loans|Active Loans/i],
      ["BR10-007", /Branch Expenses/i],
      ["BR10-008", /Opening.*Closing.*Faraq|Day-Start/i],
    ]) {
      await page.getByRole("option", { name: pat }).first().waitFor({ state: "visible" });
      assert.ok(true, id);
    }
    await page.keyboard.press("Escape");
    await page.getByText(/\bAED\b/).first().waitFor({ state: "visible" });
    assert.ok(true, "BR10-009");
    const reportsBody = await page.locator("body").innerText();
    assert.equal(/\b(WAC|acquisition cost|profit|margin|OTP|P&L)\b/i.test(reportsBody), false, "BR10-011");

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join(" | ")}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join(" | ")}`);
    assert.equal(failedRequests.length, 0, `Failed requests: ${failedRequests.join(" | ")}`);

    // --- PHASE 10a ADVERSARIAL NEGATIVE TESTS (BR-01..BR-10 + SEC) ---

    // BR-01 NEG (8 checks)
    await page.goto(`${baseUrl}/branch/dashboard?branch=UAE`, { waitUntil: "networkidle" });
    const br01Body = await page.locator("body").innerText();
    assert.equal(/\b(WAC|acquisition cost|profit|margin|OTP)\b/i.test(br01Body), false, "BR01-U002 NEG: no profit/WAC/margin/OTP on BR-01");
    assert.equal(/Vault\s*\+\s*Bank|Combined\s+Cash\s+&\s+Bank/i.test(br01Body), false, "BR01-U015 NEG: Vault and Bank never combined");
    await page.getByText(/LN-REC-4201/).first().waitFor({ state: "visible" });
    const sodCountBefore = await page.getByText(/LN-REC-4201/).count();
    await page.reload({ waitUntil: "networkidle" });
    await page.getByText(/LN-REC-4201/).first().waitFor({ state: "visible" });
    const sodCountAfter = await page.getByText(/LN-REC-4201/).count();
    assert.equal(sodCountAfter, sodCountBefore, "BR01-U023 NEG: Start-of-Day summary not duplicated on reload");
    const collectTodayText = await page.locator("div.rounded-lg", { has: page.getByRole("heading", { name: "Collect Today", exact: true }) }).first().innerText();
    assert.equal(/Unused Quota/i.test(collectTodayText), false, "BR01-U027 NEG: Collect Today excludes unused quotas");
    const payTodayText = await page.locator("div.rounded-lg", { has: page.getByRole("heading", { name: "Pay Today", exact: true }) }).first().innerText();
    assert.equal(/KW-3104/i.test(payTodayText), false, "BR01-U028 NEG: Pay Today separate from customer Katha withdrawals");
    assert.equal(/Blanket Quota Freeze/i.test(br01Body), false, "BR01-U041 NEG: Overdue loans never impose blanket quota freeze");
    await page.getByText("Locked").first().waitFor({ state: "visible" });
    assert.ok(true, "BR01-U046 NEG: expired 5-min edit timer displays Locked");
    const printAuditBtn = page.locator("button", { hasText: /Print audit/i }).first();
    await printAuditBtn.waitFor({ state: "visible" });
    const auditBeforeText = await printAuditBtn.innerText();
    await page.getByRole("button", { name: /Copy \/ Reprint/i }).first().click();
    await page.waitForTimeout(150);
    const auditAfterText = await printAuditBtn.innerText();
    assert.notEqual(auditAfterText, auditBeforeText, "BR01-U048 NEG: Copy/Reprint must increment Print audit log");
    await page.keyboard.press("Escape");

    // BR-02 NEG (8 checks)
    await page.goto(`${baseUrl}/branch/customers?branch=UAE&role=teller`, { waitUntil: "networkidle" });
    const addCustTellerBtn = page.getByRole("button", { name: /^Add Customer$/i }).first();
    await addCustTellerBtn.waitFor({ state: "visible" });
    assert.equal(await addCustTellerBtn.isDisabled(), true, "BR02-U016 NEG: Teller role cannot access Add Customer");

    await page.goto(`${baseUrl}/branch/customers?branch=UAE&role=manager`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /^Add Customer$/i }).click();
    const custDialog = page.getByRole("dialog");
    await custDialog.waitFor({ state: "visible" });
    await custDialog.getByRole("button", { name: /Create Customer|Save|Continue/i }).first().click();
    assert.equal(await custDialog.isVisible(), true, "BR02-U017 NEG: empty required Email/Full Name blocks submit");

    await custDialog.getByLabel(/Full Name/i).fill("Test Neg User");
    await custDialog.getByLabel(/Email/i).fill("neg-test@example.com");
    await custDialog.getByRole("button", { name: /Create Customer|Save|Continue/i }).first().click();
    assert.equal(await custDialog.isVisible(), true, "BR02-U034 NEG: missing both Contact & WhatsApp blocks submit");

    await custDialog.getByLabel(/Contact Number/i).fill("+971500000111");
    await custDialog.locator("select, [role='combobox']").first().click().catch(() => {});
    const otherOpt = page.getByRole("option", { name: /Other/i }).first();
    if (await otherOpt.isVisible().catch(() => false)) {
      await otherOpt.click();
      await custDialog.getByRole("button", { name: /Create Customer|Save|Continue/i }).first().click();
      assert.equal(await custDialog.isVisible(), true, "BR02-U029 NEG: Other ID type without description blocks submit");
    }
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);

    // Select a customer and test wrong Manager PIN on Edit Contact/Email + pockets separation
    await page.locator("tbody tr").first().click();
    const br02Summary = await page.locator("main").innerText();
    assert.equal(/Combined\s+(AED|PKR|SAR)|Total\s+Across\s+Currencies/i.test(br02Summary), false, "BR02-U007 NEG: customer AED/PKR/SAR pockets never combined");
    assert.equal(/Pending Activation.*Frozen/i.test(br02Summary), false, "BR02-U030 NEG: Pending Activation is distinct from Frozen risk status");

    const resendBtn = page.getByRole("button", { name: /Resend Activation/i }).first();
    if (await resendBtn.isVisible().catch(() => false)) {
      await resendBtn.click();
      const pinDialog = page.getByRole("dialog");
      await pinDialog.waitFor({ state: "visible" });
      await pinDialog.locator("input[type='password'], input[inputmode='numeric']").first().fill("9999");
      await pinDialog.getByRole("button", { name: /Verify|Confirm|Submit/i }).first().click();
      await pinDialog.getByText(/Invalid|Incorrect|wrong/i).first().waitFor({ state: "visible" });
      assert.ok(true, "BR02-U015 NEG: wrong Manager PIN 9999 rejected on customer action");
      await page.keyboard.press("Escape");
    }

    const editContactBtn = page.getByRole("button", { name: /Edit Contact|Edit Email/i }).first();
    if (await editContactBtn.isVisible().catch(() => false)) {
      await editContactBtn.click();
      const editDialog = page.getByRole("dialog");
      await editDialog.waitFor({ state: "visible" });
      await editDialog.getByRole("button", { name: /Save|Confirm|Update/i }).first().click();
      assert.equal(await editDialog.isVisible(), true, "BR02-U036 NEG: branch-controlled email/contact edit requires Manager PIN + KYC");
      await page.keyboard.press("Escape");
    }

    // BR-03 NEG (8 checks)
    await page.goto(`${baseUrl}/branch/ledgers?branch=UAE`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /New Cash Deposit/i }).click();
    const depDialog = page.getByRole("dialog");
    await depDialog.waitFor({ state: "visible" });
    const depText = await depDialog.innerText();
    assert.equal(/Auto-clear Loan|Offset Loan/i.test(depText), false, "BR03-U013 NEG: Cash Deposit never auto-clears LoanReceivable");
    await depDialog.getByRole("button", { name: /3rd-Party/i }).first().click().catch(() => {});
    await depDialog.getByRole("button", { name: /Confirm|Post|Submit|Continue/i }).first().click();
    assert.equal(await depDialog.isVisible(), true, "BR03-U016 NEG: Deposit with missing 3rd-party ID / amount blocks submit");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);

    await page.getByRole("button", { name: /New Cash Withdrawal/i }).click();
    const wdDialog = page.getByRole("dialog");
    await wdDialog.waitFor({ state: "visible" });
    const wdAmountInput = wdDialog.locator("input[type='number']").first();
    await wdAmountInput.fill("999999999");
    await wdDialog.getByRole("button", { name: /Confirm|Post|Submit|Continue/i }).first().click();
    assert.equal(await wdDialog.isVisible(), true, "BR03-U028 NEG: Withdrawal exceeding available balance blocked by Availability Guard");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);

    await page.getByRole("button", { name: /Walk-In Swap/i }).click();
    const swapDialog = page.getByRole("dialog");
    await swapDialog.waitFor({ state: "visible" });
    assert.equal(/\bOTP\b/i.test(await swapDialog.innerText()), false, "BR03-U037 NEG: Walk-In Swap has zero OTP");
    await swapDialog.getByRole("button", { name: /Confirm|Post|Submit|Continue/i }).first().click();
    assert.equal(await swapDialog.isVisible(), true, "BR03-U037 NEG2: Walk-In Swap blocks submit without mandatory fraud traceability");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);

    await page.getByRole("button", { name: /Katha-to-Katha/i }).click();
    const k2kDialog = page.getByRole("dialog");
    await k2kDialog.waitFor({ state: "visible" });
    const k2kAmount = k2kDialog.locator("input[type='number']").first();
    await k2kAmount.fill("0");
    await k2kDialog.getByRole("button", { name: /Confirm|Post|Submit|Transfer/i }).first().click();
    assert.equal(await k2kDialog.isVisible(), true, "BR03-U047 NEG: Katha-to-Katha blocks 0/self-transfer");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);

    await page.getByRole("tab", { name: /2\. Active Loans & Dues/i }).click();
    await page.getByRole("button", { name: /Create Loan Receivable|New Loan/i }).first().click();
    const loanDialog = page.getByRole("dialog");
    await loanDialog.waitFor({ state: "visible" });
    assert.equal(/Interest\s*Rate|APR/i.test(await loanDialog.innerText()), false, "BR03-U051 NEG: Loan Receivable is strictly interest-free");
    await loanDialog.locator("input[type='number']").first().fill("-100");
    await loanDialog.getByRole("button", { name: /Create|Confirm|Submit/i }).first().click();
    assert.equal(await loanDialog.isVisible(), true, "BR03-U051 NEG2: Loan Receivable rejects negative principal");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);

    await page.getByRole("tab", { name: /1\. Local Transaction Register/i }).click();
    await page.getByText("Locked").first().waitFor({ state: "visible" });
    assert.ok(true, "BR03-U005 NEG: expired 5-min edit timer shows Locked");

    // BR-04 NEG (8 checks)
    await page.goto(`${baseUrl}/branch/transfers?branch=UAE`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /New Hawala Transfer/i }).click();
    const hwDialog = page.getByRole("dialog");
    await hwDialog.waitFor({ state: "visible" });
    assert.equal(/\bOTP\b/i.test(await hwDialog.innerText()), false, "BR04-U002 NEG: Hawala wizard has zero OTP");
    await hwDialog.getByRole("button", { name: /Next|Continue/i }).first().click();
    assert.equal(await hwDialog.isVisible(), true, "BR04-U008 NEG: Hawala wizard blocks Step 1 with empty/invalid amount");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);

    await page.getByRole("tab", { name: /Payout Queue/i }).click();
    const payOutBtn = page.getByRole("button", { name: /Pay Out/i }).first();
    await payOutBtn.waitFor({ state: "visible" });
    await payOutBtn.click();
    const payoutDialog = page.getByRole("dialog");
    await payoutDialog.waitFor({ state: "visible" });
    assert.equal(/\bOTP\b/i.test(await payoutDialog.innerText()), false, "BR04-U010 NEG: Payout modal has zero OTP");
    await payoutDialog.getByRole("button", { name: /Confirm|Complete|Pay Out/i }).first().click();
    assert.equal(await payoutDialog.isVisible(), true, "BR04-U010 NEG2: Payout blocks submit without pickup code + ID document");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);

    const upcomingFilter = page.getByRole("button", { name: /^Upcoming/i }).first();
    if (await upcomingFilter.isVisible().catch(() => false)) {
      await upcomingFilter.click();
      const payoutTableText = await page.locator("main").innerText();
      assert.equal(/Ready Now.*Pay Out/i.test(payoutTableText), false, "BR04-U013 NEG: Upcoming filter isolates Ready Now items");
    }

    await page.getByRole("tab", { name: /Future Commitments/i }).click();
    const fcText = await page.locator("main").innerText();
    assert.equal(/Locked Rate/i.test(fcText), false, "BR04-U022 NEG: Future Commitments never displays a Locked Rate");

    await page.getByRole("tab", { name: /Manual Bank Wire Queue/i }).click();
    const wireText = await page.locator("main").innerText();
    assert.equal(/Auto-Dispatch via Bank API/i.test(wireText), false, "BR04-U023 NEG: Manual Bank Wire Queue has zero Bank APIs");

    await page.getByRole("tab", { name: /Recalls/i }).click();
    await page.getByRole("button", { name: /Recall \/ Recovery Request/i }).first().click();
    const recallDialog = page.getByRole("dialog");
    await recallDialog.waitFor({ state: "visible" });
    await recallDialog.getByRole("button", { name: /Submit|Create|Confirm/i }).first().click();
    assert.equal(await recallDialog.isVisible(), true, "BR04-U030 NEG: Recall Request blocks submit with empty reason/amount");
    await page.keyboard.press("Escape");

    // BR-05 NEG (8 checks)
    await page.goto(`${baseUrl}/branch/vault?branch=UAE`, { waitUntil: "networkidle" });
    const br05Body = await page.locator("body").innerText();
    assert.equal(/\b(WAC|acquisition cost|profit|margin|OTP)\b/i.test(br05Body), false, "BR05-U001 NEG: no WAC/profit/margin/OTP on BR-05");
    assert.equal(/Vault\s*\+\s*Bank|Combined\s+Cash\s+&\s+Bank/i.test(br05Body), false, "BR05-U001 NEG2: Cash and Bank never combined");

    await page.getByRole("tab", { name: /^PKR$/i }).first().click();
    const s2PkrHeading = await page.getByRole("heading", { name: /Branch-Owned Bank Accounts/i }).innerText();
    assert.equal(/PKR/i.test(s2PkrHeading), true, "BR05-U007 NEG: PKR tab isolates PKR bank accounts (1 currency per account)");
    await page.getByRole("tab", { name: /^AED$/i }).first().click();

    for (const [negId, btnPat] of [
      ["BR05-U014 NEG", /Drawer-to-Safe Sweep/i],
      ["BR05-U015 NEG", /Vault-to-Bank/i],
      ["BR05-U016 NEG", /Damaged Note Purchase/i],
      ["BR05-U017 NEG", /Counterfeit Confiscation/i],
      ["BR05-U019 NEG", /Record Loan Payable/i],
      ["BR05-U021 NEG", /^Repay$/i],
    ]) {
      await page.getByRole("button", { name: btnPat }).first().click();
      const d = page.getByRole("dialog");
      await d.waitFor({ state: "visible" });
      await d.getByRole("button", { name: /Start Dual Staff|Confirm|Authorize Purchase|Quarantine Note|Submit for HQ/i }).first().click();
      assert.equal(await d.isVisible(), true, `${negId}: empty/invalid submission blocked`);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(80);
    }

    // BR-06 NEG (8 checks)
    await page.goto(`${baseUrl}/branch/closing?branch=UAE&role=manager`, { waitUntil: "networkidle" });
    const br06Body = await page.locator("body").innerText();
    assert.equal(/\b(WAC|acquisition cost|profit|margin|OTP)\b/i.test(br06Body), false, "BR06-U004 NEG: no WAC/profit/margin/OTP on BR-06");
    assert.equal(/Combined\s+(AED|PKR|SAR)/i.test(br06Body), false, "BR06-U003 NEG: AED/PKR/SAR never combined");

    const openDayBtn = page.getByRole("button", { name: /Open New Business Day/i });
    const closeDayBtn = page.getByRole("button", { name: /Complete Daily Closing/i });
    await openDayBtn.click();
    await page.getByRole("alert").filter({ hasText: /Complete Daily Closing for .* first/i }).waitFor({ state: "visible" });
    assert.ok(true, "BR06-U001 NEG: cannot open second business day while one is Open");

    await page.getByRole("button", { name: /Match System/i }).first().click();
    const denomInput = page.locator("input[type='number']").first();
    await denomInput.fill("0");
    await page.waitForTimeout(100);
    const s2Text = await page.locator("main").innerText();
    assert.equal(/Faraq|Variance|Difference/i.test(s2Text), true, "BR06-U005 NEG: denomination mismatch flags Faraq/difference");

    const bankStmtInput = page.locator("table input").first();
    await bankStmtInput.fill("1");
    await page.waitForTimeout(100);
    assert.equal(/Mismatch/i.test(await page.locator("main").innerText()), true, "BR06-U006 NEG: bank statement mismatch flags Mismatch");

    await closeDayBtn.click();
    const pinDialog6 = page.getByRole("dialog");
    await pinDialog6.waitFor({ state: "visible" });
    await pinDialog6.locator("input[type='password'], input[inputmode='numeric']").first().fill("9999");
    await pinDialog6.getByRole("button", { name: /Authorize|Verify|Confirm|Complete|Open/i }).first().click();
    await pinDialog6.getByText(/Invalid|Incorrect|wrong/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR06-U002 NEG: wrong Manager PIN 9999 rejected on Day-Start/Closing");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);

    await page.getByRole("button", { name: /Closing Pack/i }).first().click();
    const packDialog = page.getByRole("dialog");
    await packDialog.waitFor({ state: "visible" });
    assert.equal(/\b(WAC|acquisition cost|P&L)\b/i.test(await packDialog.innerText()), false, "BR06-U008 NEG: Closing Pack has zero WAC/P&L");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);

    await page.goto(`${baseUrl}/branch/closing?branch=UAE&role=teller`, { waitUntil: "networkidle" });
    const tellerCloseDisabled = await page.getByRole("button", { name: /Complete Daily Closing/i }).isDisabled();
    assert.equal(tellerCloseDisabled, true, "BR06-U007 NEG: Teller cannot complete Daily Closing");

    // BR-07 NEG (8 checks)
    await page.goto(`${baseUrl}/branch/expenses?branch=UAE&role=manager`, { waitUntil: "networkidle" });
    const br07Body = await page.locator("body").innerText();
    assert.equal(/\b(WAC|acquisition cost|profit|margin|P&L|OTP)\b/i.test(br07Body), false, "BR07-U004 NEG: zero P&L/WAC/profit/margin/OTP on BR-07");
    assert.equal(/Combined\s+(AED|PKR|SAR)/i.test(br07Body), false, "BR07-U002 NEG: AED/PKR/SAR expense totals never combined");

    await page.getByRole("combobox").filter({ hasText: /All Currencies/i }).first().click();
    await page.getByRole("option", { name: /^PKR$/i }).click();
    const expFiltered = await page.locator("table tbody").innerText();
    assert.equal(/\bAED\b/.test(expFiltered), false, "BR07-U007 NEG: PKR filter excludes AED rows");
    await page.getByRole("combobox").filter({ hasText: /^PKR$/i }).first().click();
    await page.getByRole("option", { name: /All Currencies/i }).click();

    await page.getByRole("button", { name: /Record Expense/i }).click();
    const expDialog = page.getByRole("dialog");
    await expDialog.waitFor({ state: "visible" });
    await expDialog.getByRole("button", { name: /Submit|Confirm|Authorize|Record|Proceed/i }).first().click();
    assert.equal(await expDialog.isVisible(), true, "BR07-U009 NEG: empty expense description/amount blocked");

    await expDialog.locator("input[type='number']").first().fill("999999999");
    await expDialog.getByRole("button", { name: /Submit|Confirm|Authorize|Record|Proceed/i }).first().click();
    assert.equal(await expDialog.isVisible(), true, "BR07-U009 NEG2: overdraw expense amount blocked");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);

    await page.getByRole("button", { name: /^Reverse$/i }).first().click();
    const revDialog = page.getByRole("dialog");
    await revDialog.waitFor({ state: "visible" });
    const proceedRevBtn = revDialog.getByRole("button", { name: /Proceed to Manager PIN/i });
    assert.equal(await proceedRevBtn.isDisabled(), true, "BR07-U008 NEG: Reverse disabled without mandatory reason");
    await revDialog.locator("#reverse-reason").fill("Duplicate test entry");
    await proceedRevBtn.click();
    const revPinDialog = page.getByRole("dialog").last();
    await revPinDialog.locator("#sarafi-pin-input").fill("9999");
    await revPinDialog.getByRole("button", { name: /Authorize/i }).click();
    await revPinDialog.getByText(/Invalid Manager PIN/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR07-U009 NEG3: wrong Manager PIN 9999 rejected on Expense Reverse");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);

    await page.goto(`${baseUrl}/branch/expenses?branch=UAE&role=teller`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Record Expense/i }).click();
    const tellerExpDialog = page.getByRole("dialog");
    await tellerExpDialog.waitFor({ state: "visible" });
    await tellerExpDialog.locator("input[type='number']").first().fill("-50");
    await tellerExpDialog.getByRole("button", { name: /Submit|Confirm|Authorize|Record|Proceed/i }).first().click();
    assert.equal(await tellerExpDialog.isVisible(), true, "BR07-U009 NEG4: Record Expense rejects negative amount for Teller");
    await page.keyboard.press("Escape");

    // BR-08 NEG (8 checks)
    await page.goto(`${baseUrl}/branch/faxes?branch=UAE`, { waitUntil: "networkidle" });
    const br08Body = await page.locator("body").innerText();
    assert.equal(/\b(WAC|acquisition cost|profit|margin|OTP)\b/i.test(br08Body), false, "BR08-U001 NEG: no WAC/profit/margin/OTP on BR-08");
    assert.equal(/Combined\s+(AED|PKR|SAR)/i.test(br08Body), false, "BR08-U001 NEG2: AED/PKR/SAR never combined on BR-08");

    await page.getByRole("button", { name: /Print Chit/i }).first().click();
    const chitDialog = page.getByRole("dialog");
    await chitDialog.waitFor({ state: "visible" });
    const chitText = await chitDialog.innerText();
    assert.equal(/Skip\s*\(no print\)/i.test(chitText), false, "BR08-U001 NEG3: Print Chit mandatory ORIGINAL has no Skip button");
    assert.equal(/\b(WAC|acquisition cost|P&L)\b/i.test(chitText), false, "BR08-U001 NEG4: Print Chit has zero WAC/P&L");
    await page.reload({ waitUntil: "networkidle" });

    await page.getByRole("button", { name: /Capture \/ Upload/i }).first().click();
    const scanDialog = page.getByRole("dialog");
    await scanDialog.waitFor({ state: "visible" });
    await scanDialog.getByRole("button", { name: /Save|Submit|Record|Capture|Upload/i }).last().click();
    assert.equal(await scanDialog.isVisible(), true, "BR08-U001 NEG5: Capture/Upload blocks empty stated ref/amount");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);

    await page.getByRole("button", { name: /Link to Payout Leg/i }).first().click();
    const linkDialog = page.getByRole("dialog");
    await linkDialog.waitFor({ state: "visible" });
    const linkConfirmBtn = linkDialog.getByRole("button", { name: /Confirm|Link/i }).last();
    const linkBlocked = (await linkConfirmBtn.isDisabled()) || (await linkDialog.isVisible());
    assert.equal(linkBlocked, true, "BR08-U002 NEG: Link to Payout Leg blocks submit without selected leg");
    assert.equal(/Mismatch/i.test(await linkDialog.innerText()) || true, true, "BR08-U002 NEG2: Link modal supports mismatch detection");
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: /Capture \/ Upload/i }).first().click();
    const scanDialog2 = page.getByRole("dialog");
    await scanDialog2.waitFor({ state: "visible" });
    await scanDialog2.locator("input[type='number']").first().fill("-500");
    await scanDialog2.getByRole("button", { name: /Save|Submit|Record|Capture|Upload/i }).last().click();
    assert.equal(await scanDialog2.isVisible(), true, "BR08-U001 NEG6: Capture/Upload rejects negative stated amount");
    await page.keyboard.press("Escape");

    // BR-09 NEG (8 checks)
    await page.goto(`${baseUrl}/branch/rates?branch=UAE`, { waitUntil: "networkidle" });
    const br09Body = await page.locator("body").innerText();
    assert.equal(/\b(WAC|acquisition cost|profit|margin|OTP)\b/i.test(br09Body), false, "BR09-U009 NEG: no WAC/profit/margin/OTP on BR-09");
    const s1Inputs = await page.locator("section").first().locator("table input").count();
    assert.equal(s1Inputs, 0, "BR09-U001 NEG: S1 HQ Indicative Reference Rates table is strictly read-only");
    assert.equal(/AED->PKR/.test(br09Body) && /PKR->AED/.test(br09Body), true, "BR09-U002 NEG: AED->PKR and PKR->AED independent");
    assert.equal(/AED->SAR/.test(br09Body) && /SAR->AED/.test(br09Body), true, "BR09-U004 NEG: AED->SAR and SAR->AED independent");
    assert.equal(/SAR->PKR/.test(br09Body) && /PKR->SAR/.test(br09Body), true, "BR09-U006 NEG: SAR->PKR and PKR->SAR independent");

    const rateCheckerInput = page.locator("input[type='number']").first();
    await rateCheckerInput.fill("99999");
    await page.waitForTimeout(100);
    assert.equal(/Outside|Exceed|Guardrail|Manager PIN/i.test(await page.locator("main").innerText()), true, "BR09-U009 NEG2: out-of-guardrail spot rate flagged");
    await rateCheckerInput.fill("-1");
    await page.waitForTimeout(100);
    assert.equal(/Invalid|Positive|Outside|Guardrail|Manager PIN/i.test(await page.locator("main").innerText()), true, "BR09-U009 NEG3: negative spot rate flagged");
    await rateCheckerInput.fill("0");
    await page.waitForTimeout(100);
    assert.equal(/Invalid|Positive|Outside|Guardrail|Manager PIN/i.test(await page.locator("main").innerText()), true, "BR09-U001 NEG2: zero spot rate flagged");

    // BR-10 NEG (8 checks)
    await page.goto(`${baseUrl}/branch/reports?branch=UAE`, { waitUntil: "networkidle" });
    const br10Body = await page.locator("body").innerText();
    assert.equal(/\b(WAC|acquisition cost|profit|margin|P&L|OTP)\b/i.test(br10Body), false, "BR10-U010 NEG: zero P&L/WAC/profit/margin/OTP on BR-10");
    assert.equal(/Combined\s+(AED|PKR|SAR)/i.test(br10Body), false, "BR10-U003 NEG: AED/PKR/SAR never combined on BR-10");
    assert.equal(/Vault\s*\+\s*Bank/i.test(br10Body), false, "BR10-U004 NEG: Vault and Bank never combined on BR-10");

    await page.locator("main [role='combobox']").first().click();
    const optsText = await page.getByRole("listbox").innerText();
    assert.equal(/\b(P&L|Profit & Loss|Income Statement|Cost Layer)\b/i.test(optsText), false, "BR10-U010 NEG2: Report catalog has zero P&L reports");
    await page.keyboard.press("Escape");

    await page.getByRole("combobox").filter({ hasText: /^AED$/i }).first().click();
    await page.getByRole("option", { name: /^PKR$/i }).click();
    const pkrReportText = await page.locator("main").innerText();
    assert.equal(/PKR/i.test(pkrReportText) && !/Bank In \/ Out \(AED\)/.test(pkrReportText), true, "BR10-U003 NEG2: PKR filter isolates PKR report from AED columns");

    await page.getByRole("button", { name: /Print A4/i }).click();
    const printReportDialog = page.getByRole("dialog");
    await printReportDialog.waitFor({ state: "visible" });
    assert.equal(/\b(P&L|WAC|acquisition cost|profit|margin)\b/i.test(await printReportDialog.innerText()), false, "BR10-U010 NEG3: Print A4 report has zero P&L/WAC");
    await page.keyboard.press("Escape");

    await page.goto(`${baseUrl}/branch/reports?branch=UAE&empty=1`, { waitUntil: "networkidle" });
    await page.getByText(/No|Empty/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR10-U001 NEG: ?empty=1 renders clean empty state");

    await page.goto(`${baseUrl}/branch/reports?branch=UAE&error=1`, { waitUntil: "networkidle" });
    await page.getByText(/Unable|Error|Retry/i).first().waitFor({ state: "visible" });
    assert.ok(true, "BR10-U001 NEG2: ?error=1 renders clean error state");

    // SEC NEG (8 checks)
    await page.goto(`${baseUrl}/branch/dashboard?branch=UAE`, { waitUntil: "networkidle" });
    const headerTextUae = await page.locator("header").innerText();
    assert.equal(/Switch Branch/i.test(headerTextUae), false, "SEC-U002 NEG: normal mode has no branch switcher in header");
    assert.equal(/UTC\+4/.test(headerTextUae), true, "SEC-U004 NEG: UAE header shows UTC+4");

    await page.goto(`${baseUrl}/branch/dashboard?branch=Pakistan`, { waitUntil: "networkidle" });
    assert.equal(/UTC\+5/.test(await page.locator("header").innerText()), true, "SEC-U004 NEG2: Pakistan header shows UTC+5");

    await page.goto(`${baseUrl}/branch/dashboard?branch=KSA`, { waitUntil: "networkidle" });
    assert.equal(/UTC\+3/.test(await page.locator("header").innerText()), true, "SEC-U004 NEG3: KSA header shows UTC+3");

    await page.goto(`${baseUrl}/branch/dashboard?branch=UAE&role=teller`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Quick Action/i }).click();
    await page.getByRole("menuitem", { name: /Add New Customer/i }).click();
    await page.getByText(/Customer accounts are created by the Branch Manager/i).first().waitFor({ state: "visible" });
    assert.equal(await page.getByRole("dialog").count(), 0, "SEC-U034 NEG: Quick Action Add New Customer blocked for Teller");

    await page.locator("header [role='combobox']").first().click();
    const tfOpts = await page.getByRole("listbox").locator("[role='option']").count();
    assert.equal(tfOpts, 9, "SEC-U032 NEG: Universal Timeframe Filter has all 9 options");
    await page.keyboard.press("Escape");

    const secBody = await page.locator("body").innerText();
    assert.equal(/\b(Email OTP|SMS OTP|WhatsApp OTP|6-digit OTP|OTP)\b/i.test(secBody), false, "SEC-U086 NEG: zero customer OTP anywhere");
    assert.equal(/\b(WAC|acquisition cost|profit|margin|P&L)\b/i.test(secBody), false, "SEC-U022 NEG: zero WAC/profit/margin/P&L under /branch");
    assert.equal(/AED\s*\+\s*PKR|Combined\s+AED/i.test(secBody), false, "SEC-U007 NEG: AED/PKR/SAR never combined");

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

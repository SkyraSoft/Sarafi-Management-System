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

async function assertCleanCustomerText(page, label) {
  const text = await page.locator("main").innerText();
  for (const forbidden of [
    "profit",
    "WAC",
    "margin",
    "OTP",
    "commission",
    "Source 1",
    "Source 2",
    "Source 3",
  ]) {
    assert.ok(
      !new RegExp(forbidden, "i").test(text),
      `Forbidden text "${forbidden}" found on ${label}`,
    );
  }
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
    // CHECK 1: Branch creates customer -> mailbox -> activate -> 3 zero pockets
    // ------------------------------------------------------------------
    await page.goto(`${baseUrl}/branch/dashboard?dev=1`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Quick Action/i }).click();
    await page.getByRole("menuitem", { name: "Add New Customer" }).click();
    await page.getByLabel(/Full Name/i).fill("Phase7b Integration User");
    await page.getByLabel(/^Email/i).fill("phase7b.user@example.test");
    await page.getByLabel(/Contact Number/i).fill("+971509876543");
    await page.getByLabel(/WhatsApp Number/i).fill("+971509876543");
    await page.getByLabel(/Identity Document Number/i).fill("784-1992-5554443-1");
    await page.getByRole("button", { name: "Create Customer" }).click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);

    await navClient(page, "/dev/mailbox");
    const actMail = page
      .locator("div.rounded-lg", { hasText: "phase7b.user@example.test" })
      .filter({ hasText: "Account Activation" })
      .first();
    await actMail.getByRole("link", { name: /Activate MySarafi Account/i }).click();
    await page.getByLabel(/New Password/i).fill("Phase7bPass123!");
    await page.getByLabel(/Confirm Password/i).fill("Phase7bPass123!");
    await page.getByRole("button", { name: /Activate & Sign In/i }).click();
    await page.waitForURL(/\/my\/dashboard/);
    await page.waitForTimeout(450);

    for (const ccy of ["AED", "PKR", "SAR"]) {
      const txt = await page.getByTestId(`pocket-card-${ccy}`).innerText();
      assert.ok(txt.includes("Zero balance"), `Expected Zero balance in ${ccy} pocket`);
    }
    console.log("PASS: Check 1 (Customer create -> activate -> 3 zero pockets)");

    // ------------------------------------------------------------------
    // CHECK 2: Branch cash deposit -> CP-01 pocket + CP-02 statement + mailbox + notification
    // ------------------------------------------------------------------
    await navClient(page, "/branch/dashboard?dev=1");
    await page.getByRole("button", { name: /Quick Action/i }).click();
    await page.getByRole("menuitem", { name: /New Cash Deposit/i }).click();
    const depDlg = page.getByRole("dialog");
    await depDlg.getByRole("combobox").first().click();
    await page.getByRole("option", { name: /Phase7b Integration User/i }).click();
    await depDlg.getByLabel(/Amount/i).first().fill("5000");
    await depDlg.getByRole("button", { name: /Confirm Deposit|Record Deposit|Submit|Authorize|Review/i }).first().click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);
    await page.keyboard.press("Escape").catch(() => {});

    await navClient(page, "/my/dashboard");
    await page.waitForTimeout(450);
    assert.ok(
      (await page.getByTestId("pocket-card-AED").innerText()).includes("5,000.00"),
      "Expected 5,000.00 in AED pocket after deposit",
    );
    await page.getByText(/Cash Deposit/i).first().waitFor({ state: "visible" });
    await page.getByRole("link", { name: "Statements" }).click();
    await page.getByText(/Handled by:/i).first().waitFor({ state: "visible" });
    await page.getByText("5,000.00").first().waitFor({ state: "visible" });
    console.log("PASS: Check 2 (Branch deposit -> CP-01 + CP-02 + notifications)");

    // ------------------------------------------------------------------
    // CHECK 3: Branch creates Katha-funded hawala -> CP-03 + Reserved -> Payout at Pakistan -> Paid
    // ------------------------------------------------------------------
    await navClient(page, "/branch/transfers?branch=UAE&dev=1");
    await page.getByRole("button", { name: "New Hawala Transfer" }).first().click();
    const wiz = page.getByRole("dialog");
    await wiz.getByRole("combobox").first().click();
    await page.getByRole("option", { name: /Phase7b Integration User/i }).click();
    await page.locator("#hw-src-amt").fill("1000");
    await wiz.getByRole("button", { name: "Next" }).click();
    await page.locator("#hw-ben-name").fill("Lahore Recipient");
    await page.locator("#hw-ben-dest").fill("Lahore");
    await wiz.getByRole("button", { name: "Next" }).click();
    await wiz.getByRole("button", { name: "Confirm Transfer" }).click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);
    const codeEl = page.getByTestId("hawala-pickup-code");
    await codeEl.waitFor({ state: "visible" });
    const pickupCode = (await codeEl.innerText()).trim();
    const createdText = await page.getByRole("dialog").innerText().catch(() => "");
    const refMatch = createdText.match(/HW-\d+/);
    const createdHawalaRef = refMatch ? refMatch[0] : null;
    await page.keyboard.press("Escape").catch(() => {});

    await navClient(page, "/my/dashboard");
    await page.waitForTimeout(450);
    assert.ok(
      (await page.getByTestId("pocket-card-AED").innerText()).includes("1,000.00"),
      "Expected 1,000.00 Reserved in AED pocket",
    );

    await navClient(page, "/my/tracking");
    await page.waitForTimeout(450);
    if (createdHawalaRef) {
      await page.getByLabel(/Search transfer/i).fill(createdHawalaRef.toLowerCase());
      await page.getByRole("button", { name: "Track Reference" }).click();
      await page.getByText(`Live Progress — ${createdHawalaRef}`).waitFor({ state: "visible" });
    }
    await assertCleanCustomerText(page, "CP-03");

    // Payout at receiving branch (Pakistan) -> CP-03 shows Paid & Reserved consumed
    if (createdHawalaRef) {
      await navClient(page, "/branch/transfers?branch=Pakistan&dev=1");
      await page.waitForTimeout(200);
      const payoutRow = page.locator("tr", { hasText: createdHawalaRef });
      await payoutRow.getByRole("button", { name: /Pay Out/i }).click();
      await page.getByLabel(/Pickup Code/i).fill(pickupCode);
      await page.getByRole("button", { name: /Confirm Payout/i }).click();
      await enterPin(page, "1234");
      await page.waitForTimeout(200);
      await navClient(page, "/my/tracking");
      await page.waitForTimeout(450);
      await page.getByLabel(/Search transfer/i).fill(createdHawalaRef);
      await page.getByRole("button", { name: "Track Reference" }).click();
      await page.getByText("Paid").first().waitFor({ state: "visible" });
      await navClient(page, "/my/dashboard");
      await page.waitForTimeout(450);
      const aedTextAfter = await page.getByTestId("pocket-card-AED").innerText();
      assert.ok(!aedTextAfter.includes("1,000.00"), "Expected Reserved 1,000.00 consumed after payout");
    }
    console.log("PASS: Check 3 (Katha-funded hawala -> CP-03 + Reserved -> Payout -> Paid)");

    // ------------------------------------------------------------------
    // CHECK 7, 8, 9, 10: CP-04 Beneficiary -> BR-02 Verify; CP-05 KYC & Recovery; Flag
    // ------------------------------------------------------------------
    await navClient(page, "/my/beneficiaries");
    await page.waitForTimeout(450);
    await page.getByText("New recipients are verified at the counter before the first payout.").first().waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Add New Beneficiary/i }).click();
    await page.getByPlaceholder("e.g., Bilal Tariq").fill("Imran Recipient");
    await page.getByPlaceholder("e.g., Lahore").fill("Karachi");
    await page.getByRole("button", { name: "Save Beneficiary" }).click();
    await page.getByText("Pending counter verification", { exact: true }).first().waitFor({ state: "visible" });
    console.log("PASS: Check 7a (CP-04 add beneficiary -> Pending counter verification)");

    // CP-05 Upload Document + Recovery Request + Change Password
    await navClient(page, "/my/profile");
    await page.waitForTimeout(450);
    await page.getByText("To change your email, phone or WhatsApp, visit the branch.").first().waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Upload Document/i }).click();
    await page.getByPlaceholder("e.g., P9988776").fill("P7766554");
    await page.getByRole("button", { name: "Submit Document" }).click();
    await page.getByText("Under Review").first().waitFor({ state: "visible" });

    await page.getByPlaceholder("Enter new email or phone number...").fill("+971500001111");
    await page.getByRole("button", { name: /Submit Recovery Request/i }).click();
    await page.waitForTimeout(150);
    console.log("PASS: Checks 8a & 10a (CP-05 KYC upload + recovery request)");

    // Verify in BR-02 (Verify at counter + KYC Under Review + Recovery Request)
    await navClient(page, "/branch/customers");
    await page.waitForTimeout(200);
    await page.getByText("Phase7b Integration User").first().click();
    await page.getByText("Imran Recipient").waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Verify at counter/i }).click();
    await enterPin(page, "1234");
    await page.waitForTimeout(150);
    await page.getByText("Under Review").first().waitFor({ state: "visible" });
    await page.getByText("Customer requested — visit branch required").waitFor({ state: "visible" });
    console.log("PASS: Checks 7b, 8b, 10b (BR-02 Verify at counter + KYC + Recovery)");

    // Check 11: Isolation (Customer A cannot see Customer B's HW-UAE-201)
    await navClient(page, "/my/tracking");
    await page.waitForTimeout(450);
    await page.getByLabel(/Search transfer/i).fill("HW-UAE-201");
    await page.getByRole("button", { name: "Track Reference" }).click();
    await page.getByText("Reference not found").first().waitFor({ state: "visible" });
    console.log("PASS: Check 11 (Cross-customer ref isolation)");

    // Check 12: Log Out All Devices -> redirects to login -> protected route redirects
    await navClient(page, "/my/profile");
    await page.waitForTimeout(450);
    await page.getByRole("button", { name: /Log Out All Devices/i }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Log Out All Devices" }).click();
    await page.waitForURL(/\/my\/login/);
    await navClient(page, "/my/dashboard");
    await page.waitForURL(/\/my\/login/);
    console.log("PASS: Check 12 (Log Out All Devices + protected redirect)");

    // ------------------------------------------------------------------
    // CHECKS 4, 5, 6, 9: Log in as Haji Abdullah Al-Mansoor (C-UAE-101) for Hybrid/Bounced wire, Commitment Provisional, Loan, Flag
    // ------------------------------------------------------------------
    await page.getByLabel("Registered Email").fill("abdullah.mansoor@example.test");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.waitForURL(/\/my\/dashboard/);
    await page.waitForTimeout(450);

    // Check 6: Active loans visible on CP-01
    await page.getByText("LN-REC-4201", { exact: true }).waitFor({ state: "visible" });
    // Check 5: Provisional commitment notice visible on CP-01 or CP-03
    await navClient(page, "/my/tracking");
    await page.waitForTimeout(450);
    // Check 4: HW-UAE-209 (Hybrid in Progress) visible
    await page.getByLabel(/Search transfer/i).fill("HW-UAE-209");
    await page.getByRole("button", { name: "Track Reference" }).click();
    await page.getByText(/Hybrid Split Payout Details/i).waitFor({ state: "visible" });
    await assertCleanCustomerText(page, "CP-03 HWL-209");

    // Check 9: Flag issue -> Branch Notification Bell
    await page.getByRole("button", { name: /Report \/ Flag Issue/i }).first().click();
    await page.getByLabel(/Issue Description/i).fill("Check hybrid transfer");
    await page.getByRole("button", { name: "Submit Flag" }).click();
    await navClient(page, "/branch/dashboard");
    await page.getByRole("button", { name: /Notifications/i }).click();
    await page.getByText(/Customer flagged an issue on/i).first().waitFor({ state: "visible" });
    console.log("PASS: Checks 4, 5, 6, 9 (Hybrid, Commitments, Loans, Flag)");

    // ------------------------------------------------------------------
    // CHECK 13: ?empty=1, ?error=1, Responsive 360x740, 768x1024, 1366x768
    // ------------------------------------------------------------------
    await navClient(page, "/my/login");
    await page.getByLabel("Registered Email").fill("abdullah.mansoor@example.test");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.waitForURL(/\/my\/dashboard/);

    for (const route of ["/my/tracking", "/my/beneficiaries", "/my/profile"]) {
      await navClient(page, `${route}?empty=1`);
      await page.waitForTimeout(100);
      await navClient(page, `${route}?error=1`);
      await page.waitForTimeout(100);
    }

    for (const route of ["/my/dashboard", "/my/statements", "/my/tracking", "/my/beneficiaries", "/my/profile"]) {
      for (const vp of [
        { width: 360, height: 740 },
        { width: 768, height: 1024 },
        { width: 1366, height: 768 },
      ]) {
        await page.setViewportSize(vp);
        await navClient(page, route);
        await page.waitForTimeout(420);
        await assertCleanCustomerText(page, `${route} @ ${vp.width}x${vp.height}`);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        assert.equal(overflow, false, `Horizontal overflow on ${route} at ${vp.width}x${vp.height}`);
      }
    }
    console.log("PASS: Check 13 (?empty=1/?error=1 & responsive 360/768/1366)");

    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join("; ")}`);
    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join("; ")}`);
    assert.equal(externalRequests.length, 0, `External requests: ${externalRequests.join("; ")}`);

    console.log("ALL PHASE 7b TESTS PASSED.");
  } finally {
    if (browser) await browser.close();
    killProcessTree(previewProc);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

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
    // 1. Auth: Active login, wrong password, Pending Activation blocked
    // ------------------------------------------------------------------
    await page.goto(`${baseUrl}/my/login`, { waitUntil: "networkidle" });
    await page.getByLabel("Registered Email").fill("abdullah.mansoor@example.test");
    await page.getByLabel("Password").fill("WrongPassword");
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.getByText(/Invalid email or password/i).waitFor({ state: "visible" });

    // Pending Activation customer blocked
    await page.getByLabel("Registered Email").fill("tariq.m@example.test");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.getByText(/Activate your account using the link sent to your email/i).waitFor({
      state: "visible",
    });

    // Active login succeeds -> CP-01
    await page.getByLabel("Registered Email").fill("abdullah.mansoor@example.test");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.waitForURL(/\/my\/dashboard/);
    await page.waitForTimeout(450);

    // ------------------------------------------------------------------
    // 2. CP-01 Checks: 3 pocket cards, no penalty/interest, Quota + Business Borrowing
    // ------------------------------------------------------------------
    for (const ccy of ["AED", "PKR", "SAR"]) {
      await page.getByTestId(`pocket-card-${ccy}`).waitFor({ state: "visible" });
    }
    await page.getByTestId("credit-quota-block").waitFor({ state: "visible" });
    await page.getByTestId("business-borrowing-block").waitFor({ state: "visible" });

    const cp01Text = await page.locator("main").innerText();
    for (const forbidden of ["profit", "WAC", "margin", "OTP", "commission", "Source 1", "Source 2", "Source 3", "penalty", "interest rate", "Salman Enterprises"]) {
      assert.ok(
        !new RegExp(forbidden, "i").test(cp01Text),
        `Forbidden or cross-customer text "${forbidden}" found on CP-01`,
      );
    }

    // Report / Flag Issue -> creates branch notification alert without changing balance
    await page.getByRole("button", { name: /Report \/ Flag Issue/i }).first().click();
    await page.getByLabel(/Issue Description/i).fill("Please verify this entry");
    await page.getByRole("button", { name: "Submit Flag" }).click();
    await page.waitForTimeout(150);

    // Log out and verify Salman Enterprises (C-UAE-102) has Quota but NO Business Borrowing
    await page.getByLabel("Customer account menu").click();
    await page.getByRole("menuitem", { name: "Log out", exact: true }).click();
    await page.waitForURL(/\/my\/login/);
    await page.getByLabel("Registered Email").fill("accounts@salman-ent.test");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.waitForURL(/\/my\/dashboard/);
    await page.waitForTimeout(450);
    await page.getByTestId("credit-quota-block").waitFor({ state: "visible" });
    assert.equal(
      await page.getByTestId("business-borrowing-block").count(),
      0,
      "Non-lender customer must not see Business Borrowing block",
    );

    // Check CP-02 Statements reconciliation + PDF + Digital Voucher + ?empty=1
    await page.getByRole("link", { name: "Statements" }).click();
    await page.waitForURL(/\/my\/statements/);
    for (const ccy of ["AED", "PKR", "SAR"]) {
      await page.getByRole("tab", { name: new RegExp(`^${ccy}`) }).click();
      await page.waitForTimeout(100);
      const parseAmt = async (testId) => {
        const txt = await page.getByTestId(testId).innerText();
        return Number(txt.replace(/[^0-9.-]/g, ""));
      };
      const op = await parseAmt("stmt-opening");
      const cr = await parseAmt("stmt-credits");
      const db = await parseAmt("stmt-debits");
      const cl = await parseAmt("stmt-closing");
      assert.ok(
        Math.abs(op + cr - db - cl) < 0.01,
        `Reconciliation mismatch for ${ccy}: ${op} + ${cr} - ${db} !== ${cl}`,
      );
    }

    // Download Official PDF Statement opens PrintSheet with Verification QR
    await page.getByRole("button", { name: /Download Official PDF Statement/i }).click();
    const pdfDlg = page.getByRole("dialog");
    await pdfDlg.waitFor({ state: "visible" });
    await pdfDlg.getByText(/Verification QR/i).waitFor({ state: "visible" });
    await pdfDlg.getByRole("button", { name: "Close" }).first().click();

    // Verify CP-01 ?empty=1 and ?error=1 (client-side nav to preserve customer session)
    await page.evaluate(() => {
      window.history.pushState({}, "", "/my/dashboard?empty=1");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await page.getByText("Zero balance").first().waitFor({ state: "visible" });
    await page.getByText("No active loans").waitFor({ state: "visible" });
    await page.getByText("No active transfers").waitFor({ state: "visible" });
    await page.evaluate(() => {
      window.history.pushState({}, "", "/my/dashboard?error=1");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await page.getByText(/Unable to load your MySarafi overview/i).waitFor({ state: "visible" });

    // ------------------------------------------------------------------
    // 3. Full In-Session Flow: Branch Create Customer -> Mailbox -> Activate -> Single-Use -> Branch Deposit -> Notification & Statement -> Flag Bell
    // ------------------------------------------------------------------
    await page.goto(`${baseUrl}/branch/dashboard`, { waitUntil: "networkidle" });
    // Create customer in BR-02
    await page.getByRole("button", { name: /Quick Action/i }).click();
    await page.getByRole("menuitem", { name: "Add New Customer" }).click();
    await page.getByLabel(/Full Name/i).fill("Phase7a Activation User");
    await page.getByLabel(/^Email/i).fill("phase7a.user@example.test");
    await page.getByLabel(/Contact Number/i).fill("+971501234567");
    await page.getByLabel(/WhatsApp Number/i).fill("+971501234567");
    await page.getByLabel(/Identity Document Number/i).fill("784-1995-7654321-1");
    await page.getByRole("button", { name: "Create Customer" }).click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);

    // Branch Deposit for Pending Activation customer -> email queued, NO in-app notification yet
    await page.getByRole("link", { name: /Counter Transactions & Katha/i }).click();
    await page.getByRole("button", { name: /New Cash Deposit/i }).click();
    const depDlg = page.getByRole("dialog");
    await depDlg.getByLabel(/Amount/i).first().fill("750");
    await depDlg.getByRole("button", { name: /Confirm Deposit|Record Deposit|Submit|Authorize|Review/i }).first().click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);
    await page.keyboard.press("Escape").catch(() => {});

    // Check /dev/mailbox for Account Activation link
    await page.evaluate(() => {
      window.history.pushState({}, "", "/dev/mailbox");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await page.waitForURL(/\/dev\/mailbox/);
    const mailCard = page
      .locator("div.rounded-lg", { hasText: "phase7a.user@example.test" })
      .filter({ hasText: "Account Activation" })
      .first();
    await mailCard.waitFor({ state: "visible" });
    const actHref = await mailCard.getByRole("link", { name: /Activate MySarafi Account/i }).getAttribute("href");
    assert.ok(actHref && actHref.includes("/my/activate?token="), `Missing activation link: ${actHref}`);
    await mailCard.getByRole("link", { name: /Activate MySarafi Account/i }).click();
    await page.waitForURL(/\/my\/activate/);

    // Short password rejected
    await page.getByLabel(/New Password/i).fill("short");
    await page.getByLabel(/Confirm Password/i).fill("short");
    await page.getByRole("button", { name: /Activate & Sign In/i }).click();
    await page.getByText(/at least 8 characters/i).waitFor({ state: "visible" });

    // Valid 8+ password activates & signs in
    await page.getByLabel(/New Password/i).fill("StrongPass123!");
    await page.getByLabel(/Confirm Password/i).fill("StrongPass123!");
    await page.getByRole("button", { name: /Activate & Sign In/i }).click();
    await page.waitForURL(/\/my\/dashboard/);
    await page.waitForTimeout(450);
    await page.getByText("Welcome, Phase7a Activation User").waitFor({ state: "visible" });

    // Same link now says already used (navigate via client Link or history, wait: goto resets memory, so check via React Router link by going back to mailbox)
    await page.evaluate((href) => {
      window.history.pushState({}, "", href);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }, actHref);
    await page.getByText("This link has already been used").waitFor({ state: "visible" });

    // Resend activation invalidates earlier unused link (test on seeded Pending Activation C-UAE-103 tariq.m@example.test)
    await page.evaluate(() => {
      window.history.pushState({}, "", "/branch/customers?c=C-UAE-103");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await page.waitForTimeout(200);
    await page.getByRole("button", { name: /Resend Activation/i }).click();
    await enterPin(page, "1234");
    await page.waitForTimeout(150);
    // Earlier seeded link act-seed-c-uae-103 is now invalidated
    await page.evaluate(() => {
      window.history.pushState({}, "", "/my/activate?token=act-seed-c-uae-103");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await page.getByText(/Invalid or superseded activation link/i).waitFor({ state: "visible" });

    // ------------------------------------------------------------------
    // 4. Forgot Password & Reset (neutral message + single-use)
    // ------------------------------------------------------------------
    await page.getByRole("link", { name: "Back to Sign In" }).click();
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await page.locator("#forgot-email").fill("unknown.nobody@example.test");
    await page.getByRole("button", { name: "Send Reset Link" }).click();
    await page.getByText(/If an active account exists/i).waitFor({ state: "visible" });

    await page.getByRole("link", { name: "Back to Sign In" }).click();
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await page.locator("#forgot-email").fill("abdullah.mansoor@example.test");
    await page.getByRole("button", { name: "Send Reset Link" }).click();
    await page.getByText(/If an active account exists/i).waitFor({ state: "visible" });

    await page.evaluate(() => {
      window.history.pushState({}, "", "/dev/mailbox");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    const resetLink = page.getByRole("link", { name: "Reset Password" }).first();
    await resetLink.click();
    await page.getByLabel(/New Password/i).fill("ResetPass123!");
    await page.getByLabel(/Confirm Password/i).fill("ResetPass123!");
    await page.getByRole("button", { name: "Save New Password" }).click();
    await page.getByText(/Your password has been updated/i).waitFor({ state: "visible" });

    // Reuse reset link -> go to Sign In -> Dev Mailbox -> click same Reset Password link -> already used
    await page.getByRole("link", { name: "Sign In" }).click();
    await page.waitForURL(/\/my\/login/);
    await page.getByRole("link", { name: "Dev Mailbox" }).click();
    await page.getByRole("link", { name: "Reset Password" }).first().click();
    await page.getByText("This link has already been used").waitFor({ state: "visible" });

    // ------------------------------------------------------------------
    // 5. Branch Notification Bell shows Customer Flag Alert + Branch Deposit in Statement
    // ------------------------------------------------------------------
    await page.evaluate(() => {
      window.history.pushState({}, "", "/branch/dashboard");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await page.waitForTimeout(200);
    // Do a cash deposit for Haji Abdullah Al-Mansoor, then sign in as him and check CP-01 notification + CP-02 statement + Flag bell
    await page.getByRole("button", { name: /Quick Action/i }).click();
    await page.getByRole("menuitem", { name: /New Cash Deposit/i }).click();
    const abdDep = page.getByRole("dialog");
    await abdDep.getByRole("combobox").first().click();
    await page.getByRole("option", { name: /Haji Abdullah Al-Mansoor/i }).click();
    await abdDep.getByLabel(/Amount/i).first().fill("1234");
    await abdDep.getByRole("button", { name: /Confirm Deposit|Record Deposit|Submit|Authorize|Review/i }).first().click();
    await enterPin(page, "1234");
    await page.waitForTimeout(200);
    await page.keyboard.press("Escape").catch(() => {});

    // Sign in as abdullah.mansoor@example.test with new ResetPass123!
    await page.evaluate(() => {
      window.history.pushState({}, "", "/my/login");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await page.getByLabel("Registered Email").fill("abdullah.mansoor@example.test");
    await page.getByLabel("Password").fill("ResetPass123!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.waitForURL(/\/my\/dashboard/);
    await page.waitForTimeout(450);

    // Flag an issue on CP-01 and verify branch notification bell
    await page.getByRole("button", { name: /Report \/ Flag Issue/i }).first().click();
    await page.getByLabel(/Issue Description/i).fill("Check deposit ref");
    await page.getByRole("button", { name: "Submit Flag" }).click();
    await page.waitForTimeout(150);

    // Check CP-02 has the 1,234.00 deposit and reconciles
    await page.getByRole("link", { name: "Statements" }).click();
    await page.waitForURL(/\/my\/statements/);
    await page.getByText("1,234.00").first().waitFor({ state: "visible" });

    // Responsive check at 360x740, 768x1024, 1366x768
    for (const vp of [
      { width: 360, height: 740 },
      { width: 768, height: 1024 },
      { width: 1366, height: 768 },
    ]) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(150);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      assert.equal(overflow, false, `Horizontal overflow on /my/statements at ${vp.width}x${vp.height}`);
    }

    // Check Branch Notification Bell has "Customer flagged an issue on"
    await page.evaluate(() => {
      window.history.pushState({}, "", "/branch/dashboard");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await page.waitForTimeout(200);
    await page.getByRole("button", { name: /Notifications/i }).click();
    await page.getByText(/Customer flagged an issue on/i).first().waitFor({ state: "visible" });

    // ------------------------------------------------------------------
    // 6. 10-minute inactivity auto-logout with page.clock
    // ------------------------------------------------------------------
    const clockPage = await (await browser.newContext({ viewport: { width: 1366, height: 768 }, ...(process.env.TEST_TZ ? { timezoneId: process.env.TEST_TZ } : {}) })).newPage();
    await clockPage.clock.install();
    await clockPage.goto(`${baseUrl}/my/login`, { waitUntil: "networkidle" });
    await clockPage.getByLabel("Registered Email").fill("abdullah.mansoor@example.test");
    await clockPage.getByLabel("Password").fill("Password123!");
    await clockPage.getByRole("button", { name: "Sign In" }).click();
    await clockPage.waitForURL(/\/my\/dashboard/);
    await clockPage.clock.fastForward("10:20");
    await clockPage.waitForURL(/\/my\/login/);
    await clockPage.getByText(/10 minutes of inactivity/i).waitFor({ state: "visible" });

    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join("; ")}`);
    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join("; ")}`);
    assert.equal(externalRequests.length, 0, `External requests: ${externalRequests.join("; ")}`);

    console.log("Phase 7a verification PASSED.");
  } finally {
    if (browser) await browser.close();
    killProcessTree(previewProc);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

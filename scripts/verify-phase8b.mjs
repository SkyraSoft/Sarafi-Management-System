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

async function assertNoHorizontalOverflow(page, label) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > window.innerWidth + 1;
  });
  assert.equal(overflow, false, `Horizontal overflow detected on ${label}`);
}

async function assertNoOtpText(page, label) {
  const body = await page.locator("body").innerText();
  assert.equal(/sender otp|customer otp/i.test(body), false, `Forbidden OTP text on ${label}`);
}

async function main() {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn(
    process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort", "--bypass-lock"], { stdio: "ignore" },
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

    // 1. HQ-04 Master Transaction Register (/admin/ledgers)
    await page.goto(`${baseUrl}/admin/ledgers`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /HQ-04/i }).waitFor({ state: "visible" });
    await assertNoHorizontalOverflow(page, "HQ-04 1366x768");
    await assertNoOtpText(page, "HQ-04");

    // Open Timeline & Journal drawer
    await page.getByRole("button", { name: /^Journal$/i }).first().click();
    await page.getByRole("dialog").waitFor({ state: "visible" });
    await page.keyboard.press("Escape");

    // Contra-Entry Reversal on an eligible row
    const reverseBtn = page.getByRole("button", { name: /Contra Reverse/i }).first();
    await reverseBtn.click();
    await page.locator("#hq-contra-reason").fill("Audit correction test");
    await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByText(/Contra-entry reversal posted/i).waitFor({ state: "visible" });

    // ?empty=1 & ?error=1
    await page.goto(`${baseUrl}/admin/ledgers?empty=1`, { waitUntil: "networkidle" });
    await page.getByText(/No matching transactions/i).waitFor({ state: "visible" });
    await page.goto(`${baseUrl}/admin/ledgers?error=1`, { waitUntil: "networkidle" });
    await page.getByText(/Unable to load Master Transaction Register/i).waitFor({ state: "visible" });

    // 2. HQ-05 Katha-to-Katha Peer Transfer Desk (/admin/ledgers/peer-transfer)
    await page.goto(`${baseUrl}/admin/ledgers/peer-transfer`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /HQ-05/i }).waitFor({ state: "visible" });
    await assertNoHorizontalOverflow(page, "HQ-05 1366x768");
    await assertNoOtpText(page, "HQ-05");

    const amtInput = page.getByLabel(/Amount/i).first();
    await amtInput.fill("100");
    await page.getByRole("button", { name: /Review Peer Transfer/i }).click();
    await page.getByRole("button", { name: /Proceed to HQ PIN/i }).click();
    await enterPin(page, "1234");
    await page.getByText(/Katha-to-Katha transfer completed/i).waitFor({ state: "visible" });
    await page.keyboard.press("Escape");

    await page.goto(`${baseUrl}/admin/ledgers/peer-transfer?empty=1`, { waitUntil: "networkidle" });
    await page.getByText(/No peer transfers/i).waitFor({ state: "visible" });
    await page.goto(`${baseUrl}/admin/ledgers/peer-transfer?error=1`, { waitUntil: "networkidle" });
    await page.getByText(/Unable to load Katha-to-Katha Peer Desk/i).waitFor({ state: "visible" });

    // 3. HQ-06 Customer Katha Statement Generator (/admin/ledgers/statements)
    await page.goto(`${baseUrl}/admin/ledgers/statements`, { waitUntil: "networkidle" });
    await page.getByTestId("hq06-opening").waitFor({ state: "visible" });
    await assertNoHorizontalOverflow(page, "HQ-06 1366x768");
    await assertNoOtpText(page, "HQ-06");

    await page.getByRole("button", { name: /Print A4/i }).click();
    await page.getByRole("dialog").waitFor({ state: "visible" });
    await page.keyboard.press("Escape");

    await page.goto(`${baseUrl}/admin/ledgers/statements?empty=1`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: /HQ-06/i }).waitFor({ state: "visible" });
    await page.goto(`${baseUrl}/admin/ledgers/statements?error=1`, { waitUntil: "networkidle" });
    await page.getByText(/Unable to generate HQ customer statement/i).waitFor({ state: "visible" });

    // 4. HQ-07 Hawala Instruction Register & Multi-Leg Wizard (/admin/transfers)
    await page.goto(`${baseUrl}/admin/transfers`, { waitUntil: "networkidle" });
    await page.getByTestId("hq-transfers-page").waitFor({ state: "visible" });
    await assertNoHorizontalOverflow(page, "HQ-07 1366x768");
    await assertNoOtpText(page, "HQ-07");

    await page.getByTestId("hq-new-hawala-btn").click();
    await page.locator("#hw-origin-branch").waitFor({ state: "visible" });
    await page.locator("#hw-src-amt").fill("250");
    await page.getByRole("button", { name: /^Next$/i }).click();
    await page.locator("#hw-ben-name").fill("HQ Test Beneficiary");
    await page.locator("#hw-ben-dest").fill("Lahore");
    await page.getByRole("button", { name: /^Next$/i }).click();
    await page.getByRole("button", { name: /Confirm Transfer/i }).click();
    await enterPin(page, "1234");
    await page.getByTestId("hawala-pickup-code").waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Done \(Skip Receipt\)/i }).click();

    await page.getByRole("button", { name: /Timeline & Legs/i }).first().click();
    await page.getByText(/Instruction Timeline/i).waitFor({ state: "visible" });
    await page.keyboard.press("Escape");

    await page.goto(`${baseUrl}/admin/transfers?empty=1`, { waitUntil: "networkidle" });
    await page.getByTestId("hq-transfers-page").waitFor({ state: "visible" });
    await page.goto(`${baseUrl}/admin/transfers?error=1`, { waitUntil: "networkidle" });
    await page.getByRole("alert").waitFor({ state: "visible" });

    // 5. HQ-08 Beneficiary Payout Queue, Commitments & Recall Console (/admin/transfers/queue)
    await page.goto(`${baseUrl}/admin/transfers/queue`, { waitUntil: "networkidle" });
    await page.getByTestId("hq-transfers-queue-page").waitFor({ state: "visible" });
    await assertNoHorizontalOverflow(page, "HQ-08 1366x768");
    await assertNoOtpText(page, "HQ-08");

    const payOutBtns = await page.getByRole("button", { name: /^Pay Out$/i }).count();
    assert.equal(payOutBtns, 0, "HQ-08 must not render Pay Out buttons");

    const tabLabels = [
      /Due Today/i,
      /Upcoming Scheduled/i,
      /Promised Tranches/i,
      /Future Commitments/i,
      /Overdue/i,
      /Hybrid Splits/i,
      /Failed \/ Recovery/i,
      /Ready Now/i,
    ];
    for (const label of tabLabels) {
      await page.getByRole("tab", { name: label }).click();
    }

    await page.getByTestId("hq-recall-btn").click();
    await page.getByRole("dialog").waitFor({ state: "visible" });
    await page.keyboard.press("Escape");

    await page.goto(`${baseUrl}/admin/transfers/queue?empty=1`, { waitUntil: "networkidle" });
    await page.getByTestId("hq-transfers-queue-page").waitFor({ state: "visible" });
    await page.goto(`${baseUrl}/admin/transfers/queue?error=1`, { waitUntil: "networkidle" });
    await page.getByRole("alert").waitFor({ state: "visible" });

    // 6. 1024x768 viewport check across all 5 routes
    await page.setViewportSize({ width: 1024, height: 768 });
    for (const route of [
      "/admin/ledgers",
      "/admin/ledgers/peer-transfer",
      "/admin/ledgers/statements",
      "/admin/transfers",
      "/admin/transfers/queue",
    ]) {
      await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
      await assertNoHorizontalOverflow(page, `${route} 1024x768`);
    }

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join(" | ")}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join(" | ")}`);
    assert.equal(failedRequests.length, 0, `Failed requests: ${failedRequests.join(" | ")}`);

    console.log("PHASE 8B VERIFY: ALL CHECKS PASSED");
  } finally {
    if (browser) await browser.close();
    killProcessTree(server);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

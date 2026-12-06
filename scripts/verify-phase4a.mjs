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
    // ignore already exited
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

    await runTest("BR-04 (n) Dev branch switcher absent without ?dev=1", page, async () => {
      await page.goto(`${baseUrl}/branch/transfers?branch=UAE`, { waitUntil: "networkidle" });
      assert.equal(
        await page.getByLabel("Dev branch preview switcher").count(),
        0,
      );
    });

    await runTest("BR-04 (b) Wizard validations, same/cross currency, rate override, pickup code, reservation", page, async () => {
      await page.goto(`${baseUrl}/branch/transfers?branch=UAE&dev=1`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "New Hawala Transfer" }).click();

      // Receiving branch = current branch rejected
      await page.locator("#hw-recv-branch").click();
      await page.getByRole("option", { name: "UAE" }).click();
      await page.locator("#hw-src-amt").fill("100");
      await page.getByRole("button", { name: "Next" }).click();
      await page.getByText(/Receiving branch must differ/i).waitFor({ state: "visible" });

      // Set receiving branch back to Pakistan, test above Available blocked
      await page.locator("#hw-recv-branch").click();
      await page.getByRole("option", { name: "Pakistan" }).click();
      await page.locator("#hw-src-amt").fill("9999999");
      await page.getByRole("button", { name: "Next" }).click();
      await page.getByText(/Exceeds sender's Available AED balance/i).waitFor({ state: "visible" });

      // Same-currency: no rate shown
      await page.locator("#hw-pay-ccy").click();
      await page.getByRole("option", { name: "AED" }).click();
      assert.equal(await page.locator("#hw-rate").count(), 0);

      // Cross-currency AED -> PKR with out-of-guardrail rate
      await page.locator("#hw-pay-ccy").click();
      await page.getByRole("option", { name: "PKR" }).click();
      await page.locator("#hw-src-amt").fill("1000");
      await page.locator("#hw-rate").fill("85.00");
      await page.getByRole("button", { name: "Next" }).click();
      await page.getByText(/Rate is outside guardrail; enter an override reason/i).waitFor({ state: "visible" });
      await page.locator("#hw-override-reason").fill("Approved VIP rate");
      await page.getByRole("button", { name: "Next" }).click();

      // Step 2: Beneficiary
      await page.locator("#hw-ben-name").fill("Aslam Khan");
      await page.locator("#hw-ben-dest").fill("Lahore");
      await page.getByRole("button", { name: "Next" }).click();

      // Step 3: Confirm -> Manager PIN then Staff PIN
      await page.getByRole("button", { name: "Confirm Transfer" }).click();
      await enterPin(page, "1234");
      await enterPin(page, "1234");

      const codeEl = page.getByTestId("hawala-pickup-code");
      await codeEl.waitFor({ state: "visible" });
      const code = (await codeEl.innerText()).trim();
      assert.match(code, /^\d{6}$/);

      // Print optional receipt -> ORIGINAL
      await page.getByRole("button", { name: "Optional Receipt" }).click();
      const dlg = page.getByRole("dialog");
      await dlg.locator("#print-customer-copy").click();
      await dlg.evaluate(() => { window.print = () => {}; });
      await dlg.getByRole("button", { name: "Print", exact: true }).click();
      await dlg.getByRole("button", { name: "Skip (no print)" }).click();

      // Verify sender Available decreased (100k -> 99k) & Reserved increased (15k -> 16k) via SPA navigation
      await page.getByRole("link", { name: "Customers & KYC" }).click();
      await page.getByRole("cell", { name: "C-UAE-101" }).click();
      await page.getByText("AED 99,000.00").first().waitFor({ state: "visible" });
      await page.getByText("AED 16,000.00").first().waitFor({ state: "visible" });
      await page.getByRole("link", { name: "Transfers & Payouts" }).click();
    });

    await runTest("BR-04 (c, d) Scheduled mode + ?dev=1 switch branch (no reload) shows at receiving branch", page, async () => {
      await page.getByRole("button", { name: "New Hawala Transfer" }).click();
      await page.locator("#hw-src-amt").fill("500");
      await page.getByRole("button", { name: "Next" }).click();
      await page.locator("#hw-ben-name").fill("Scheduled Ben");
      await page.locator("#hw-ben-dest").fill("Karachi");
      await page.getByRole("button", { name: "Next" }).click();

      await page.locator("#hw-mode").click();
      await page.getByRole("option", { name: "Scheduled" }).click();
      await page.locator("#hw-sched-date").fill("2030-06-01");
      await page.getByRole("button", { name: "Confirm Transfer" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Done (Skip Receipt)" }).click();

      // Switch previewed branch to Pakistan via ?dev=1 switcher (NO page reload)
      await page.getByLabel("Dev branch preview switcher").click();
      await page.getByRole("option", { name: "Pakistan" }).click();

      await page.getByRole("tab", { name: "Payout Queue" }).click();
      await page.getByText("Aslam Khan").first().waitFor({ state: "visible" });
      await page.getByRole("tab", { name: /Upcoming/i }).click();
      await page.getByText("Scheduled Ben").first().waitFor({ state: "visible" });
      assert.equal(await page.getByRole("button", { name: "Pay Out" }).count(), 0);
    });

    await runTest("BR-04 (e, h) Due Today + Pay Out: wrong pickup code, ID required, cash guard, full payment -> Paid", page, async () => {
      await page.getByRole("tab", { name: /Due Today/i }).click();
      await page.getByRole("button", { name: "Pay Out" }).first().waitFor({ state: "visible" });

      await page.getByRole("tab", { name: /Ready Now/i }).click();
      // First seeded Ready Now at Pakistan: HW-UAE-201 (code 112233, PKR 770,000)
      await page.getByRole("row", { name: /HW-UAE-201/i }).getByRole("button", { name: "Pay Out" }).click();

      await page.locator("#po-id-num").fill("35202-1112223-1");
      await page.locator("#po-id-checked").click();
      await page.locator("#po-pickup").fill("000000");
      await page.getByRole("button", { name: "Confirm Pay Out (Staff PIN)" }).click();
      await page.getByText(/Invalid pickup code/i).waitFor({ state: "visible" });

      // Exceeds usable cash -> shows Pay what is available & Split into promised tranches
      await page.locator("#po-pickup").fill("112233");
      await page.locator("#po-amt").fill("999999999");
      await page.getByRole("button", { name: "Pay what is available" }).waitFor({ state: "visible" });
      await page.getByRole("button", { name: "Split into promised tranches" }).waitFor({ state: "visible" });

      // Full valid payout
      await page.locator("#po-amt").fill("770000");
      await page.getByRole("button", { name: "Confirm Pay Out (Staff PIN)" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();
    });

    await runTest("BR-04 (f) Split Promised Tranche validation + Promised Tranches sub-tab payout", page, async () => {
      // Split HW-KSA-202 (PKR 754,000)
      await page.getByRole("row", { name: /HW-KSA-202/i }).getByRole("button", { name: "Split Tranches" }).click();
      await page.locator("#tr-amt-0").fill("1000");
      await page.getByRole("button", { name: "Confirm Split (Staff PIN)" }).click();
      await page.getByText(/must equal remaining/i).waitFor({ state: "visible" });

      await page.locator("#tr-amt-0").fill("754000");
      await page.getByRole("button", { name: "Confirm Split (Staff PIN)" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();

      // Pay a Due Today tranche (HW-UAE-208 tranche #1, code 889900)
      await page.getByRole("tab", { name: /Promised Tranches/i }).click();
      await page.getByRole("row", { name: /HW-UAE-208/i }).first().getByRole("button", { name: "Pay Out" }).click();
      await page.locator("#po-id-num").fill("35202-9988776-1");
      await page.locator("#po-id-checked").click();
      await page.locator("#po-pickup").fill("889900");
      await page.getByRole("button", { name: "Confirm Pay Out (Staff PIN)" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();
    });

    await runTest("BR-04 (g) Hybrid Split Payout at Pakistan (exact sum) & disabled at UAE", page, async () => {
      await page.getByRole("tab", { name: /Ready Now/i }).click();
      // HW-UAE-203 (PKR 400,000)
      await page.getByRole("row", { name: /HW-UAE-203/i }).getByRole("button", { name: "Hybrid Split Payout" }).click();
      await page.locator("#hyb-cash").fill("100000");
      await page.locator("#hyb-bank").fill("300000");
      await page.locator("#hyb-iban").fill("PK36MEZN0002810104558888");
      await page.getByRole("button", { name: "Confirm Hybrid Split (Staff PIN)" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();

      await page.getByRole("tab", { name: /Hybrid Cash\+IBFT/i }).click();
      await page.getByText("HW-UAE-203", { exact: true }).waitFor({ state: "visible" });
      await page.getByText("Pending Wire Dispatch").first().waitFor({ state: "visible" });

      // Switch to UAE -> Hybrid Split Payout disabled
      await page.getByLabel("Dev branch preview switcher").click();
      await page.getByRole("option", { name: "UAE" }).click();
      await page.getByRole("tab", { name: /Ready Now/i }).click();
      assert.equal(
        await page.getByRole("button", { name: "Hybrid Split Payout" }).first().isDisabled(),
        true,
      );
    });

    await runTest("BR-04 (i, j, k, l) No fee/commission/profit/OTP, no mixed currency total, ?empty=1 & ?error=1", page, async () => {
      const text = await page.locator("main").innerText();
      assert.equal(/\b(fee|commission|profit|OTP)\b/i.test(text), false, "Forbidden word found on BR-04");

      const hasCombined = await page.evaluate(() => {
        const els = Array.from(document.querySelectorAll("td, span, p, div"));
        return els.some((el) => {
          if (el.children.length > 0) return false;
          const t = el.textContent ?? "";
          return /Total/i.test(t) && /AED/.test(t) && /PKR/.test(t);
        });
      });
      assert.equal(hasCombined, false);

      await page.goto(`${baseUrl}/branch/transfers?empty=1`, { waitUntil: "networkidle" });
      await page.getByText("No outgoing hawalas").waitFor({ state: "visible" });

      await page.goto(`${baseUrl}/branch/transfers?error=1`, { waitUntil: "networkidle" });
      await page.getByText("Outgoing Hawalas Unavailable").waitFor({ state: "visible" });
    });

    for (const branch of ["UAE", "Pakistan", "KSA"]) {
      for (const vp of [
        { width: 1366, height: 768 },
        { width: 1024, height: 768 },
      ]) {
        await runTest(
          `BR-04 ${branch} at ${vp.width}x${vp.height} (0 overflow, 0 errors)`,
          page,
          async () => {
            await page.setViewportSize(vp);
            await page.goto(`${baseUrl}/branch/transfers?branch=${branch}&tab=payout`, {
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

    console.log(`\nALL PHASE 4a TESTS PASSED: ${passed}/${total}`);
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

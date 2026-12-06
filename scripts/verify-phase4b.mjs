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
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, `fail-4b-${slug}.png`) });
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

    // (l) Dev HQ controls absent without ?dev=1
    await runTest("BR-04 (l) Dev HQ controls absent without ?dev=1 on Recalls tab", page, async () => {
      await page.goto(`${baseUrl}/branch/transfers?branch=UAE&tab=recalls`, { waitUntil: "networkidle" });
      await page.getByText("RC-UAE-401").waitFor({ state: "visible" });
      assert.equal(await page.getByRole("button", { name: "Simulate HQ approve" }).count(), 0);
      assert.equal(await page.getByRole("button", { name: "Simulate HQ reject" }).count(), 0);
    });

    // (a) Part A gaps: Cash at Counter + Scheduled FX Mode + Katha reservation
    await runTest("BR-04 (a) Part A: Cash at Counter creates register row & leaves pocket unchanged; Katha reserves; Scheduled FX mode", page, async () => {
      await page.goto(`${baseUrl}/branch/transfers?branch=UAE&dev=1&tab=create`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "New Hawala Transfer" }).click();

      // Cash at Counter funding
      await page.locator("#hw-funding").click();
      await page.getByRole("option", { name: "Cash at Counter" }).click();
      await page.locator("#hw-src-amt").fill("2500");
      await page.getByRole("button", { name: "Next" }).click();
      await page.locator("#hw-ben-name").fill("Cash Funded Ben");
      await page.locator("#hw-ben-dest").fill("Lahore");
      await page.getByRole("button", { name: "Next" }).click();

      // Check Case 20 Scheduled FX mode option appears for Scheduled cross-currency
      await page.locator("#hw-mode").click();
      await page.getByRole("option", { name: "Scheduled" }).click();
      await page.locator("#hw-sched-fx").waitFor({ state: "visible" });
      await page.locator("#hw-sched-fx").click();
      await page.getByRole("option", { name: "Unconverted Native Holding" }).click();
      await page.getByText("Priced at payout time (Unconverted)").waitFor({ state: "visible" });

      // Switch back to Immediate to keep payout queue simple
      await page.locator("#hw-mode").click();
      await page.getByRole("option", { name: "Immediate" }).click();
      await page.getByRole("button", { name: "Confirm Transfer" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Done (Skip Receipt)" }).click();

      // Check C-UAE-101 pocket unchanged (AED 100,000.00 avail, AED 15,000.00 reserved)
      await page.getByRole("link", { name: "Customers & KYC" }).click();
      await page.getByRole("cell", { name: "C-UAE-101" }).click();
      await page.getByText("AED 100,000.00").first().waitFor({ state: "visible" });
      await page.getByText("AED 15,000.00").first().waitFor({ state: "visible" });

      // Check Hawala Cash Funding row in Counter Transactions & Katha
      await page.getByRole("link", { name: "Counter Transactions & Katha" }).click();
      await page.getByText("Hawala Cash Funding").first().waitFor({ state: "visible" });

      // Katha-funded hawala still reserves pocket
      await page.getByRole("link", { name: "Transfers & Payouts" }).click();
      await page.getByRole("button", { name: "New Hawala Transfer" }).click();
      await page.locator("#hw-src-amt").fill("1000");
      await page.getByRole("button", { name: "Next" }).click();
      await page.locator("#hw-ben-name").fill("Katha Funded Ben");
      await page.locator("#hw-ben-dest").fill("Karachi");
      await page.getByRole("button", { name: "Next" }).click();
      await page.getByRole("button", { name: "Confirm Transfer" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Done (Skip Receipt)" }).click();

      await page.getByRole("link", { name: "Customers & KYC" }).click();
      await page.getByRole("cell", { name: "C-UAE-101" }).click();
      await page.getByText("AED 99,000.00").first().waitFor({ state: "visible" });
      await page.getByText("AED 16,000.00").first().waitFor({ state: "visible" });
      await page.getByRole("link", { name: "Transfers & Payouts" }).click();
    });

    // (e) Recalls: partial > remainder blocked; same-branch recall restores pocket; cross-branch Pending HQ + dev approve/reject
    await runTest("BR-04 (e) Recalls: validation, local Katha recall restores Available, cross-branch HQ resolve", page, async () => {
      await page.getByRole("tab", { name: "Recalls & Partial Recovery" }).click();

      // Partial > unpaid remainder blocked
      await page.getByRole("button", { name: "Recall / Recovery Request" }).click();
      await page.locator("#rc-hawala").click();
      await page.getByRole("option", { name: /HW-UAE-199/i }).click();
      await page.locator("#rc-type").click();
      await page.getByRole("option", { name: /Partial Recovery/i }).click();
      await page.locator("#rc-partial-amt").fill("99999");
      await page.locator("#rc-reason").fill("Test over recovery");
      await page.getByRole("button", { name: "Submit Recall (Manager PIN)" }).click();
      await page.getByText(/exceeds unpaid remainder/i).waitFor({ state: "visible" });

      // Same-branch local full recall of HW-UAE-199 (AED 5,000) -> restores C-UAE-101 Available 99,000 -> 104,000, Reserved 16,000 -> 11,000
      await page.locator("#rc-type").click();
      await page.getByRole("option", { name: /Full Recall/i }).click();
      await page.locator("#rc-reason").fill("Sender cancelled local instruction");
      await page.getByRole("button", { name: "Submit Recall (Manager PIN)" }).click();
      await enterPin(page, "1234");
      await page.getByText("Sender cancelled local instruction").waitFor({ state: "visible" });

      await page.getByRole("link", { name: "Customers & KYC" }).click();
      await page.getByRole("cell", { name: "C-UAE-101" }).click();
      await page.getByText("AED 104,000.00").first().waitFor({ state: "visible" });
      await page.getByText("AED 11,000.00").first().waitFor({ state: "visible" });

      // Cross-branch recall -> Pending HQ approval -> Simulate HQ approve
      await page.getByRole("link", { name: "Transfers & Payouts" }).click();
      await page.getByRole("tab", { name: "Recalls & Partial Recovery" }).click();
      const row = page.getByRole("row", { name: /RC-UAE-401/i });
      await row.getByRole("button", { name: "Simulate HQ approve" }).click();
      await page.getByRole("row", { name: /RC-UAE-401/i }).getByText("Cancelled & Refunded").waitFor({ state: "visible" });
    });

    // (b, c, d) Manual Bank Wire Queue at Pakistan (via ?dev=1 switcher)
    await runTest("BR-04 (b, c, d) Wire dispatch, statement match completes hybrid hawala, bounce -> re-send & refund", page, async () => {
      await page.getByLabel("Dev branch preview switcher").click();
      await page.getByRole("option", { name: "Pakistan" }).click();
      await page.getByRole("tab", { name: "Manual Bank Wire Queue" }).click();

      // (b) WR-1001 (HW-UAE-209, PKR 1,200,000) Pending Wire Dispatch
      await page.getByRole("row", { name: /WR-1001/i }).getByRole("button", { name: "Enter Bank Reference & Fee" }).click();
      await page.locator("#wr-bank").click();
      const bankOpts = await page.getByRole("option").allTextContents();
      assert.ok(bankOpts.every((t) => t.includes("PKR")), "Only PKR branch bank accounts allowed");
      await page.getByRole("option").first().click();

      // Missing manual reference blocked
      await page.getByRole("button", { name: "Confirm Dispatch (Manager PIN)" }).click();
      await page.getByText(/Manual bank reference is required/i).waitFor({ state: "visible" });

      // Amount + fee > usable bank balance blocked
      await page.locator("#wr-manual-ref").fill("IBFT-MZN-10001");
      await page.locator("#wr-bank-fee").fill("9000000");
      await page.getByRole("button", { name: "Confirm Dispatch (Manager PIN)" }).click();
      await page.getByText(/exceeds Usable Bank Balance/i).waitFor({ state: "visible" });

      // Valid dispatch with fee 150
      await page.locator("#wr-bank-fee").fill("150");
      await page.getByRole("button", { name: "Confirm Dispatch (Manager PIN)" }).click();
      await enterPin(page, "1234");
      await page.getByRole("row", { name: /WR-1001/i }).getByText("Dispatched").waitFor({ state: "visible" });
      await page.getByRole("row", { name: /WR-1001/i }).getByText("PKR 150.00").waitFor({ state: "visible" });

      // (c) Statement Match on WR-1001 -> Statement Matched & HW-UAE-209 becomes Paid
      await page.getByRole("row", { name: /WR-1001/i }).getByRole("button", { name: "Statement Match / Bounce" }).click();
      await page.getByRole("button", { name: "Save Statement Action" }).click();
      await page.getByRole("row", { name: /WR-1001/i }).getByText("Statement Matched").waitFor({ state: "visible" });

      await page.getByRole("tab", { name: "Payout Queue" }).click();
      await page.getByRole("tab", { name: /Hybrid Cash\+IBFT/i }).click();
      await page.getByRole("row", { name: /HW-UAE-209/i }).getByText("Paid").waitFor({ state: "visible" });

      // (d) Bounce WR-1002 -> Returned by Bank -> Re-send creates new Pending Wire Dispatch
      await page.getByRole("tab", { name: "Manual Bank Wire Queue" }).click();
      await page.getByRole("row", { name: /WR-1002/i }).getByRole("button", { name: "Statement Match / Bounce" }).click();
      await page.locator("#wr-disp-action").click();
      await page.getByRole("option", { name: "Bank returned the wire" }).click();
      await page.locator("#wr-bounce-reason").fill("IBAN mismatch test");
      await page.getByRole("button", { name: "Save Statement Action" }).click();
      await page.getByRole("row", { name: /WR-1002/i }).getByText("Returned by Bank — Action Required").waitFor({ state: "visible" });

      await page.getByRole("row", { name: /WR-1002/i }).getByRole("button", { name: "Handle Return" }).click();
      await page.locator("#wr-corr-iban").fill("PK36MEZN0002810104559999");
      await page.getByRole("button", { name: "Confirm Resolution (Manager PIN)" }).click();
      await enterPin(page, "1234");
      await page.getByRole("row", { name: /WR-1002/i }).getByText("Re-sent").waitFor({ state: "visible" });
      await page.getByText("Pending Wire Dispatch").first().waitFor({ state: "visible" });

      // Refund WR-1004 -> Refunded to Customer
      await page.getByRole("row", { name: /WR-1004/i }).getByRole("button", { name: "Handle Return" }).click();
      await page.locator("#wr-ret-action").click();
      await page.getByRole("option", { name: "Refund to customer" }).click();
      await page.locator("#wr-refund-reason").fill("Customer requested refund");
      await page.getByRole("button", { name: "Confirm Resolution (Manager PIN)" }).click();
      await enterPin(page, "1234");
      await page.getByRole("row", { name: /WR-1004/i }).getByText("Refunded to Customer").waitFor({ state: "visible" });
    });

    // (f, g, h, i) Future Commitments & Sourcing at Pakistan
    await runTest("BR-04 (f, g, h, i) Future Commitments: provisional quote, sourcing, partial delivery, advance allocation, delay & cancel", page, async () => {
      await page.getByRole("tab", { name: "Future Commitments & Sourcing" }).click();
      await page.getByText(/OD-09/i).first().waitFor({ state: "visible" });
      await page.getByText("Provisional — not a locked rate").first().waitFor({ state: "visible" });

      // (f) Create new commitment with advance & Confirm (Manager PIN)
      await page.getByRole("button", { name: "New Future Currency Commitment" }).click();
      await page.locator("#fc-req-amt").fill("5000");
      await page.locator("#fc-init-status").click();
      await page.getByRole("option", { name: /Confirmed Commitment/i }).click();
      await page.locator("#fc-advance").fill("50000");
      await page.getByRole("button", { name: /Confirm Commitment \(Manager PIN\)/i }).click();
      await enterPin(page, "1234");
      await page.getByText("Confirmed Commitment (Sourcing In Progress)").first().waitFor({ state: "visible" });

      // (g) Sourcing receipt on FC-PAK-4401 -> Available for Delivery
      await page.getByRole("row", { name: /FC-PAK-4401/i }).getByRole("button", { name: "Confirm / Update" }).click();
      await page.locator("#fc-action").click();
      await page.getByRole("option", { name: "Confirm sourcing receipt" }).click();
      await page.locator("#fc-src-amt").fill("6000");
      await page.getByRole("button", { name: "Confirm Action" }).click();
      await enterPin(page, "1234");
      await page.getByRole("row", { name: /FC-PAK-4401/i }).getByText("Available for Delivery (ReservedForFutureCommitment)").waitFor({ state: "visible" });

      // Delivery above available blocked; out-of-guardrail needs Manager PIN & reason; partial delivery -> Partially Delivered
      await page.getByRole("row", { name: /FC-PAK-4401/i }).getByRole("button", { name: "Confirm / Update" }).click();
      await page.locator("#fc-action").click();
      await page.getByRole("option", { name: "Deliver" }).click();
      await page.locator("#fc-del-amt").fill("9000");
      await page.getByRole("button", { name: "Confirm Action" }).click();
      await page.getByText(/Exceeds Available for Delivery/i).waitFor({ state: "visible" });

      await page.locator("#fc-del-amt").fill("2500");
      await page.locator("#fc-del-rate").fill("90.00");
      await page.getByRole("button", { name: "Confirm Action" }).click();
      await page.getByText(/override reason required/i).waitFor({ state: "visible" });
      await page.locator("#fc-del-override").fill("Market volatility");
      await page.getByRole("button", { name: "Confirm Action" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();
      await page.getByRole("row", { name: /FC-PAK-4401/i }).getByText("Partially Delivered").waitFor({ state: "visible" });
      await page.getByRole("row", { name: /FC-PAK-4401/i }).getByText("AED 2,500.00").waitFor({ state: "visible" });

      // (h) Partial advance allocation on FC-PAK-4402 (PKR 150,000 advance -> allocate 40,000 -> Alloc: 40000.00)
      await page.getByRole("row", { name: /FC-PAK-4402/i }).getByRole("button", { name: "Confirm / Update" }).click();
      await page.locator("#fc-action").click();
      await page.getByRole("option", { name: "Deliver" }).click();
      await page.locator("#fc-del-amt").fill("2000");
      await page.locator("#fc-alloc-adv").fill("40000");
      await page.getByRole("button", { name: "Confirm Action" }).click();
      await enterPin(page, "1234");
      await page.getByRole("button", { name: "Skip (no print)" }).click();
      await page.getByRole("row", { name: /FC-PAK-4402/i }).getByText(/Alloc: 40000\.00/).waitFor({ state: "visible" });

      // (i) Mark Delayed on FC-PAK-4405 & Cancel & Refund on FC-PAK-4402
      await page.getByRole("row", { name: /FC-PAK-4405/i }).getByRole("button", { name: "Confirm / Update" }).click();
      await page.locator("#fc-action").click();
      await page.getByRole("option", { name: "Mark Delayed" }).click();
      await page.locator("#fc-delay-reason").fill("Courier delayed");
      await page.getByRole("button", { name: "Confirm Action" }).click();
      await enterPin(page, "1234");
      await page.getByRole("row", { name: /FC-PAK-4405/i }).getByText("Delayed").waitFor({ state: "visible" });

      await page.getByRole("row", { name: /FC-PAK-4402/i }).getByRole("button", { name: "Confirm / Update" }).click();
      await page.locator("#fc-action").click();
      await page.getByRole("option", { name: "Cancel & Refund Advance" }).click();
      await page.locator("#fc-cancel-reason").fill("Customer cancelled");
      await page.getByRole("button", { name: "Confirm Action" }).click();
      await enterPin(page, "1234");
      await page.getByRole("row", { name: /FC-PAK-4402/i }).getByText("Cancelled & Refunded").waitFor({ state: "visible" });
    });

    // (j, k) Forbidden words & cross-currency check
    await runTest("BR-04 (j, k) No commission/profit/margin/WAC/OTP & no mixed-currency totals", page, async () => {
      const mainText = await page.locator("main").innerText();
      for (const word of ["commission", "profit", "margin", "WAC", "OTP"]) {
        assert.ok(
          !new RegExp(`\\b${word}\\b`, "i").test(mainText),
          `Forbidden word "${word}" found on /branch/transfers`,
        );
      }
      const mixedTotal = await page.evaluate(() => {
        const els = Array.from(document.querySelectorAll("main span, main p, main td, main div"));
        return els.some((el) => {
          if (el.children.length > 0) return false;
          const t = el.textContent || "";
          return (t.includes("AED") && t.includes("PKR") && t.includes("+")) || (t.includes("Total:") && t.includes("AED") && t.includes("SAR"));
        });
      });
      assert.equal(mixedTotal, false);
    });

    // (m) ?empty=1 and ?error=1 on the three new tabs
    await runTest("BR-04 (m) ?empty=1 and ?error=1 on commitments, wires, and recalls tabs", page, async () => {
      for (const tab of ["commitments", "wires", "recalls"]) {
        await page.goto(`${baseUrl}/branch/transfers?branch=UAE&tab=${tab}&empty=1`, { waitUntil: "networkidle" });
        await page.getByText(/No (future commitments|bank wires|recall requests)/i).waitFor({ state: "visible" });

        await page.goto(`${baseUrl}/branch/transfers?branch=UAE&tab=${tab}&error=1`, { waitUntil: "networkidle" });
        await page.getByText(/Unable to load/i).waitFor({ state: "visible" });
      }
    });

    // (n) UAE, Pakistan, KSA at 1366x768 & 1024x768 for all 5 tabs
    for (const branch of ["UAE", "Pakistan", "KSA"]) {
      for (const vp of [{ width: 1366, height: 768 }, { width: 1024, height: 768 }]) {
        await page.setViewportSize(vp);
        await runTest(`BR-04 ${branch} all 5 tabs at ${vp.width}x${vp.height}`, page, async () => {
          for (const tab of ["create", "payout", "commitments", "wires", "recalls"]) {
            await page.goto(`${baseUrl}/branch/transfers?branch=${branch}&tab=${tab}`, { waitUntil: "networkidle" });
            await page.waitForTimeout(450);
            const overflow = await page.evaluate(
              () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
            );
            assert.equal(overflow, false, `Horizontal overflow at ${branch} tab=${tab} ${vp.width}x${vp.height}`);
          }
        });
      }
    }

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join("; ")}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join("; ")}`);
    assert.equal(externalRequests.length, 0, `External requests: ${externalRequests.join("; ")}`);

    console.log(`\nALL PHASE 4b TESTS PASSED: ${passed}/${passed + failed}`);
    console.log(`Console errors: ${consoleErrors.length}, Page errors: ${pageErrors.length}, External requests: ${externalRequests.length}`);
  } finally {
    await browser?.close();
    killProcessTree(previewProc);
  }
}

main().catch((err) => {
  console.error("Phase 4b verification failed:", err);
  process.exit(1);
});

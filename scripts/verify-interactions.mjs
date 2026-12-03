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

async function waitForServer(url, timeoutMs = 15000) {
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

async function main() {
  const port = await getFreePort();
  const baseUrl = `http://localhost:${port}`;
  console.log(`Starting preview server on ${baseUrl}...`);

  const previewProc = spawn(
    "npm",
    ["run", "preview", "--", "--port", String(port), "--strictPort", "--host", "127.0.0.1"],
    { cwd: ROOT, shell: true, stdio: "ignore" },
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
    await waitForServer(`${baseUrl}/branch/dashboard`);
    browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await context.newPage();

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

    /* ---------------- PART A: BR-01 INTERACTIONS ---------------- */

    await runTest("BR-01 Day-Start pending + wrong PIN + PIN 1234", page, async () => {
      await page.goto(`${baseUrl}/branch/dashboard?daystart=pending`, {
        waitUntil: "networkidle",
      });
      await page.getByText("Day-Start Opening Sign-Off pending").waitFor({ state: "visible" });
      await page.getByRole("button", { name: "Complete Day-Start Opening" }).click();

      const pinInput = page.getByPlaceholder("••••");
      await pinInput.waitFor({ state: "visible" });

      // Wrong PIN
      await pinInput.fill("0000");
      await page.getByRole("button", { name: "Authorize" }).click();
      await page.getByText(/Invalid .*PIN/i).waitFor({ state: "visible" });
      assert.equal(await pinInput.isVisible(), true);

      // Correct PIN 1234
      await pinInput.fill("1234");
      await page.getByRole("button", { name: "Authorize" }).click();
      await pinInput.waitFor({ state: "hidden" });
      await page.getByText("Day-Start Opening Sign-Off completed").waitFor({ state: "visible" });
      await page.getByText(/Business day opened/i).waitFor({ state: "visible" });
    });

    await runTest("BR-01 S1 flow card opens drawer with >=1 row and closes", page, async () => {
      await page.goto(`${baseUrl}/branch/dashboard?branch=UAE`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: /Local Incoming AED/i }).click();
      const dialog = page.getByRole("dialog");
      await dialog.waitFor({ state: "visible" });
      const rowCount = await dialog.locator("tbody tr").count();
      assert.ok(rowCount >= 1, `Expected >=1 row in flow drawer, got ${rowCount}`);
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
    });

    await runTest("BR-01 S5 live feed adds exactly 1 item after 22s", page, async () => {
      const feedTable = page.locator("section").filter({ hasText: "Branch Live Activity Feed" }).locator("tbody tr");
      const beforeCount = await feedTable.count();
      await page.waitForTimeout(22_000);
      const afterCount = await feedTable.count();
      assert.equal(
        afterCount,
        beforeCount + 1,
        `Expected live feed count ${beforeCount + 1}, got ${afterCount}`,
      );
    });

    await runTest("BR-01 S5 Copy / Reprint opens COPY / REPRINT and updates Print audit", page, async () => {
      await page.getByRole("button", { name: /Copy \/ Reprint/i }).first().click();
      const dialog = page.getByRole("dialog");
      await dialog.waitFor({ state: "visible" });
      const dialogText = await dialog.innerText();
      assert.ok(dialogText.includes("COPY / REPRINT"), "PrintDialog missing COPY / REPRINT");
      await dialog.getByRole("button", { name: "Close" }).first().click();
      await dialog.waitFor({ state: "hidden" });

      await page.getByRole("button", { name: /Print audit \(1\)/i }).click();
      const popoverText = await page.getByText("In-Memory PrintAuditLog").locator("..").innerText();
      assert.ok(popoverText.includes("COPY / REPRINT"), "Print audit popover missing entry");
      await page.keyboard.press("Escape");
    });

    /* ---------------- PART C: BR-02 INTERACTIONS ---------------- */

    await runTest("BR-02 Manager creates customer with PIN 1234 (wrong PIN fails)", page, async () => {
      await page.goto(`${baseUrl}/branch/customers?role=manager&branch=UAE`, {
        waitUntil: "networkidle",
      });
      await page.getByRole("button", { name: "Add Customer" }).click();
      await page.locator("#cust-fullname").fill("Test Customer Alpha");
      await page.locator("#cust-email").fill("alpha@example.test");
      await page.locator("#cust-contact").fill("+971509998888");
      await page.locator("#cust-id-number").fill("784-1999-1234567-1");
      await page.getByRole("button", { name: "Create Customer" }).click();

      const pinInput = page.getByPlaceholder("••••");
      await pinInput.fill("0000");
      await page.getByRole("button", { name: "Authorize" }).click();
      await page.getByText(/Invalid .*PIN/i).waitFor({ state: "visible" });
      assert.equal(await pinInput.isVisible(), true);

      await pinInput.fill("1234");
      await page.getByRole("button", { name: "Authorize" }).click();
      await pinInput.waitFor({ state: "hidden" });
      await page.getByText(/Customer created\. Activation email queued to alpha@example\.test/i).waitFor({
        state: "visible",
      });
      const summaryText = await page.locator("section").filter({ hasText: "Customer Summary" }).innerText();
      assert.ok(summaryText.includes("Test Customer Alpha"));
      assert.ok(summaryText.includes("Pending Activation"));
    });

    await runTest("BR-02 Counter Teller role restrictions", page, async () => {
      await page.goto(`${baseUrl}/branch/customers?role=teller&branch=UAE&c=C-UAE-103`, {
        waitUntil: "networkidle",
      });
      const addBtn = page.getByRole("button", { name: "Add Customer" });
      assert.equal(await addBtn.isDisabled(), true, "Add Customer should be disabled for Teller");

      await page.getByRole("button", { name: "Quick Action" }).click();
      await page.getByRole("menuitem", { name: "Add New Customer" }).click();
      await page.getByText("Customer accounts are created by the Branch Manager").waitFor({
        state: "visible",
      });
      assert.equal(await page.getByRole("dialog").count(), 0, "Modal should not open for Teller");

      const resendCount = await page.getByRole("button", { name: "Resend activation link" }).count();
      assert.equal(resendCount, 0, "Resend activation link should not appear for Teller");
    });

    await runTest("BR-02 Search by WhatsApp, email, and ID number", page, async () => {
      await page.goto(`${baseUrl}/branch/customers?role=manager&branch=UAE`, {
        waitUntil: "networkidle",
      });
      const searchBox = page.getByLabel("Search customers");

      await searchBox.fill("+971553334403");
      assert.ok((await page.locator("tbody tr").first().innerText()).includes("Tariq Mahmood"));

      await searchBox.fill("accounts@salman-ent.test");
      assert.ok((await page.locator("tbody tr").first().innerText()).includes("Salman Enterprises LLC"));

      await searchBox.fill("2490112233");
      assert.ok((await page.locator("tbody tr").first().innerText()).includes("Noor Al-Fajr Est."));

      await searchBox.fill("");
    });

    await runTest("BR-02 Status filter chips change row count", page, async () => {
      const initialCount = await page.locator("tbody tr").count();
      await page.getByRole("button", { name: "Frozen", exact: true }).click();
      const frozenCount = await page.locator("tbody tr").count();
      assert.ok(frozenCount < initialCount && frozenCount >= 1);
      await page.getByRole("button", { name: "Clear", exact: true }).click();
    });

    await runTest("BR-02 Loan & quota visibility (with vs without facility)", page, async () => {
      await page.goto(`${baseUrl}/branch/customers?branch=UAE&c=C-UAE-101`, {
        waitUntil: "networkidle",
      });
      await page.getByTestId("credit-quota-block").waitFor({ state: "visible" });
      await page.getByText("LN-REC-4201").waitFor({ state: "visible" });

      await page.goto(`${baseUrl}/branch/customers?branch=UAE&c=C-UAE-105`, {
        waitUntil: "networkidle",
      });
      assert.equal(await page.getByTestId("credit-quota-block").count(), 0);
      await page.getByText("No active loans").waitFor({ state: "visible" });
    });

    await runTest("BR-02 Cross-currency rule: no combined AED+PKR+SAR total", page, async () => {
      const hasCombined = await page.evaluate(() => {
        const els = Array.from(document.querySelectorAll("td, span, p, div"));
        return els.some((el) => {
          if (el.children.length > 0) return false;
          const t = el.textContent ?? "";
          return /Total/i.test(t) && /AED/.test(t) && /PKR/.test(t);
        });
      });
      assert.equal(hasCombined, false, "Found combined currency total element");
    });

    await runTest("BR-02 ?empty=1 and ?error=1 variants", page, async () => {
      await page.goto(`${baseUrl}/branch/customers?empty=1`, { waitUntil: "networkidle" });
      await page.getByText("No matching customers").waitFor({ state: "visible" });
      await page.getByText("Select a customer").waitFor({ state: "visible" });

      await page.goto(`${baseUrl}/branch/customers?error=1`, { waitUntil: "networkidle" });
      await page.getByText("Customer Directory Unavailable").waitFor({ state: "visible" });
    });

    for (const branch of ["UAE", "Pakistan", "KSA"]) {
      for (const vp of [
        { width: 1366, height: 768 },
        { width: 1024, height: 768 },
      ]) {
        await runTest(
          `BR-02 ${branch} at ${vp.width}x${vp.height} (0 overflow, 0 errors)`,
          page,
          async () => {
            await page.setViewportSize(vp);
            await page.goto(`${baseUrl}/branch/customers?branch=${branch}`, {
              waitUntil: "networkidle",
            });
            await page.waitForTimeout(450);
            const overflow = await page.evaluate(
              () => document.documentElement.scrollWidth > window.innerWidth,
            );
            assert.equal(overflow, false, `Horizontal overflow on ${branch} ${vp.width}x${vp.height}`);
          },
        );
      }
    }

    assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join("; ")}`);
    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join("; ")}`);
    assert.equal(externalRequests.length, 0, `External requests: ${externalRequests.join(", ")}`);

    console.log(`\nALL INTERACTION TESTS PASSED: ${passed}/${total}`);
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

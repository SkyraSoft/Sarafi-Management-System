import assert from "node:assert/strict";
import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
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
  throw new Error(`Server did not respond within ${timeoutMs}ms at ${url}`);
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

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
};

function startSpaServer(rootDir, mountBase = "/") {
  return new Promise(async (resolve) => {
    const port = await getFreePort();
    const normBase = mountBase.endsWith("/") ? mountBase : `${mountBase}/`;
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || "/").split("?")[0];
      if (!reqPath.startsWith(normBase.slice(0, -1))) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const rel = reqPath.startsWith(normBase) ? reqPath.slice(normBase.length) : "";
      let filePath = path.join(rootDir, rel);
      if (!rel || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(rootDir, "index.html");
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(port, "127.0.0.1", () => {
      resolve({ server, baseUrl: `http://127.0.0.1:${port}${normBase.slice(0, -1)}` });
    });
  });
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
  await gotoRoute(page, `${baseUrl}/my/login`);
  await page.getByLabel("Registered Email").fill("abdullah.mansoor@example.test");
  await page.getByLabel("Password").fill("Password123!");
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.waitForURL(/\/my\/dashboard/);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(150);
}

function countPdfPages(pdfBuffer) {
  const text = pdfBuffer.toString("latin1");
  const matches = text.match(/\/Type\s*\/Page\b(?!s)/g);
  return matches ? matches.length : 0;
}

async function ensurePrintCopyChecked(page) {
  const custBox = page.locator("#print-customer-copy");
  if ((await custBox.count()) > 0 && (await custBox.getAttribute("data-state")) !== "checked") {
    await custBox.click();
    await page.waitForTimeout(100);
  }
}

async function assertPrintSurface(page, name, options = {}) {
  const {
    expectBrand = "Demo Exchange House",
    expectTitlePattern,
    expectWatermark = false,
    forbidPrivacyTerms = true,
    maxPages = null,
  } = options;

  await page.emulateMedia({ media: "print" });
  await page.waitForTimeout(150);

  // Measure visible text in print mode (elements with display:none are excluded by innerText!)
  const visibleText = await page.evaluate(() => document.body.innerText);

  assert.ok(!visibleText.includes("PROTOTYPE — mock data"), `${name}: Prototype banner leaked into print`);
  assert.ok(!visibleText.includes("Quick Action"), `${name}: Quick Action chrome leaked into print`);
  assert.ok(!visibleText.includes("Portal:"), `${name}: Portal switcher leaked into print`);

  if (expectBrand) {
    const dlgTxt = await page.locator("[role='dialog']").first().innerText().catch(() => "(no dialog)");
    assert.ok(visibleText.includes(expectBrand), `${name}: Missing brand "${expectBrand}" in print.\ndlgTxt: ${dlgTxt.slice(0, 300)}\nbodyTail: ${visibleText.slice(-300)}`);
  }
  if (expectTitlePattern) {
    assert.ok(expectTitlePattern.test(visibleText), `${name}: Missing title pattern ${expectTitlePattern} in print`);
  }
  if (expectWatermark) {
    assert.ok(/ORIGINAL|COPY \/ REPRINT/i.test(visibleText), `${name}: Missing ORIGINAL or COPY / REPRINT watermark`);
  }
  if (forbidPrivacyTerms) {
    for (const term of ["Weighted Average Cost", "Gross Profit", "Net Margin", "WAC "]) {
      assert.ok(!visibleText.includes(term), `${name}: Forbidden term "${term}" leaked into branch/customer print`);
    }
  }

  const pdfBuf = await page.pdf({ format: "A4", printBackground: true });
  const pages = countPdfPages(pdfBuf);
  assert.ok(pages >= 1, `${name}: PDF had 0 pages`);
  if (maxPages !== null) {
    assert.ok(pages <= maxPages, `${name}: Expected <= ${maxPages} page(s), got ${pages}`);
  }

  await page.emulateMedia({ media: "screen" });
  console.log(`[print] ${name}: ${pages} page(s) A4 OK`);
  return pages;
}

async function closeAnyDialog(page) {
  for (let i = 0; i < 3; i++) {
    if ((await page.locator("[role='dialog']").count()) === 0) break;
    await page.keyboard.press("Escape");
    await page.waitForTimeout(150);
  }
}

async function main() {
  // ── 1. Landing page, Reset demo data, and 10 A4 Print Surfaces on default dist ──
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const preview = spawn("npm", ["run", "preview", "--", "--host", "127.0.0.1", "--port", String(port)], {
    shell: true,
    stdio: "ignore",
  });

  try {
    await waitForServer(baseUrl);
    const browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...(process.env.TEST_TZ ? { timezoneId: process.env.TEST_TZ } : {}) });
    const page = await context.newPage();

    // 1A. Landing Page (/)
    await gotoRoute(page, `${baseUrl}/`);
    const landingText = await page.evaluate(() => document.body.innerText);
    assert.ok(landingText.includes("Sarafi Management System"), "Landing missing product name");
    assert.ok(landingText.includes("Demo Exchange House"), "Landing missing business name");
    assert.ok(landingText.includes("Prototype — mock data"), "Landing missing prototype label");
    assert.ok(landingText.includes("Branch Portal"), "Landing missing Branch Portal card");
    assert.ok(landingText.includes("MySarafi Customer Portal"), "Landing missing MySarafi card");
    assert.ok(landingText.includes("HQ Portal"), "Landing missing HQ Portal card");
    assert.ok(landingText.includes("1234"), "Landing missing PIN 1234");
    assert.ok(landingText.includes("abdullah.mansoor@example.test"), "Landing missing demo customer email");
    assert.ok(landingText.includes("Password123!"), "Landing missing demo customer password");
    assert.ok((await page.locator("a[href='/dev/demo-guide']").count()) > 0, "Landing missing Demo Guide link");
    assert.ok((await page.locator("a[href='/dev/mailbox']").count()) > 0, "Landing missing Mailbox link");
    console.log("[landing] / verified");

    // 1B. Reset Demo Data via PortalSwitcher
    await gotoRoute(page, `${baseUrl}/branch/ledgers?branch=UAE`);
    await page.getByRole("button", { name: /Portal:\s*Branch/i }).click();
    await page.getByRole("menuitem", { name: /Reset demo data/i }).click();
    await page.getByRole("button", { name: /Reset Demo Data/i }).click();
    await page.waitForURL(/\/branch\/dashboard/);
    console.log("[reset] Reset demo data reloaded to /branch/dashboard");

    // 1C. Print A4 Checks across all 10 surfaces
    // Surface 1: Counter Receipt
    await gotoRoute(page, `${baseUrl}/branch/ledgers?branch=UAE`);
    await page.locator("tbody tr").first().getByRole("button", { name: /Copy \/ Reprint/i }).click();
    await page.waitForSelector("[role='dialog']");
    await ensurePrintCopyChecked(page);
    await assertPrintSurface(page, "1. Counter Receipt", {
      expectTitlePattern: /Receipt/i,
      expectWatermark: true,
      maxPages: 1,
    });
    await closeAnyDialog(page);

    // Surface 2: K2K Voucher (TXN-UAE-1024 is Katha-to-Katha Transfer)
    const k2kRow = page.locator("tbody tr", { hasText: "Katha-to-Katha" }).first();
    await k2kRow.getByRole("button", { name: /Copy \/ Reprint/i }).click();
    await page.waitForSelector("[role='dialog']");
    await ensurePrintCopyChecked(page);
    await assertPrintSurface(page, "2. K2K Voucher", {
      expectTitlePattern: /Katha-to-Katha/i,
      expectWatermark: true,
      maxPages: 1,
    });
    await closeAnyDialog(page);

    // Surface 3: Loan Agreement (BR-03 Active Loans & Dues -> Create & Disburse -> 2 PINs -> Loan Agreement ORIGINAL)
    await page.getByText(/2\. Active Loans & Dues/i).first().click();
    await page.waitForTimeout(200);
    const pendingLoanRow = page.locator("tbody tr", { hasText: "Print pending" }).first();
    if ((await pendingLoanRow.count()) > 0) {
      await pendingLoanRow.getByRole("button", { name: /Details/i }).click();
      await page.waitForTimeout(200);
      await page.getByRole("button", { name: /Print Loan Agreement ORIGINAL/i }).click();
    } else {
      await page.getByRole("button", { name: /Create Loan Receivable/i }).click();
      await page.waitForSelector("[role='dialog']");
      const amtInput = page.locator("[role='dialog'] input[type='number']").first();
      await amtInput.fill("1000");
      await page.locator("[role='dialog']").getByRole("button", { name: /Create & Disburse/i }).click();
      for (let p = 0; p < 2; p++) {
        const pin = page.getByPlaceholder("••••");
        await pin.waitFor({ state: "visible", timeout: 3000 });
        await pin.fill("1234");
        await page.getByRole("button", { name: "Authorize" }).click();
        await page.waitForTimeout(250);
      }
    }
    await page.waitForSelector("[role='dialog']");
    await assertPrintSurface(page, "3. Loan Agreement", {
      expectTitlePattern: /Loan Agreement/i,
      expectWatermark: true,
      maxPages: 1,
    });
    await closeAnyDialog(page);
    await page.keyboard.press("Escape"); // close Sheet drawer if open
    await page.waitForTimeout(150);

    // Surface 4: Hawala Chit (BR-08 Faxes)
    await gotoRoute(page, `${baseUrl}/branch/faxes?branch=UAE`);
    await page.getByRole("button", { name: /Print Chit/i }).first().click();
    await page.waitForSelector("[role='dialog']");
    await assertPrintSurface(page, "4. Hawala Chit", {
      expectTitlePattern: /Hawala Chit/i,
      expectWatermark: true,
      maxPages: 1,
    });
    await closeAnyDialog(page);

    // Surface 5: Closing Pack (BR-06 Closing)
    await gotoRoute(page, `${baseUrl}/branch/closing?branch=UAE`);
    await page.getByRole("button", { name: /Closing Pack/i }).first().click();
    await page.waitForSelector("[role='dialog']");
    await assertPrintSurface(page, "5. Closing Pack", {
      expectTitlePattern: /Closing/i,
      expectWatermark: true,
    });
    await closeAnyDialog(page);

    // Surface 6: Branch Report (BR-10 Reports)
    await gotoRoute(page, `${baseUrl}/branch/reports?branch=UAE`);
    await page.getByRole("button", { name: /Print A4/i }).first().click();
    await page.waitForSelector("[role='dialog']");
    await assertPrintSurface(page, "6. Branch Report", {
      expectTitlePattern: /Operational Cash|Inflows and Outflows|Report/i,
    });
    await closeAnyDialog(page);

    // Surface 7 & 8: Customer Digital Voucher & Customer Statement
    await loginCustomer(page, baseUrl);
    await page.getByRole("link", { name: /Statements/i }).first().click();
    await page.getByRole("button", { name: /Download Digital Voucher/i }).first().waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Download Digital Voucher/i }).first().click();
    await page.waitForSelector("[role='dialog']");
    await assertPrintSurface(page, "7. Customer Digital Voucher", {
      expectTitlePattern: /Voucher/i,
      maxPages: 1,
    });
    await closeAnyDialog(page);

    await page.getByRole("button", { name: /Download Official PDF Statement/i }).click();
    await page.waitForSelector("[role='dialog']");
    await assertPrintSurface(page, "8. Customer Statement", {
      expectTitlePattern: /Statement/i,
    });
    await closeAnyDialog(page);

    // Surface 9: HQ Statement (/admin/ledgers/statements)
    await gotoRoute(page, `${baseUrl}/admin/ledgers/statements`);
    await page.getByRole("button", { name: /Print A4/i }).first().click();
    await page.waitForSelector("[role='dialog']");
    await assertPrintSurface(page, "9. HQ Statement", {
      expectTitlePattern: /Statement|Katha/i,
      forbidPrivacyTerms: false,
    });
    await closeAnyDialog(page);

    // Surface 10: HQ Report (/admin/reports)
    await gotoRoute(page, `${baseUrl}/admin/reports`);
    await page.getByRole("button", { name: /Print A4/i }).first().click();
    await page.waitForSelector("[role='dialog']");
    await assertPrintSurface(page, "10. HQ Report", {
      expectTitlePattern: /HQ-15|Report|P&L|Summary/i,
      forbidPrivacyTerms: false,
    });
    await closeAnyDialog(page);

    await browser.close();
  } finally {
    killProcessTree(preview);
  }

  // ── 2. Rebrand Build & Verification ──
  const rebrandDir = path.resolve("dist-rebrand");
  fs.rmSync(rebrandDir, { recursive: true, force: true });
  execSync("npx vite build --outDir dist-rebrand", {
    stdio: "inherit",
    env: {
      ...process.env,
      VITE_BRAND_NAME: "Test Brand",
      VITE_BUSINESS_NAME: "Test Exchange",
    },
  });

  const rebrandSrv = await startSpaServer(rebrandDir, "/");
  try {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, ...(process.env.TEST_TZ ? { timezoneId: process.env.TEST_TZ } : {}) });

    await gotoRoute(page, `${rebrandSrv.baseUrl}/`);
    assert.equal(await page.title(), "Test Brand", "Document title did not rebrand");
    const homeTxt = await page.evaluate(() => document.body.innerText);
    assert.ok(homeTxt.includes("Test Brand") && homeTxt.includes("Test Exchange"));
    assert.ok(!homeTxt.includes("Sarafi Management System") && !homeTxt.includes("Demo Exchange House"));

    // Branch receipt print
    await gotoRoute(page, `${rebrandSrv.baseUrl}/branch/ledgers?branch=UAE`);
    await page.locator("tbody tr").first().getByRole("button", { name: /Copy \/ Reprint/i }).click();
    await page.waitForSelector("[role='dialog']");
    await ensurePrintCopyChecked(page);
    const recTxt = await page.locator("[role='dialog']").innerText();
    assert.ok(recTxt.includes("Test Exchange"), "Receipt print missing rebranded business name");
    assert.ok(!recTxt.includes("Demo Exchange House"));
    await closeAnyDialog(page);

    // Closing pack
    await gotoRoute(page, `${rebrandSrv.baseUrl}/branch/closing?branch=UAE`);
    await page.getByRole("button", { name: /Closing Pack/i }).first().click();
    await page.waitForSelector("[role='dialog']");
    const packTxt = await page.locator("[role='dialog']").innerText();
    assert.ok(packTxt.includes("Test Exchange"), "Closing pack missing rebranded business name");
    assert.ok(!packTxt.includes("Demo Exchange House"));
    await closeAnyDialog(page);

    // Customer statement print
    await loginCustomer(page, rebrandSrv.baseUrl);
    await page.getByRole("link", { name: /Statements/i }).first().click();
    await page.getByRole("button", { name: /Download Official PDF Statement/i }).waitFor({ state: "visible" });
    await page.getByRole("button", { name: /Download Official PDF Statement/i }).click();
    await page.waitForSelector("[role='dialog']");
    const stmtTxt = await page.locator("[role='dialog']").innerText();
    assert.ok(stmtTxt.includes("Test Exchange"), "Customer statement missing rebranded business name");
    assert.ok(!stmtTxt.includes("Demo Exchange House"));
    await closeAnyDialog(page);

    // Mailbox email
    await gotoRoute(page, `${rebrandSrv.baseUrl}/dev/mailbox`);
    const mailTxt = await page.evaluate(() => document.body.innerText);
    assert.ok(mailTxt.includes("Test Brand") && mailTxt.includes("Test Exchange"));
    assert.ok(!mailTxt.includes("Sarafi Management System") && !mailTxt.includes("Demo Exchange House"));

    await browser.close();
    console.log("[rebrand] Test Brand / Test Exchange verified across all surfaces");
  } finally {
    rebrandSrv.server.close();
    fs.rmSync(rebrandDir, { recursive: true, force: true });
  }

  // ── 3. Static Sub-Path (/demo/) Build & Hard-Reload Verification ──
  const demoDir = path.resolve("dist-demo");
  fs.rmSync(demoDir, { recursive: true, force: true });
  execSync("npx vite build --outDir dist-demo", {
    stdio: "inherit",
    env: {
      ...process.env,
      VITE_BASE: "/demo/",
    },
  });

  const demoSrv = await startSpaServer(demoDir, "/demo/");
  try {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, ...(process.env.TEST_TZ ? { timezoneId: process.env.TEST_TZ } : {}) });
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await gotoRoute(page, `${demoSrv.baseUrl}/branch/ledgers`);
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(() => !document.body.innerText.trim().startsWith("Loading"));
    assert.ok((await page.evaluate(() => document.body.innerText)).includes("BR-03"));

    await gotoRoute(page, `${demoSrv.baseUrl}/my/login`);
    assert.ok((await page.evaluate(() => document.body.innerText)).includes("Sign In"));

    await gotoRoute(page, `${demoSrv.baseUrl}/admin/dashboard`);
    assert.ok((await page.evaluate(() => document.body.innerText)).includes("HQ-01"));

    assert.equal(errors.length, 0, `Sub-path /demo/ had console/page errors: ${errors.join("; ")}`);
    await browser.close();
    console.log("[subpath] /demo/ SPA routing and hard-reload verified with 0 errors");
  } finally {
    demoSrv.server.close();
    fs.rmSync(demoDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

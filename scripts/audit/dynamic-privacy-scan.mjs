// Crawls all /branch, /my, and /admin routes and sidebars for privacy/OTP/placeholder violations.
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
    } catch {}
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error(`Timeout waiting for ${url}`);
}

function killProcessTree(proc) {
  if (!proc || !proc.pid) return;
  try {
    if (process.platform === "win32") execSync(`taskkill /pid ${proc.pid} /T /F`, { stdio: "ignore" });
    else proc.kill("SIGTERM");
  } catch {}
}

async function gotoRoute(page, url) {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForFunction(() => !document.body.innerText.trim().startsWith("Loading"), { timeout: 15000 });
  await page.waitForTimeout(100);
}

const FORBIDDEN_BRANCH = [/\bWAC\b/, /Weighted Average Cost/i, /\bmargin\b/i, /\bprofit\b/i, /acquisition cost/i, /\bcommission\b/i, /\bOTP\b/];
const FORBIDDEN_MY = [...FORBIDDEN_BRANCH, /Source\s*[123]/i];
const FORBIDDEN_ADMIN = [/\bOTP\b/];
const PLACEHOLDER_RE = /will be built in the next phase|Coming in the next phase|Opens in the next phase/i;

function checkText(label, text, rules) {
  const hits = [];
  for (const r of rules) {
    const m = text.match(r);
    if (m) hits.push(`${label}: matched ${r} -> "${m[0]}"`);
  }
  if (PLACEHOLDER_RE.test(text)) hits.push(`${label}: placeholder text found`);
  // Cross-currency combined total heuristic: e.g. "Total: AED ... + PKR" or "Combined AED/PKR/SAR"
  if (/Total[^.\n]*AED[^.\n]*PKR|Combined[^.\n]*(AED|PKR|SAR)/i.test(text)) {
    hits.push(`${label}: possible combined currency total`);
  }
  return hits;
}

async function main() {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn("npm", ["run", "preview", "--", "--host", "127.0.0.1", "--port", String(port)], { shell: true, stdio: "ignore" });

  try {
    await waitForServer(baseUrl);
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const allHits = [];

    // 1. Branch sidebar crawl + 3 branches
    const branchRoutes = [
      "/branch/dashboard", "/branch/customers", "/branch/ledgers", "/branch/transfers",
      "/branch/vault", "/branch/closing", "/branch/expenses", "/branch/faxes",
      "/branch/rates", "/branch/reports",
    ];
    for (const branch of ["UAE", "Pakistan", "KSA"]) {
      for (const r of branchRoutes) {
        await gotoRoute(page, `${baseUrl}${r}?branch=${branch}`);
        const txt = await page.evaluate(() => document.body.innerText);
        allHits.push(...checkText(`branch(${branch}):${r}`, txt, FORBIDDEN_BRANCH));
      }
    }
    // Verify every branch sidebar link
    await gotoRoute(page, `${baseUrl}/branch/dashboard?branch=UAE`);
    const branchNavLinks = await page.locator("aside nav a").evaluateAll(els => els.map(e => ({ text: e.textContent?.trim(), href: e.getAttribute("href") })));
    for (const link of branchNavLinks) {
      await page.locator(`aside nav a[href="${link.href}"]`).click();
      await page.waitForFunction(() => !document.body.innerText.trim().startsWith("Loading"));
      const txt = await page.evaluate(() => document.body.innerText);
      assert.ok(!PLACEHOLDER_RE.test(txt), `Branch sidebar ${link.href} rendered placeholder`);
    }

    // 2. Customer portal (signed in) + sidebar crawl
    await gotoRoute(page, `${baseUrl}/my/login`);
    await page.getByLabel("Registered Email").fill("abdullah.mansoor@example.test");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.waitForURL(/\/my\/dashboard/);
    await page.waitForTimeout(150);

    const myNavLinks = await page.locator("aside nav a, nav[aria-label='MySarafi navigation'] a").evaluateAll(els => els.map(e => ({ text: e.textContent?.trim(), href: e.getAttribute("href") })));
    for (const link of myNavLinks) {
      await page.locator(`nav a[href="${link.href}"]`).first().click();
      await page.waitForFunction(() => !document.body.innerText.trim().startsWith("Loading"));
      await page.waitForTimeout(100);
      const txt = await page.evaluate(() => document.body.innerText);
      allHits.push(...checkText(`my:${link.href}`, txt, FORBIDDEN_MY));
    }

    // 3. Admin portal + sidebar crawl
    await gotoRoute(page, `${baseUrl}/admin/dashboard`);
    const adminNavLinks = await page.locator("aside nav a").evaluateAll(els => els.map(e => ({ text: e.textContent?.trim(), href: e.getAttribute("href") })));
    for (const link of adminNavLinks) {
      await page.locator(`aside nav a[href="${link.href}"]`).click();
      await page.waitForFunction(() => !document.body.innerText.trim().startsWith("Loading"));
      await page.waitForTimeout(100);
      const txt = await page.evaluate(() => document.body.innerText);
      allHits.push(...checkText(`admin:${link.href}`, txt, FORBIDDEN_ADMIN));
    }

    await browser.close();
    console.log(`Branch sidebar links checked: ${branchNavLinks.length}`);
    console.log(`MySarafi sidebar links checked: ${myNavLinks.length}`);
    console.log(`HQ sidebar links checked: ${adminNavLinks.length}`);
    console.log(`Rule scan hits: ${allHits.length}`);
    if (allHits.length > 0) {
      console.log(allHits.join("\n"));
    }
  } finally {
    killProcessTree(server);
  }
}

main().catch(err => { console.error(err); process.exit(1); });


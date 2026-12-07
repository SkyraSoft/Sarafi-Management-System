// Dumps rendered DOM headings, tabs, buttons, and table headers for CP-01..CP-05 and HQ-01..HQ-08.
import { execSync, spawn } from "node:child_process";
import net from "node:net";
import { chromium } from "@playwright/test";

function getFreePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.unref();
    s.on("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const a = s.address();
      s.close(() => resolve(typeof a === "object" && a ? a.port : 4173));
    });
  });
}

async function waitForServer(url, timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timeout waiting for ${url}`);
}

function killTree(proc) {
  if (!proc?.pid) return;
  try {
    if (process.platform === "win32") execSync(`taskkill /pid ${proc.pid} /T /F`, { stdio: "ignore" });
    else proc.kill("SIGTERM");
  } catch {}
}

async function main() {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["vite", "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { stdio: "ignore", shell: true },
  );
  let browser;
  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch({ headless: true });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();

    // Sign in to Customer Portal
    await page.goto(`${baseUrl}/my/login`, { waitUntil: "networkidle" });
    await page.getByLabel("Registered Email").fill("abdullah.mansoor@example.test");
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.waitForURL(/\/my\/dashboard/);

    const cpNav = [
      ["CP-01", /Dashboard/i],
      ["CP-02", /Statements/i],
      ["CP-03", /Tracking/i],
      ["CP-04", /Beneficiaries/i],
      ["CP-05", /Profile/i],
    ];

    for (const [id, linkPat] of cpNav) {
      if (id !== "CP-01") {
        await page.getByRole("link", { name: linkPat }).first().click();
      }
      await page.waitForTimeout(200);
      const info = await page.evaluate(() => {
        const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
        const headings = [...document.querySelectorAll("main h1, main h2, main h3")].map((e) => clean(e.textContent)).filter(Boolean);
        const tabs = [...document.querySelectorAll("main [role='tab']")].map((e) => clean(e.textContent)).filter(Boolean);
        const buttons = [...document.querySelectorAll("main button")].map((e) => clean(e.textContent)).filter(Boolean);
        const ths = [...document.querySelectorAll("main table th")].map((e) => clean(e.textContent)).filter(Boolean);
        return { headings, tabs, buttons, ths };
      });
      console.log(`=== ${id} ===`);
      console.log("  headings:", info.headings.join(" | "));
      if (info.tabs.length) console.log("  tabs:", info.tabs.join(" | "));
      console.log("  buttons:", info.buttons.slice(0, 25).join(" | "));
      if (info.ths.length) console.log("  th:", info.ths.join(" | "));
    }

    const hqRoutes = [
      ["HQ-09", "/admin/vaults"],
      ["HQ-10", "/admin/inventory"],
      ["HQ-11", "/admin/expenses"],
      ["HQ-12", "/admin/partners"],
      ["HQ-13", "/admin/rates"],
      ["HQ-14", "/admin/gl"],
      ["HQ-15", "/admin/reports"],
      ["HQ-16", "/admin/system"],
    ];

    for (const [id, route] of hqRoutes) {
      await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(150);
      const info = await page.evaluate(() => {
        const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
        const headings = [...document.querySelectorAll("main h1, main h2, main h3")].map((e) => clean(e.textContent)).filter(Boolean);
        const tabs = [...document.querySelectorAll("main [role='tab']")].map((e) => clean(e.textContent)).filter(Boolean);
        const buttons = [...document.querySelectorAll("main button")].map((e) => clean(e.textContent)).filter(Boolean);
        const ths = [...document.querySelectorAll("main table th")].map((e) => clean(e.textContent)).filter(Boolean);
        return { headings, tabs, buttons, ths };
      });
      console.log(`=== ${id} ===`);
      console.log("  headings:", info.headings.join(" | "));
      if (info.tabs.length) console.log("  tabs:", info.tabs.join(" | "));
      console.log("  buttons:", info.buttons.slice(0, 25).join(" | "));
      if (info.ths.length) console.log("  th:", info.ths.join(" | "));
    }
  } finally {
    if (browser) await browser.close();
    killTree(server);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

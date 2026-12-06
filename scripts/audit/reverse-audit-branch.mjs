// Extracts rendered headings, buttons, tabs, table headers, and form labels on BR-01..BR-10 for reverse auditing.
import { execSync, spawn } from "node:child_process";
import net from "node:net";
import { chromium } from "@playwright/test";

function getFreePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.unref();
    s.on("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
  });
}

async function waitForServer(url) {
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Server timeout");
}

const ROUTES = [
  ["BR-01", "/branch/dashboard?branch=UAE"],
  ["BR-02", "/branch/customers?branch=UAE"],
  ["BR-03", "/branch/ledgers?branch=UAE"],
  ["BR-04", "/branch/transfers?branch=UAE"],
  ["BR-05", "/branch/vault?branch=UAE"],
  ["BR-06", "/branch/closing?branch=UAE"],
  ["BR-07", "/branch/expenses?branch=UAE"],
  ["BR-08", "/branch/faxes?branch=UAE"],
  ["BR-09", "/branch/rates?branch=UAE"],
  ["BR-10", "/branch/reports?branch=UAE"],
];

async function main() {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn("npm", ["run", "preview", "--", "--host", "127.0.0.1", "--port", String(port)], {
    shell: true,
    stdio: "ignore",
  });
  try {
    await waitForServer(baseUrl);
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    for (const [code, route] of ROUTES) {
      await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
      await page.waitForFunction(() => !document.body.innerText.trim().startsWith("Loading"));
      await page.waitForTimeout(450);
      const info = await page.evaluate(() => {
        const main = document.querySelector("main") || document.body;
        const uniq = (arr) => [...new Set(arr.map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean))];
        return {
          headings: uniq([...main.querySelectorAll("h1,h2,h3")].map((e) => e.textContent)),
          tabs: uniq([...main.querySelectorAll("[role='tab']")].map((e) => e.textContent)),
          buttons: uniq([...main.querySelectorAll("button")].map((e) => e.textContent)).slice(0, 25),
          headers: uniq([...main.querySelectorAll("th")].map((e) => e.textContent)),
        };
      });
      console.log(`=== ${code} ===`);
      console.log("  headings:", info.headings.join(" | "));
      if (info.tabs.length) console.log("  tabs:", info.tabs.join(" | "));
      console.log("  buttons:", info.buttons.join(" | "));
      if (info.headers.length) console.log("  th:", info.headers.join(" | "));
    }
    await browser.close();
  } finally {
    try {
      execSync(`taskkill /pid ${server.pid} /T /F`, { stdio: "ignore" });
    } catch {}
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

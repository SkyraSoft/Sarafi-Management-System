import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = process.cwd();
const SCREENSHOT_DIR = path.join(ROOT, "screenshots");

const ROUTES = [
  { path: "/branch/dashboard", name: "branch-dashboard", expectText: "BR-01" },
  { path: "/branch/customers", name: "branch-customers", expectText: "BR-02" },
  { path: "/branch/ledgers", name: "branch-ledgers", expectText: "BR-03" },
  { path: "/branch/transfers", name: "branch-transfers", expectText: "BR-04" },
  { path: "/branch/vault", name: "branch-vault", expectText: "BR-05" },
  { path: "/branch/closing", name: "branch-closing", expectText: "BR-06" },
  { path: "/branch/expenses", name: "branch-expenses", expectText: "BR-07" },
  { path: "/branch/faxes", name: "branch-faxes", expectText: "BR-08" },
  { path: "/branch/rates", name: "branch-rates", expectText: "BR-09" },
  { path: "/branch/reports", name: "branch-reports", expectText: "BR-10" },
  { path: "/dev/design-system", name: "dev-design-system", expectText: "Design System" },
];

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

async function main() {
  console.log("Building production bundle...");
  execSync("npm run build", { cwd: ROOT, stdio: "inherit" });

  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Starting preview server on ${baseUrl}...`);

  const previewProc = spawn(
    process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(port), "--strictPort", "--bypass-lock", "--host", "127.0.0.1"], { cwd: ROOT, stdio: "ignore" },
  );

  let browser;
  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, ...(process.env.TEST_TZ ? { timezoneId: process.env.TEST_TZ } : {}) });
    const page = await context.newPage();

    const externalRequests = [];
    page.on("request", (req) => {
      try {
        const u = new URL(req.url());
        if (
          u.protocol.startsWith("http") &&
          u.hostname !== "localhost" &&
          u.hostname !== "127.0.0.1"
        ) {
          externalRequests.push({ url: req.url(), page: page.url() });
        }
      } catch {
        // ignore data:/blob:
      }
    });

    const results = [];
    for (const route of ROUTES) {
      const consoleErrors = [];
      const pageErrors = [];
      const onConsole = (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      };
      const onPageError = (err) => pageErrors.push(err.message);
      page.on("console", onConsole);
      page.on("pageerror", onPageError);

      await page.goto(`${baseUrl}${route.path}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(500);

      const bodyText = await page.locator("body").innerText();
      const hasExpectedText = bodyText.includes(route.expectText);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );

      page.off("console", onConsole);
      page.off("pageerror", onPageError);

      const failed =
        consoleErrors.length > 0 || pageErrors.length > 0 || !hasExpectedText || overflow;
      if (failed) {
        fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, `fail-${route.name}.png`),
          fullPage: true,
        });
      }

      results.push({
        route: route.path,
        consoleErrors: consoleErrors.length,
        pageErrors: pageErrors.length,
        hasExpectedText,
        overflow,
      });
    }

    console.log("\n=== ROUTE SMOKE SUMMARY (DOM/TEXT ONLY) ===");
    for (const r of results) {
      console.log(
        `${r.route} -> consoleErrors=${r.consoleErrors}, pageErrors=${r.pageErrors}, textOk=${r.hasExpectedText}, overflow=${r.overflow}`,
      );
    }
    console.log(`External requests (non-localhost): ${externalRequests.length}`);

    const anyFailed =
      externalRequests.length > 0 ||
      results.some(
        (r) =>
          r.consoleErrors > 0 || r.pageErrors > 0 || !r.hasExpectedText || r.overflow,
      );
    if (anyFailed) process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    killProcessTree(previewProc);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

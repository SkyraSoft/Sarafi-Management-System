import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = process.cwd();
const SCREENSHOT_DIR = path.join(ROOT, "screenshots");

const ROUTES = [
  { path: "/branch/dashboard", name: "branch-dashboard" },
  { path: "/branch/customers", name: "branch-customers" },
  { path: "/branch/ledgers", name: "branch-ledgers" },
  { path: "/branch/transfers", name: "branch-transfers" },
  { path: "/branch/vault", name: "branch-vault" },
  { path: "/branch/closing", name: "branch-closing" },
  { path: "/branch/expenses", name: "branch-expenses" },
  { path: "/branch/faxes", name: "branch-faxes" },
  { path: "/branch/rates", name: "branch-rates" },
  { path: "/branch/reports", name: "branch-reports" },
  { path: "/dev/design-system", name: "dev-design-system" },
];

const DASHBOARD_MATRIX = [
  { path: "/branch/dashboard?branch=UAE", name: "br01-uae-1366", width: 1366, height: 768 },
  { path: "/branch/dashboard?branch=UAE", name: "br01-uae-1024", width: 1024, height: 768 },
  { path: "/branch/dashboard?branch=Pakistan", name: "br01-pak-1366", width: 1366, height: 768 },
  { path: "/branch/dashboard?branch=Pakistan", name: "br01-pak-1024", width: 1024, height: 768 },
  { path: "/branch/dashboard?branch=KSA", name: "br01-ksa-1366", width: 1366, height: 768 },
  { path: "/branch/dashboard?branch=KSA", name: "br01-ksa-1024", width: 1024, height: 768 },
  { path: "/branch/dashboard?branch=UAE&empty=1", name: "br01-empty-1366", width: 1366, height: 768 },
  { path: "/branch/dashboard?branch=UAE&error=1", name: "br01-error-1366", width: 1366, height: 768 },
  { path: "/branch/dashboard?branch=UAE&daystart=pending", name: "br01-daystart-pending-1366", width: 1366, height: 768 },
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

function countPdfPages(pdfBuffer) {
  const text = pdfBuffer.toString("latin1");
  const matches = text.match(/\/Type\s*\/Page(?!s)\b/g);
  return matches ? matches.length : 0;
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

async function visitAndCapture(page, baseUrl, entry, externalRequests) {
  const consoleErrors = [];
  const pageErrors = [];

  const onConsole = (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  };
  const onPageError = (err) => {
    pageErrors.push(err.message);
  };

  page.on("console", onConsole);
  page.on("pageerror", onPageError);

  await page.setViewportSize({ width: entry.width ?? 1366, height: entry.height ?? 768 });
  await page.goto(`${baseUrl}${entry.path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(550);

  const horizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );

  const screenshotPath = path.join(SCREENSHOT_DIR, `${entry.name}.png`);
  await page.screenshot({ path: screenshotPath, fullPage: true });

  page.off("console", onConsole);
  page.off("pageerror", onPageError);

  return {
    label: entry.name,
    route: entry.path,
    viewport: `${entry.width ?? 1366}x${entry.height ?? 768}`,
    consoleErrors: consoleErrors.length,
    pageErrors: pageErrors.length,
    horizontalOverflow,
    errorDetails: [...consoleErrors, ...pageErrors],
    screenshot: `screenshots/${entry.name}.png`,
    externalCount: externalRequests.length,
  };
}

async function main() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  console.log("Building production bundle...");
  execSync("npm run build", { cwd: ROOT, stdio: "inherit" });

  const port = await getFreePort();
  const baseUrl = `http://localhost:${port}`;
  console.log(`Starting preview server on ${baseUrl}...`);

  const previewProc = spawn(
    "npm",
    ["run", "preview", "--", "--port", String(port), "--strictPort", "--host", "127.0.0.1"],
    {
      cwd: ROOT,
      shell: true,
      stdio: "ignore",
    },
  );

  let browser;
  try {
    await waitForServer(`${baseUrl}/branch/dashboard`);
    browser = await chromium.launch();
    const context = await browser.newContext({
      viewport: { width: 1366, height: 768 },
    });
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
        // ignore data: or blob: URLs
      }
    });

    const results = [];
    for (const route of ROUTES) {
      results.push(await visitAndCapture(page, baseUrl, route, externalRequests));
    }
    for (const variant of DASHBOARD_MATRIX) {
      results.push(await visitAndCapture(page, baseUrl, variant, externalRequests));
    }

    // Print test 1: Confirm BranchLayout sidebar and header are hidden in print media
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(`${baseUrl}/branch/dashboard`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    await page.emulateMedia({ media: "print" });
    const branchSidebarHidden = await page.locator("aside").isHidden();
    const branchHeaderHidden = await page.locator("header").isHidden();
    await page.emulateMedia({ media: "screen" });

    // Print test 2: Open PrintDialog on /dev/design-system, emulate print media, verify header hidden, save A4 PDF
    await page.goto(`${baseUrl}/dev/design-system`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Open PrintDialog/i }).click();
    await page.waitForSelector(".print-only-container");
    await page.emulateMedia({ media: "print" });
    const devHeaderHidden = await page.locator("header.no-print").isHidden();

    const pdfPath = path.join(SCREENSHOT_DIR, "print-test.pdf");
    const pdfBuffer = await page.pdf({
      path: pdfPath,
      format: "A4",
      printBackground: true,
    });
    const pdfPages = countPdfPages(pdfBuffer);

    console.log("\n=== VERIFICATION SUMMARY ===");
    for (const r of results) {
      console.log(
        `${r.label} (${r.viewport}) -> consoleErrors=${r.consoleErrors}, pageErrors=${r.pageErrors}, overflow=${r.horizontalOverflow} (${r.screenshot})`,
      );
      if (r.errorDetails.length > 0) {
        console.log("  Details:", r.errorDetails);
      }
    }
    console.log(`External requests (non-localhost): ${externalRequests.length}`);
    if (externalRequests.length > 0) {
      console.log("  External:", externalRequests);
    }
    console.log(`Branch print media: sidebarHidden=${branchSidebarHidden}, headerHidden=${branchHeaderHidden}`);
    console.log(`DesignSystem print media: devHeaderHidden=${devHeaderHidden}`);
    console.log(`Print PDF saved: screenshots/print-test.pdf (${pdfPages} page(s))`);

    const totalErrors = results.reduce(
      (sum, r) => sum + r.consoleErrors + r.pageErrors + (r.horizontalOverflow ? 1 : 0),
      0,
    );
    if (
      totalErrors > 0 ||
      externalRequests.length > 0 ||
      !branchSidebarHidden ||
      !branchHeaderHidden ||
      !devHeaderHidden
    ) {
      process.exitCode = 1;
    }
  } finally {
    if (browser) await browser.close();
    killProcessTree(previewProc);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

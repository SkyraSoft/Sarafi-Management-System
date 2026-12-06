// Scans src/ for placeholder markers, hard-coded brand strings, inline mock arrays, and claims.
import fs from "node:fs";
import path from "node:path";

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const srcFiles = walk("src").filter(f => /\.(ts|tsx)$/.test(f));

console.log("=== STEP 5: Static Marker & Hygiene Scans ===");
const markerRegex = /next phase|Built with its HQ screen|Coming in the next phase|\bTODO\b|\bFIXME\b|\bXXX\b|\blorem\b|console\.log\s*\(|\bdebugger\b/i;
for (const f of srcFiles) {
  const lines = fs.readFileSync(f, "utf8").split(/\r?\n/);
  lines.forEach((l, i) => {
    const m = l.match(markerRegex);
    if (m) console.log(`[marker:${m[0]}] ${f}:${i + 1}: ${l.trim()}`);
  });
}

console.log("\n=== STEP 5: Hard-coded Brand Strings outside src/config/brand.* ===");
for (const f of srcFiles) {
  if (f.includes(`config${path.sep}brand`)) continue;
  const lines = fs.readFileSync(f, "utf8").split(/\r?\n/);
  lines.forEach((l, i) => {
    if (/Sarafi Management System|Demo Exchange House/.test(l)) {
      console.log(`[brand] ${f}:${i + 1}: ${l.trim()}`);
    }
  });
}

console.log("\n=== STEP 5: Inline Mock Arrays Heuristic in components/pages ===");
const uiFiles = srcFiles.filter(f => (f.includes(`src${path.sep}components`) || f.includes(`src${path.sep}pages`)) && f.endsWith(".tsx") && !f.endsWith("DesignSystem.tsx"));
for (const f of uiFiles) {
  const txt = fs.readFileSync(f, "utf8");
  if (/const\s+[A-Z0-9_]+\s*(?::[^=]+)?=\s*\[\s*\{[\s\S]{0,400}(?:amount:|createMoney\(|"AED"|"PKR"|"SAR")/m.test(txt)) {
    console.log(`[inline-array?] ${f}`);
  }
}

console.log("\n=== STEP 6: Claims Derivation ===");
const appTxt = fs.readFileSync("src/App.tsx", "utf8");
const branchSection = appTxt.match(/<Route path="\/branch"[\s\S]*?<\/Route>/)?.[0] || "";
const mySection = appTxt.match(/<Route path="\/my"[\s\S]*?<\/Route>/)?.[0] || "";
const adminSection = appTxt.match(/<Route path="\/admin"[\s\S]*?<\/Route>/)?.[0] || "";
console.log("Branch child routes:", (branchSection.match(/<Route path="/g) || []).length);
console.log("MySarafi child routes:", (mySection.match(/<Route path="/g) || []).length, "+ auth routes:", (appTxt.match(/path="\/my\/(login|activate|forgot|reset)"/g) || []).length);
console.log("HQ child routes:", (adminSection.match(/<Route path="/g) || []).length);

const verifyAll = fs.readFileSync("scripts/verify-all.mjs", "utf8");
console.log("Playwright suites in verify-all.mjs:", (verifyAll.match(/"verify.*\.mjs"/g) || []).length);

const qaMenu = fs.readFileSync("src/components/sarafi/QuickActionMenu.tsx", "utf8");
console.log("Branch QuickActionMenu items:", (qaMenu.match(/onSelect=\{/g) || []).length);

const adminLayout = fs.readFileSync("src/layouts/AdminLayout.tsx", "utf8");
console.log("HQ Quick Actions in AdminLayout:", (adminLayout.match(/DropdownMenuItem/g) || []).length / 2); // rough check

const hqApprovals = fs.readFileSync("src/stores/hqApprovalsStore.ts", "utf8");
const typeMatch = hqApprovals.match(/export type ApprovalItemType\s*=([\s\S]*?);/);
if (typeMatch) {
  const types = typeMatch[1].match(/"[^"]+"/g) || [];
  console.log("HQ approval types:", types.length, types);
}

const br10 = fs.readFileSync("src/pages/branch/ReportsPage.tsx", "utf8");
const br10Cat = br10.match(/const REPORT_CATALOG[\s\S]*?\];/)?.[0] || "";
console.log("BR-10 report tabs:", (br10Cat.match(/id:\s*"/g) || []).length);

const hq15 = fs.readFileSync("src/pages/admin/AdminReportsPage.tsx", "utf8");
const hq15Tabs = hq15.match(/const REPORT_TABS[\s\S]*?\];/)?.[0] || "";
console.log("HQ-15 report tabs:", (hq15Tabs.match(/id:\s*"/g) || []).length);

const demoGuide = fs.readFileSync("src/pages/dev/DemoGuide.tsx", "utf8");
console.log("DemoGuide flows:", (demoGuide.match(/flowNumber:|stepNumber:|title:\s*"Flow|id:\s*"flow-/gi) || []).length);


// Audits assertion counts across git history and scans verify scripts for anti-patterns.
import fs from "node:fs";
import { execSync } from "node:child_process";

const suites = fs.readdirSync("scripts").filter(f => /^verify.*\.mjs$/.test(f) && f !== "verify-all.mjs").sort();

function countAssertions(src) {
  const matches = src.match(/\b(assert\b|expect\(|throw\s+new\s+Error\b|check\()/g);
  return matches ? matches.length : 0;
}

console.log("=== 3a: Assertion counts per commit ===");
const decreases = [];
for (const s of suites) {
  const filePath = `scripts/${s}`;
  const commits = execSync(`git log --follow --reverse --format=%h -- "${filePath}"`, { encoding: "utf8" }).split(/\r?\n/).filter(Boolean);
  const counts = [];
  for (const h of commits) {
    try {
      const content = execSync(`git show ${h}:${filePath}`, { encoding: "utf8" });
      counts.push({ h, n: countAssertions(content) });
    } catch {
      // renamed or not at path
    }
  }
  const summary = counts.map(c => `${c.h}:${c.n}`).join(" -> ");
  console.log(`${s} | ${summary}`);
  for (let i = 1; i < counts.length; i++) {
    if (counts[i].n < counts[i - 1].n) {
      decreases.push({ s, from: counts[i - 1], to: counts[i] });
    }
  }
}
console.log("Decreases found:", JSON.stringify(decreases));

console.log("\n=== 3b: Anti-pattern scan ===");
for (const s of suites) {
  const filePath = `scripts/${s}`;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  let waitForTimeoutCount = 0;
  const hits = [];
  lines.forEach((line, idx) => {
    const ln = idx + 1;
    if (/\.skip\b|\.only\b/.test(line)) hits.push(`L${ln} skip/only: ${line.trim()}`);
    if (/\|\|\s*true\b/.test(line)) hits.push(`L${ln} || true: ${line.trim()}`);
    if (/catch\s*\(/.test(line)) hits.push(`L${ln} catch: ${line.trim()}`);
    if (/process\.exit\(0\)/.test(line)) hits.push(`L${ln} exit(0): ${line.trim()}`);
    if (/force:\s*true/.test(line)) hits.push(`L${ln} force:true: ${line.trim()}`);
    if (/^\s*\/\/.*\b(assert|expect|throw)\b/.test(line)) hits.push(`L${ln} commented-assert: ${line.trim()}`);
    if (/waitForTimeout/.test(line)) waitForTimeoutCount++;
  });
  console.log(`${s}: waitForTimeout=${waitForTimeoutCount}, hits=${hits.length}`);
  for (const h of hits) console.log(`  ${h}`);
}


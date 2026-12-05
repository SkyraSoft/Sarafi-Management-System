import { execSync } from "node:child_process";

const SUITES = [
  "verify.mjs",
  "verify-interactions.mjs",
  "verify-phase3a.mjs",
  "verify-phase3b.mjs",
  "verify-phase4a.mjs",
  "verify-phase4b.mjs",
  "verify-phase5a.mjs",
  "verify-phase5b.mjs",
  "verify-phase6a.mjs",
  "verify-phase6b.mjs",
  "verify-phase7a.mjs",
  "verify-phase7b.mjs",
  "verify-phase8a.mjs",
  "verify-phase8b.mjs",
  "verify-phase8c.mjs",
  "verify-phase8d.mjs",
];

let passed = 0;
const results = [];

for (const suite of SUITES) {
  const t0 = Date.now();
  try {
    execSync(`node scripts/${suite}`, { stdio: "pipe" });
    const sec = ((Date.now() - t0) / 1000).toFixed(1);
    passed += 1;
    const line = `PASS: ${suite} (${sec}s)`;
    console.log(line);
    results.push(line);
  } catch (err) {
    const sec = ((Date.now() - t0) / 1000).toFixed(1);
    const line = `FAIL: ${suite} (${sec}s)`;
    console.error(line);
    if (err.stdout) console.error(String(err.stdout).slice(-600));
    if (err.stderr) console.error(String(err.stderr).slice(-600));
    results.push(line);
    process.exitCode = 1;
  }
}

console.log(`TOTAL: ${passed}/${SUITES.length} suites passed`);
if (passed !== SUITES.length) {
  process.exit(1);
}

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
  "verify-phase9a.mjs",
  "verify-conformance-branch.mjs",
  "verify-conformance-customer-hq.mjs",
  "verify-a11y.mjs",
  "verify-phase9d.mjs",
];

function runOnce(suite) {
  const t0 = Date.now();
  try {
    execSync(`node scripts/${suite}`, {
      stdio: "pipe",
      maxBuffer: 20 * 1024 * 1024,
    });
    return { ok: true, sec: ((Date.now() - t0) / 1000).toFixed(1), out: "" };
  } catch (err) {
    const out = `${String(err.stdout ?? "")}\n${String(err.stderr ?? "")}`;
    return { ok: false, sec: ((Date.now() - t0) / 1000).toFixed(1), out };
  }
}

let passed = 0;

for (const suite of SUITES) {
  let res = runOnce(suite);
  let retried = false;
  if (!res.ok && /did not respond within/i.test(res.out)) {
    retried = true;
    console.log(`RETRY (server start timeout): ${suite}`);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500);
    res = runOnce(suite);
  }

  if (res.ok) {
    passed += 1;
    console.log(
      `PASS: ${suite} (${res.sec}s)${retried ? " [after retry]" : ""}`,
    );
  } else {
    console.error(`FAIL: ${suite} (${res.sec}s)`);
    console.error(res.out.slice(-800));
    process.exitCode = 1;
  }
}

console.log(`TOTAL: ${passed}/${SUITES.length} suites passed`);
if (passed !== SUITES.length) {
  process.exit(1);
}

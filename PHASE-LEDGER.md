# Phase Ledger & Deliverable Audit

## Completed Steps
- Step 1: Repository Integrity (DONE)
- Step 2: Phase Ledger (DONE)
- Step 3: Test Integrity Audit (DONE)
- Step 4: Clean Build & Repeated Runs (DONE)
- Step 5: Rule & Placeholder Scans (DONE)
- Step 6: Claims Check & Finalize (DONE)

## Phase Deliverables

| Phase | Commit | Message | Deliverables Checked | Status |
| --- | --- | --- | --- | --- |
| 1 | `c51b983` | Phase 1: scaffold and design system | 7 files | PASS (7/7) |
| 1b | `4cf5e0f` | Phase 1b: page mapping, mock isolation, verification | 11 files | PASS (11/11) |
| 2a | `c17abd5` | Phase 2a: BR-01 Branch Dashboard | 2 files | PASS (2/2) |
| 2b | `e7b8b5c` | Phase 2b: BR-02 Customers & KYC, role mock, BR-01 interaction tests | 5 files | PASS (5/5) |
| 3a | `9c51bce` | Phase 3a: BR-03 register, deposit, withdrawal, swap, K2K, statements, print retry | 5 files | PASS (5/5) |
| 3b | `3e3d17e` | Phase 3b: BR-03 loans, repayments, extensions, quota draw, reversals | 5 files | PASS (5/5) |
| 4a | `7373b2e` | Phase 4a: BR-04 hawala wizard and payout queue | 6 files | PASS (6/6) |
| 4b | `a30ea35` | Phase 4b: BR-04 wire queue, future commitments, recalls | 8 files | PASS (8/8) |
| 5a | `757db3c` | Phase 5a: live cash store, BR-05 vault, drawers and banks | 3 files | PASS (3/3) |
| 5b | `94ab9f8` | Phase 5b: BR-06 day-start opening and daily closing, time-independent seeds | 5 files | PASS (5/5) |
| 6a | `9d8b3d0` | Phase 6a: BR-07 expenses and bank fees, BR-08 chits and faxes | 6 files | PASS (6/6) |
| 6b | `8bb0c16` | Phase 6b: BR-09 rates, BR-10 reports, branch completion pass | 4 files | PASS (4/4) |
| 7a | `ed2c79c` | Phase 7a: MySarafi shell, auth, notifications, CP-01, CP-02 | 11 files | PASS (11/11) |
| 7b | `f0e3550` | Phase 7b: MySarafi CP-03, CP-04, CP-05 and cross-portal integration | 4 files | PASS (4/4) |
| 8a | `2d3265a` | Phase 8a: HQ shell, approvals service, HQ-01, HQ-02, HQ-03 | 10 files | PASS (10/10) |
| 8b | `8291b53` | Phase 8b: HQ-04 to HQ-08 | 6 files | PASS (6/6) |
| 8c | `df660ea` | Phase 8c: HQ-09 to HQ-12 | 7 files | PASS (7/7) |
| 8d | `63554ee` | Phase 8d: HQ-13 to HQ-16, regression and docs | 9 files | PASS (9/9) |
| 9a | `f63de3f` | Phase 9a: corrections (Source labels, journal reversals, quota rule, HQ quick actions) | 1 files | PASS (1/1) |
| 9b | `7bddc31` | Phase 9b: branch portal conformance audit | 2 files | PASS (2/2) |
| 9c | `7e5b055` | Phase 9c: customer and HQ conformance audit | 2 files | PASS (2/2) |
| 9d | `2a5e092` | Phase 9d: demo hardening, a11y, print checks, hosting, client demo script | 6 files | PASS (6/6) |
| 9e | `b7e2ed9` | Phase 9e: integrity confirmation | 2 files | PASS (2/2) |
| 9f | `be3bb6a` | Phase 9f: branch conformance audit complete (`BR-01..BR-10`, Sec 1 & 3; 248 rows) | 3 files | PASS (3/3) |
| 9g | `78eeacb` | Phase 9g: customer and HQ-01..08 conformance audit complete + `HqOmniSearch` | 4 files | PASS (4/4) |
| 9h | `d9b21d2` | Phase 9h: HQ-09..16 conformance audit complete, `OPEN-QUESTIONS.md`, `DOC-SYNC.md` | 5 files | PASS (5/5) |
| 10a | `ff04085` | Phase 10a: mechanical spec-unit re-audit of `BR-01`..`BR-10` + `scripts/audit/` tidy-up | 12 files | PASS |
| 10b | `b75ea25` | Phase 10b: mechanical spec-unit re-audit of `CP-01`..`CP-05` & `HQ-01`..`HQ-08` | 4 files | PASS |
| 10c | `HEAD` | Phase 10c: HQ-09..16 re-audit complete, owner questions, doc sync list | 8 files | PASS (21/21 ×3 + 3× `FAKE_NOW`) |

## Verify Runner Coverage
- Total `scripts/verify-*.mjs` suites (excluding `verify-all.mjs`): **20**
- Missing from `scripts/verify-all.mjs`: **None**

## Findings and Fixes
1. **Stale `"Opens in the next phase"` toasts ([DashboardPage.tsx](file:///C:/xampp/htdocs/Sarafi%20Management%20System/sarafi-prototype/src/pages/branch/DashboardPage.tsx)):** Lines 426 and 857 showed `"Opens in the next phase"` on Start-of-Day/Urgent Alert clicks. Replaced with `navigate()` to `/branch/transfers`, `/branch/closing`, or `/branch/ledgers`.
2. **Unused placeholder files:** `AdminPlaceholderPage.tsx` and `BranchPlaceholder.tsx` contain `"will be built in the next phase"` text but are not wired to any route or sidebar link (verified by crawling all 31 sidebar links across Branch, MySarafi, and HQ).
3. **Test integrity (`3a`–`3c`):** Only one assertion-count decrease across git history: `verify-interactions.mjs` (`24 -> 23` in `94ab9f8`, justified when Day-Start Opening moved to BR-06 where `verify-phase5b.mjs` tests the full PIN flow). Zero `.skip`, `.only`, `|| true`, `process.exit(0)`, `force: true` clicks, or commented-out assertions. Runner failure detection verified via temporary failing suite (`ExitCode=1`).
4. **Lazy-chunk navigation race (`verify-phase8d.mjs`):** Added `HQ-01` visibility wait after `Main HQ Portal` switch so lazy chunk `AdminDashboardPage.js` finishes before navigating to `/admin/accounting`.
5. **Timezone isolation (`TEST_TZ`):** Added `TEST_TZ` `timezoneId` support to all 21 Playwright scripts and verified full pass under `Pacific/Auckland`.
6. **`npm ci` on Windows (`4a`):** `npm ci` hit `EPERM` unlinking `lightningcss.win32-x64-msvc.node` held by pre-existing `npm run dev` (PID 19624/26628); restored with `npm install` (0 vulnerabilities, 0 `package-lock.json` diff).
7. **Repeated-run test timing fixes (Phase 10c):** Added post-reload & skeleton waits and `Add Customer` disabled assertions for Teller in `verify-conformance-branch.mjs` (`BR01-U023`, `BR02-U016`), `verify-conformance-customer-hq.mjs` (`CPSEC-U002`, `HQ02-U009`, `HQ03-U002`), and `waitForURL(/\/my\/statements/)` before `goto` in `verify-phase9a.mjs`, eliminating `net::ERR_ABORTED` and 350ms skeleton races.

## Verification Runs
- **4a Build & Lint:** `npm run typecheck` (pass), `npm run lint` (0 errors, 54 warnings), `npm run build` (pass), `VITE_BASE=/demo/ npx vite build` (pass).
- **4b Default Clock (3 consecutive runs):** Run 1: `21/21` · Run 2: `21/21` · Run 3: `21/21` (with `verify-a11y.mjs` passing across all runs).
- **4c `FAKE_NOW` Runs:** `2026-12-04T06:00:00Z`: `21/21` · `2026-12-04T19:55:00Z`: `21/21` · `2026-12-05T23:50:00Z`: `21/21`.
- **4d Timezone Isolation (`TZ=Pacific/Auckland`, `TEST_TZ=Pacific/Auckland`):** `21/21`.
- **5 Rule & Sidebar Crawl:** 10 Branch × 3 branches, 5 MySarafi, 16 HQ sidebar links — `0` violations, `0` placeholders.

## Claims Verification
- **Routes:** Branch `10` screens (+1 index); MySarafi `5` authed (+1 index, `4` auth); HQ `16` screens (plus `/admin/gl`, `/admin/system` aliases); Dev/Public `5` (`/`, `design-system`, `demo-guide`, `mailbox`, `staff/set-pin`).
- **Playwright suites:** `21` in `scripts/verify-all.mjs`.
- **Header Quick Actions:** Branch `7`, MySarafi `0`, HQ `9`.
- **HQ Approval Types (`hqApprovalsStore.ts`):** `13`.
- **Report Tabs:** BR-10 `7`, HQ-15 `13`.
- **Demo Guide Flows (`DemoGuide.tsx`):** `12`.

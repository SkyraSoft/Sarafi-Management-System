# Sarafi Management System — Branch Portal Prototype (`BR-01` to `BR-10`)

Interactive frontend prototype for the shared **UAE / Pakistan / KSA** Branch Portal (`AED`, `PKR`, `SAR` kept strictly separate; zero WAC, profit, margin, or customer OTP in branch screens).

## Running the Prototype

```bash
npm install
npm run dev        # local dev server (http://localhost:5173)
npm run typecheck  # TypeScript check (tsc -b --noEmit)
npm run lint       # oxlint check
npm run build      # production bundle (tsc -b && vite build)
npm run preview    # serve production bundle locally
```

## Folder Structure

- `src/config/` — Branch registry (`UAE`, `Pakistan`, `KSA`), currency codes (`AED`, `PKR`, `SAR`), brand config, navigation.
- `src/lib/` — `decimal.js` money helpers (`ROUND_HALF_UP`, string-backed `Money`), formatting, CSV/utilities.
- `src/mock/` — Typed illustrative mock datasets (`branch-dashboard.ts`, `customers.ts`, `ledgers.ts`, `loans.ts`, `hawalas.ts`, `wires.ts`, `commitments.ts`, `recalls.ts`, `business-days.ts`, `expenses.ts`, `faxes.ts`, `rates.ts`).
- `src/stores/` — In-memory Zustand stores (`cashStore`, `ledgerStore`, `customersStore`, `loansStore`, `hawalaStore`, `wireStore`, `commitmentsStore`, `recallStore`, `businessDayStore`, `expensesStore`, `faxesStore`, `ratesStore`, `roleStore`, `modalStore`, `timeframeStore`, `devBranchStore`).
- `src/components/sarafi/` — Shared domain components (`DataTable`, `MoneyDisplay`, `CurrencyTabs`, `StatusPill`, `PinPrompt`, `PrintSheet`, `CounterModals`, `HawalaWizardModal`, `RecordExpenseModal`, `QuickActionMenu`, `TimelineDrawer`, `DocumentCapturePlaceholder`).
- `src/pages/branch/` — Screens `BR-01` through `BR-10` (`/branch/dashboard` .. `/branch/reports`).
- `src/pages/admin/` — Main Admin / HQ Portal (`/admin/dashboard`, `/admin/customers`, `/admin/customers/:id`, and `HQ-04`..`HQ-16` placeholders).
- `src/pages/my/` — MySarafi Customer Portal (`/my/login`, `/my/activate`, `/my/forgot`, `/my/reset`, `/my/dashboard`, `/my/statements`, `/my/tracking`, `/my/beneficiaries`, `/my/profile`).
- `src/pages/dev/` — `/dev/design-system`, `/dev/demo-guide`, and `/dev/mailbox` (queued customer emails).
- `scripts/` — End-to-end Playwright verification suites (`verify*.mjs`).

## Dev Flags & Mock Credentials

- **Mock PIN (Staff / Manager / HQ):** `1234` (no OTP anywhere).
- `?dev=1` — Enables dev-only controls: branch switcher in the header, `"Simulate HQ Approve/Reject"` buttons on escalated items, `"Simulate HQ rate update"` on `BR-09`, and Day-Start toggle on `BR-01`.
- `?branch=UAE|Pakistan|KSA` — Sets the active branch on load.
- `?role=teller|manager` — Sets the active branch role (`Counter Teller` or `Branch Manager`).
- `?hqrole=main|backup|finance` — Sets the active HQ role (`Main Admin`, `HQ Backup Approver`, or `HQ Finance`).
- **Portal Switcher:** Use the `"Portal: ..."` (`Prototype: switch portal`) menu in any layout header to switch between Branch, HQ, and Customer portals while preserving in-memory stores.
- `?empty=1` — Renders empty states on supported screens.
- `?error=1` — Renders simulated error states with retry.
- `?daystart=pending` — Forces the current business day into `Pending` opening state.
- `?jam=1` — Simulates a printer jam on `ClosingPack` / mandatory print flows.
- `?tab=<tab>` — Deep-links directly to a tab on multi-tab pages (`BR-03`, `BR-04`).
- `FAKE_NOW=2026-12-04T19:55:00Z` — Environment variable read by Playwright verification scripts to override `window.Date` and verify branch-timezone independence.

## Verification Suites

All suites build and start a local Vite preview server automatically, then run Playwright DOM/text assertions:

```bash
node scripts/verify.mjs
node scripts/verify-interactions.mjs
node scripts/verify-phase3a.mjs
node scripts/verify-phase3b.mjs
node scripts/verify-phase4a.mjs
node scripts/verify-phase4b.mjs
node scripts/verify-phase5a.mjs
node scripts/verify-phase5b.mjs
node scripts/verify-phase6a.mjs
node scripts/verify-phase6b.mjs
node scripts/verify-phase7a.mjs
node scripts/verify-phase7b.mjs
node scripts/verify-phase8a.mjs

# Timezone / clock-independence test:
FAKE_NOW=2026-12-04T19:55:00Z node scripts/verify-phase8a.mjs
```

## Known Prototype Limitations

1. **In-memory state only:** All Zustand stores reset on full browser reload (`F5` / `page.goto`); there is no backend API, database, or `localStorage` persistence.
2. **Simulated HQ & Printer:** HQ approvals/rejections, HQ reference rate updates, camera/document capture (`DocumentCapturePlaceholder`), and printer jams are simulated locally (no real hardware, webcam, or HQ server).
3. **BR-01 S1 Dashboard Flow Cards:** The six flow summary cards (`Local Incoming/Outgoing AED/PKR/SAR`) on `BR-01` Section 1 use scaled illustrative mock totals (`getBranchFlowCards` in `src/mock/branch-dashboard.ts`) rather than summing live `ledgerStore` movements; `BR-01` S2 `"Unlinked Incoming Chits"` and S3 cash/bank positions are live-wired to `faxesStore` and `cashStore`.
4. **Static Notifications:** The header notification bell uses static mock notifications (`src/mock/notifications.ts`) and does not dynamically subscribe to all store mutations.
5. **Print A4:** Print buttons invoke `window.print()` with an A4 `PrintSheet` preview; actual PDF generation depends on the browser print dialog.

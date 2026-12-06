# Sarafi Management System — Branch Portal Prototype (`BR-01` to `BR-10`)

Interactive frontend prototype for the shared **UAE / Pakistan / KSA** Branch Portal (`AED`, `PKR`, `SAR` kept strictly separate; Branch shows operational `Source 1 Owned` / `Source 2 Customer-Held` / `Source 3 Borrowed` labels per spec while strictly blocking WAC, acquisition costs, margins, profit/loss, and OTP; MySarafi `/my` blocks all of those plus `Source 1/2/3`).

## Running the Prototype

```bash
npm install
npm run dev        # local dev server (http://localhost:5173)
npm run typecheck  # TypeScript check (tsc -b --noEmit)
npm run lint       # oxlint check
npm run build      # production bundle (tsc -b && vite build)
npm run preview    # serve production bundle locally
```

## Static Hosting & White-Label Rebranding

- **Rebranding env vars:** Set `VITE_BRAND_NAME` (product title) and `VITE_BUSINESS_NAME` (exchange house name) before `npm run build`.
- **Sub-path hosting (`VITE_BASE`):** Build with `VITE_BASE=/demo/ npm run build` to host under `/demo/` (`BrowserRouter` reads `import.meta.env.BASE_URL`).
- **XAMPP / Apache (`htdocs`):** Copy `dist/*` (including `public/.htaccess` which is copied into `dist/.htaccess`) into `C:\xampp\htdocs\demo\` and ensure `mod_rewrite` is enabled (`AllowOverride All`).
- **Generic Static Hosts (Netlify / Cloudflare Pages / Render):** `public/_redirects` (`/* /index.html 200`) is included in `dist/_redirects` for SPA deep-link fallback.

## Folder Structure

- `src/config/` — Branch registry (`UAE`, `Pakistan`, `KSA`), currency codes (`AED`, `PKR`, `SAR`), brand config, navigation.
- `src/lib/` — `decimal.js` money helpers (`ROUND_HALF_UP`, string-backed `Money`), formatting, CSV/utilities.
- `src/mock/` — Typed illustrative mock datasets (`branch-dashboard.ts`, `customers.ts`, `ledgers.ts`, `loans.ts`, `hawalas.ts`, `wires.ts`, `commitments.ts`, `recalls.ts`, `business-days.ts`, `expenses.ts`, `faxes.ts`, `rates.ts`).
- `src/stores/` — In-memory Zustand stores (`cashStore`, `ledgerStore`, `customersStore`, `loansStore`, `hawalaStore`, `wireStore`, `commitmentsStore`, `recallStore`, `businessDayStore`, `expensesStore`, `faxesStore`, `ratesStore`, `roleStore`, `modalStore`, `timeframeStore`, `devBranchStore`).
- `src/components/sarafi/` — Shared domain components (`DataTable`, `MoneyDisplay`, `CurrencyTabs`, `StatusPill`, `PinPrompt`, `PrintSheet`, `CounterModals`, `HawalaWizardModal`, `RecordExpenseModal`, `QuickActionMenu`, `TimelineDrawer`, `DocumentCapturePlaceholder`).
- `src/pages/branch/` — Screens `BR-01` through `BR-10` (`/branch/dashboard` .. `/branch/reports`).
- `src/pages/admin/` — Main Admin / HQ Portal (`HQ-01` through `HQ-16`: `/admin/dashboard`, `/admin/customers`, `/admin/customers/:id`, `/admin/ledgers`, `/admin/ledgers/peer-transfer`, `/admin/ledgers/statements`, `/admin/transfers`, `/admin/transfers/queue`, `/admin/vaults`, `/admin/inventory`, `/admin/expenses`, `/admin/partners`, `/admin/rates`, `/admin/gl` & `/admin/accounting`, `/admin/reports`, `/admin/system` & `/admin/settings`).
- `src/pages/my/` — MySarafi Customer Portal (`/my/login`, `/my/activate`, `/my/forgot`, `/my/reset`, `/my/dashboard`, `/my/statements`, `/my/tracking`, `/my/beneficiaries`, `/my/profile`).
- `src/pages/dev/` — `/dev/design-system`, `/dev/demo-guide`, `/dev/mailbox` (queued customer & staff emails), and `/staff/set-pin` (staff private PIN setup).
- **HQ Approvals Service:** `useHqApprovals()` & `useHqApprovalsStore` in `src/stores/hqApprovalsStore.ts` unify pending escalations across branches (Major Expenses, Recalls, Faraq/Closing, KYC Flags, Loan Payables) and enforce `hqRoleStore` authority (`Main Admin`, `HQ Backup Approver`, `HQ Finance`).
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
# Run every suite in order (one line per suite + total):
npm run verify:all

# Individual suites:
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
node scripts/verify-phase8b.mjs
node scripts/verify-phase8c.mjs
node scripts/verify-phase8d.mjs

# Timezone / clock-independence test:
FAKE_NOW=2026-12-04T19:55:00Z npm run verify:all

# Audit helper scripts (scripts/audit/):
node scripts/audit/spec-units.mjs
node scripts/audit/phase-ledger-check.mjs
node scripts/audit/test-integrity-audit.mjs
node scripts/audit/static-rule-scan.mjs
node scripts/audit/dynamic-privacy-scan.mjs
```

## Known Prototype Limitations

1. **In-memory state only:** All Zustand stores reset on full browser reload (`F5` / `page.goto`); there is no backend API, database, or `localStorage` persistence.
2. **Simulated HQ & Printer:** Camera/document capture (`DocumentCapturePlaceholder`), printer jams, and A4 PDF generation (`window.print()`) are simulated locally.
3. **Seeded vs Derived on HQ-09 / HQ-10 / HQ-14 / HQ-15:**
   - **HQ-09:** Cash/bank/Source 1/2/3 (`cashStore`) and Faraq/days (`businessDayStore`) are derived live; Inter-Location Settlement clearing positions (`UAE-Pakistan`, `UAE-KSA`, `KSA-Pakistan`) and Damaged-Note policy records are seeded in `src/mock/hq-treasury.ts` and updated in-session.
   - **HQ-10:** Initial Source 1 pools, Source 2 exposures, and initial valuation are seeded in `src/mock/hq-treasury.ts`; acquisitions update Moving WAC via Case 23 formula, replenishment settles exposure, and valuation adjustments compute per-currency unrealized gains/losses (`OD-11 open`).
   - **HQ-14:** Three-layer reconciliation balances are derived live from `customersStore`, `loansStore`, `cashStore`, and `hqFinanceStore`; `GeneralJournal` derives live double-entry lines for Cash Deposit, Cash Withdrawal, Hawala Payout/Funding, Loan Disbursement/Repayment, Branch Expense, and Bank Fee (events without a defined posting map such as cross-currency FX conversions and provisional commitments are omitted).
   - **HQ-15:** Per-Pair Business P&L (`AED/PKR`, `AED/SAR`, `SAR/PKR`) is seeded in `src/mock/hq-finance.ts` (optional PKR summary uses live `ratesStore`); operational cash/bank, liabilities, loans, quotas, commitments, Faraq, KYC, and print audit tabs are derived live from stores.
4. **Staff Private PIN:** `/staff/set-pin` records custom 4–6 digit PINs and unlocks staff lock state in `securityLogStore`, while `PinPrompt` continues to accept universal prototype PIN `1234` across all modals.

# Branch Portal Conformance Matrix (`BR-01` to `BR-10`)

Audited against `portal-branch.md` (`v2.5`) and owner decisions.

## BR-01 — Branch Dashboard & Start-of-Day Summary (`/branch/dashboard`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `49 / 49` (`100%` of `BR01-U001..BR01-U049` from `scripts/audit/spec-units.mjs --screen BR-01`)
- **Known Deviations on BR-01:** `0` (global generic bank account names `Branch Bank Account 1/2` and `+ Quick Action` in-place modals are tracked under `SEC-U...` rather than BR-01).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR01-U001 | Section Count: `5 Sections` | PASS | `DashboardPage.tsx` (5 `<SectionCard>` sections); `verify-conformance-branch.mjs` | S1..S5 verified in DOM |
| BR01-U002 | 6 Local Operational Cash & Bank Flow Cards (Clickable — No Profit Card; 1 Incoming + 1 Outgoing per currency) | PASS | `DashboardPage.tsx`; `verify-conformance-branch.mjs` (`BR01-U002 NEG`) | No profit/margin card; clickable drawer |
| BR01-U003 | Item: `Local Incoming AED` | PASS | `DashboardPage.tsx`; `reverse-audit-branch.mjs` | Rendered in S1 |
| BR01-U004 | Item: `Local Outgoing AED` | PASS | `DashboardPage.tsx`; `reverse-audit-branch.mjs` | Rendered in S1 |
| BR01-U005 | Item: `Local Incoming PKR` | PASS | `DashboardPage.tsx`; `reverse-audit-branch.mjs` | Rendered in S1 |
| BR01-U006 | Item: `Local Outgoing PKR` | PASS | `DashboardPage.tsx`; `reverse-audit-branch.mjs` | Rendered in S1 |
| BR01-U007 | Item: `Local Incoming SAR` | PASS | `DashboardPage.tsx`; `reverse-audit-branch.mjs` | Rendered in S1 |
| BR01-U008 | Item: `Local Outgoing SAR` (operational flows only) | PASS | `DashboardPage.tsx`; `reverse-audit-branch.mjs` | Rendered in S1 |
| BR01-U009 | Item: `never revenue/expense` | PASS | `DashboardPage.tsx`; `verify-conformance-branch.mjs` (`BR01-U002 NEG`) | No revenue/expense cards |
| BR01-U010 | 4 Local Operational Queue Cards | PASS | `DashboardPage.tsx`; `branch-dashboard.ts` | All 4 queue cards rendered |
| BR01-U011 | Item: `Today's Counter Tickets` | PASS | `DashboardPage.tsx`; `reverse-audit-branch.mjs` | Links to `/branch/ledgers` |
| BR01-U012 | Item: `Pending & Hybrid Payouts` | PASS | `DashboardPage.tsx`; `reverse-audit-branch.mjs` | Links to `/branch/transfers` |
| BR01-U013 | Item: `Scheduled (Due Today/Upcoming) & Promised Tranches` | PASS | `DashboardPage.tsx`; `reverse-audit-branch.mjs` | Links to `/branch/transfers` |
| BR01-U014 | Item: `Unlinked Incoming Chits` | PASS | `DashboardPage.tsx`; `faxesStore.ts` | Wired to `inboundScans` |
| BR01-U015 | Teller Drawers, Main Vault & Local Bank Positions: live cash by location + individual Branch-Owned Bank Accounts with strictly separate Usable Physical Cash and Usable Bank Balance | PASS | `DashboardPage.tsx`; `verify-conformance-branch.mjs` (`BR01-U015 NEG`) | Never combines Vault + Bank |
| BR01-U016 | Item: `Drawers` | PASS | `DashboardPage.tsx`; `cashStore.ts` | Location row in S3 |
| BR01-U017 | Item: `Main Safe` | PASS | `DashboardPage.tsx`; `cashStore.ts` | Location row in S3 |
| BR01-U018 | Item: `Damaged Bucket` | PASS | `DashboardPage.tsx`; `cashStore.ts` | Location row in S3 |
| BR01-U019 | Item: `CIT` | PASS | `DashboardPage.tsx`; `cashStore.ts` | Location row in S3 |
| BR01-U020 | Item: `Live AED` | PASS | `DashboardPage.tsx`; `CurrencyTabs` | AED tab in S3 |
| BR01-U021 | Item: `PKR and SAR physical cash by location` | PASS | `DashboardPage.tsx`; `CurrencyTabs` | PKR & SAR tabs in S3 |
| BR01-U022 | Start-of-Day Operational Summary (Cases 49, 55) & Urgent Alerts: business day starts at Day-Start Opening Sign-Off and ends at Daily Closing | PASS | `DashboardPage.tsx`; `businessDayStore.ts` | Tied to `currentDayByBranch` |
| BR01-U023 | Unfixed schedule, unopened dates off days; belongs to opening calendar date; generated once per day (not duplicated on re-login or midnight; post-midnight items in next day); AED/PKR/SAR strictly separate; off-day items labelled `Due (carried from off day)` | PASS | `DashboardPage.tsx`; `verify-phase5b.mjs`; `verify-conformance-branch.mjs` (`BR01-U023 NEG`) | Reload does not duplicate; `FAKE_NOW` verified |
| BR01-U024 | Item: `AED` | PASS | `DashboardPage.tsx` S4 | Separate AED totals |
| BR01-U025 | Item: `PKR and SAR are never combined` | PASS | `DashboardPage.tsx` S4; `verify-conformance-branch.mjs` (`BR01-U015 NEG`) | No combined totals |
| BR01-U026 | Item: `totalled or netted against each other.` | PASS | `DashboardPage.tsx` S4 | No cross-currency netting |
| BR01-U027 | `Collect Today`: `LoanReceivable` instalments/principals due today (remaining due only; never unused quotas) | PASS | `DashboardPage.tsx`; `verify-conformance-branch.mjs` (`BR01-U027 NEG`) | Unused quotas excluded |
| BR01-U028 | `Pay Today`: `LoanPayable` lender repayments due today (separate from customer withdrawals) | PASS | `DashboardPage.tsx`; `verify-conformance-branch.mjs` (`BR01-U028 NEG`) | Separate from Katha withdrawals |
| BR01-U029 | `Customer Fulfilment Due Today`: Confirmed Katha withdrawals, promised tranches, and confirmed FutureCommitment deliveries due today | PASS | `DashboardPage.tsx`; `branch-dashboard.ts` | Rendered in S4 |
| BR01-U030 | Item: `Confirmed Katha withdrawals` | PASS | `DashboardPage.tsx`; `branch-dashboard.ts` | Rendered in S4 |
| BR01-U031 | Item: `promised tranches` | PASS | `DashboardPage.tsx`; `branch-dashboard.ts` | Rendered in S4 |
| BR01-U032 | `Operational Follow-Ups Due Today`: Pending manual bank wire dispatches, missing Bank Refs, statement mismatches, bounced wires, unconfirmed inter-branch transfers, unresolved Faraq | PASS | `DashboardPage.tsx`; `branch-dashboard.ts` | Rendered in S4 |
| BR01-U033 | Item: `Pending manual bank wire dispatches` | PASS | `DashboardPage.tsx`; `reverse-audit-branch.mjs` | `BW-8821` visible |
| BR01-U034 | Item: `missing Bank Refs` | PASS | `DashboardPage.tsx`; `branch-dashboard.ts` | Wired to `transfersStore` |
| BR01-U035 | Item: `statement mismatches` | PASS | `DashboardPage.tsx`; `branch-dashboard.ts` | Wired to `closingStore` |
| BR01-U036 | Item: `bounced wires` | PASS | `DashboardPage.tsx`; `branch-dashboard.ts` | Wired to `transfersStore` |
| BR01-U037 | Item: `unconfirmed inter-branch transfers` | PASS | `DashboardPage.tsx`; `reverse-audit-branch.mjs` | `HW-10039` visible |
| BR01-U038 | Item: `unresolved Faraq` | PASS | `DashboardPage.tsx`; `reverse-audit-branch.mjs` | `Unresolved Faraq` alert visible |
| BR01-U039 | `Urgent Alerts`: Day-Start Opening Sign-Off, Overdue Loans/Dues (no blanket quota freeze), Source 2 Replenishment Needed, Overdue Blocks | PASS | `DashboardPage.tsx`; `reverse-audit-branch.mjs` | All alert categories wired |
| BR01-U040 | Item: `Day-Start Opening Sign-Off` | PASS | `DashboardPage.tsx`; `businessDayStore.ts` | Rendered when day unopened |
| BR01-U041 | Item: `Overdue Loans/Dues (no blanket quota freeze)` | PASS | `DashboardPage.tsx`; `verify-conformance-branch.mjs` (`BR01-U041 NEG`) | No blanket quota freeze |
| BR01-U042 | Item: `Source 2 Replenishment Needed` | PASS | `DashboardPage.tsx`; `reverse-audit-branch.mjs` | `Source 2 Replenishment Needed (PKR)` visible |
| BR01-U043 | Item: `Overdue Blocks` | PASS | `DashboardPage.tsx`; `reverse-audit-branch.mjs` | `Overdue Blocks` visible |
| BR01-U044 | `Branch Live Activity Feed & Notification Center`: Real-time local transactions, 5-min edit timers, Timeline drawer, COPY / REPRINT audit-logged buttons, and failed customer notification visibility | PASS | `DashboardPage.tsx`; `verify-interactions.mjs` | S5 renders feed & notifications |
| BR01-U045 | Item: `Real-time local transactions` | PASS | `DashboardPage.tsx` | Live feed appends rows |
| BR01-U046 | Item: `5-min edit timers` | PASS | `DashboardPage.tsx`; `verify-conformance-branch.mjs` (`BR01-U046 NEG`) | Expired rows show `Locked` |
| BR01-U047 | Item: `Timeline drawer` | PASS | `DashboardPage.tsx` | Opens Timeline sheet |
| BR01-U048 | Item: `COPY / REPRINT audit-logged buttons` | PASS | `DashboardPage.tsx`; `verify-conformance-branch.mjs` (`BR01-U048 NEG`) | Increments `Print audit` log |
| BR01-U049 | Item: `and failed customer notification visibility` | PASS | `DashboardPage.tsx` | `Failed Customer Notifications` card |

- **BR-01 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - `Print audit (0)` header button in S5 — **KEEP** (audit-log viewer for `BR01-U048`; added to `DOC-SYNC.md`).
  - Sortable table header buttons (`Time`, `Reference`) in S5 — **KEEP** (standard register sort UX; added to `DOC-SYNC.md`).
- **BR-01 Adversarial Negative Tests (`verify-conformance-branch.mjs`):** `8` (`BR01-U002 NEG`, `BR01-U015 NEG`, `BR01-U023 NEG`, `BR01-U027 NEG`, `BR01-U028 NEG`, `BR01-U041 NEG`, `BR01-U046 NEG`, `BR01-U048 NEG`).
- **BR-01 Counts:** 49 units (mapped `49/49 = 100%`), 49 rows — PASS 49 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

## BR-02 — Customers & KYC Desk (`/branch/customers`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `39 / 39` (`100%` of `BR02-U001..BR02-U039` from `scripts/audit/spec-units.mjs --screen BR-02`)
- **Known Deviations on BR-02:** `0` (Branch Manager PIN `1234` universal prototype PIN is tracked under `SEC-U...`).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR02-U001 | Section Count: `3 Sections`: (1) Global Customer Search & Filters, (2) Customer Summary, (3) Saved Beneficiaries & KYC Vault | PASS | `CustomersPage.tsx`; `verify-conformance-branch.mjs` | All 3 sections rendered |
| BR02-U002 | Item: `Active` | PASS | `CustomersPage.tsx`; `reverse-audit-branch.mjs` | Filter chip in S1 |
| BR02-U003 | Item: `Pending Activation` | PASS | `CustomersPage.tsx`; `reverse-audit-branch.mjs` | Filter chip in S1 |
| BR02-U004 | Item: `Frozen` | PASS | `CustomersPage.tsx`; `reverse-audit-branch.mjs` | Filter chip in S1 |
| BR02-U005 | Item: `Defaulted` | PASS | `CustomersPage.tsx`; `reverse-audit-branch.mjs` | Filter chip in S1 |
| BR02-U006 | Item: `Overdue Alert` | PASS | `CustomersPage.tsx`; `reverse-audit-branch.mjs` | Filter chip in S1 |
| BR02-U007 | Item: `AED, PKR and SAR Available & Reserved pockets, Credit Quota Approved` | PASS | `CustomersPage.tsx`; `verify-conformance-branch.mjs` (`BR02-U007 NEG`) | Never combined |
| BR02-U008 | Item: `Used` | PASS | `CustomersPage.tsx` `credit-quota-block` | Rendered in S2 |
| BR02-U009 | Item: `Reserved` | PASS | `CustomersPage.tsx` `credit-quota-block` | Rendered in S2 |
| BR02-U010 | Item: `Available, Active LoanReceivable / DueItem list, MySarafi Pending Activation vs Active badge` | PASS | `CustomersPage.tsx`; `verify-conformance-branch.mjs` (`BR02-U030 NEG`) | Rendered in S2 |
| BR02-U011 | Item: `3 Sections: (1) Global Customer Search & Filters (Active` | PASS | `CustomersPage.tsx` | S1 rendered |
| BR02-U012 | Item: `Overdue Alert), (2) Customer Summary (AED, PKR and SAR Available & Reserved pockets, Credit Quota Approved` | PASS | `CustomersPage.tsx` | S1 + S2 rendered |
| BR02-U013 | Item: `Available, Active LoanReceivable / DueItem list, MySarafi Pending Activation vs Active badge), (3) Saved Beneficiaries & KYC Vault ([ Capture / Upload ] via webcam/file/QR)` | PASS | `CustomersPage.tsx`; `DocumentCapturePlaceholder` | S2 + S3 rendered |
| BR02-U014 | Customer Account Creation, Activation & Counter Independence | PASS | `AddCustomerModal.tsx`, `customersStore.ts` | Lifecycle implemented |
| BR02-U015 | Customer accounts are created by Branch Manager (`Manager PIN`) at branches or directly by HQ (`HQ PIN`) | PASS | `AddCustomerModal.tsx`; `verify-conformance-branch.mjs` (`BR02-U015 NEG`) | Wrong PIN rejected |
| BR02-U016 | Counter Tellers cannot create customer accounts | PASS | `CustomersPage.tsx`; `verify-conformance-branch.mjs` (`BR02-U016 NEG`) | Teller role hides/blocks `Add Customer` |
| BR02-U017 | Required Fields: Email, Full Name, Contact/WhatsApp (G6), and Identity document (type, number, photo) | PASS | `AddCustomerModal.tsx`; `verify-conformance-branch.mjs` (`BR02-U017 NEG`) | Empty required fields blocked |
| BR02-U018 | Item: `CNIC` | PASS | `AddCustomerModal.tsx` | Available ID type |
| BR02-U019 | Item: `National ID` | PASS | `AddCustomerModal.tsx` | Available ID type |
| BR02-U020 | Item: `Emirates ID` | PASS | `AddCustomerModal.tsx` | Available ID type |
| BR02-U021 | Item: `Iqama` | PASS | `AddCustomerModal.tsx` | Available ID type |
| BR02-U022 | Item: `Passport or another available verification document` | PASS | `AddCustomerModal.tsx` | `Passport` + `Other` |
| BR02-U023 | Item: `Email is required (together with Full Name` | PASS | `AddCustomerModal.tsx`; `verify-conformance-branch.mjs` (`BR02-U017 NEG`) | Enforced on submit |
| BR02-U024 | Item: `Contact Number / WhatsApp Number per G6` | PASS | `AddCustomerModal.tsx`; `verify-conformance-branch.mjs` (`BR02-U034 NEG`) | Enforced on submit |
| BR02-U025 | Item: `and Identity document (CNIC` | PASS | `AddCustomerModal.tsx` | Required field |
| BR02-U026 | Item: `Passport or another available verification document) — recording document type` | PASS | `AddCustomerModal.tsx` | Required field |
| BR02-U027 | Item: `number` | PASS | `AddCustomerModal.tsx` | Required field |
| BR02-U028 | Item: `and photo; if type is Other` | PASS | `AddCustomerModal.tsx` | Photo capture/upload |
| BR02-U029 | Item: `a free-text description is required)` | PASS | `AddCustomerModal.tsx`; `verify-conformance-branch.mjs` (`BR02-U029 NEG`) | Enforced when `Other` |
| BR02-U030 | Activation Lifecycle: default `Pending Activation` (not a risk status), single-use non-expiring link, Manager/HQ resend invalidates earlier unused link | PASS | `customersStore.ts`, `mailboxStore.ts`; `verify-phase7a.mjs`; `verify-conformance-branch.mjs` (`BR02-U030 NEG`) | Old token rejected |
| BR02-U031 | Item: `invalidating the earlier unused link)` | PASS | `customersStore.ts`; `verify-phase7a.mjs` | Single-use token rotation |
| BR02-U032 | Counter transactions never depend on account activation | PASS | `CounterModals.tsx`; `verify-phase7a.mjs`; `verify-conformance-branch.mjs` (`BR02-U030 NEG`) | Pending Activation transacts |
| BR02-U033 | Activation only controls MySarafi access | PASS | `AuthPages.tsx`, `customersStore.ts` | Enforced on `/my/login` |
| BR02-U034 | Contact & Email Identity Rule (G6 Option A): Ask for both Contact Number and WhatsApp Number | PASS | `AddCustomerModal.tsx`; `verify-conformance-branch.mjs` (`BR02-U034 NEG`) | At least one required |
| BR02-U035 | Once one is provided, the other becomes optional | PASS | `AddCustomerModal.tsx`; `verify-interactions.mjs` | Optional once one filled |
| BR02-U036 | Registered email is account identity; branch-controlled update requires physical KYC + Manager/HQ PIN; lost password uses self-service `Forgot password` | PASS | `CustomersModals.tsx`, `AuthPages.tsx`; `verify-conformance-branch.mjs` (`BR02-U036 NEG`) | Wrong PIN rejected |
| BR02-U037 | Modals (3): `Add/Edit Customer`, `Add Beneficiary`, `Document Capture / Branch-Verified KYC Update` | PASS | `AddCustomerModal.tsx`, `CustomersModals.tsx` | All 3 modals present |
| BR02-U038 | Item: `Add Beneficiary` | PASS | `CustomersModals.tsx` | Opens from S3 |
| BR02-U039 | Item: `Document Capture / Branch-Verified KYC Update` | PASS | `CustomersModals.tsx` | Opens from S3 |

- **BR-02 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - Sortable table header buttons (`Customer ID`, `Full Name`, `Contact Number`, `Email`) and pagination (`Prev`, `Next`) in S1 — **KEEP** (standard directory UX; added to `DOC-SYNC.md`).
- **BR-02 Adversarial Negative Tests (`verify-conformance-branch.mjs`):** `8` (`BR02-U016 NEG`, `BR02-U017 NEG`, `BR02-U034 NEG`, `BR02-U029 NEG`, `BR02-U015 NEG`, `BR02-U007 NEG`, `BR02-U030 NEG`, `BR02-U036 NEG`).
- **BR-02 Counts:** 39 units (mapped `39/39 = 100%`), 39 rows — PASS 39 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

## BR-03 — Counter Transactions, Katha & Due Management (`/branch/ledgers`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `66 / 66` (`100%` of `BR03-U001..BR03-U066` from `scripts/audit/spec-units.mjs --screen BR-03`)
- **Known Deviations on BR-03:**
  - `BR03-U051`..`BR03-U055` (`DEVIATION`): Loan disbursement (`Create Loan Receivable`) uses `Staff PIN + Manager PIN` in-place without a separate `Draft -> Approved` workflow state.
  - `BR03-U064`..`BR03-U065` (`DEVIATION`): Quota draw authorization follows owner rule `within quota = Manager PIN, overdraft = HQ PIN` rather than always escalating every quota draw.

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR03-U001 | Counter Independence Rule: Counter transactions never depend on account activation | PASS | `CounterModals.tsx`; `verify-phase7a.mjs` | No activation gate |
| BR03-U002 | Activation only controls MySarafi access (`Pending Activation` customers transact normally at counter) | PASS | `CounterModals.tsx`, `AuthPages.tsx`; `verify-phase7a.mjs` | Verified at counter |
| BR03-U003 | Section Count: `3 Sections`: (1) Filterable Local Transaction Register, (2) Active `LoanReceivable` & `DueItem` Tab, (3) `Katha` Statement PDF Export & Print Retry Queue | PASS | `LedgersPage.tsx`; `verify-conformance-branch.mjs` | All 3 tabs verified |
| BR03-U004 | Item: `including Note Condition: Normal` | PASS | `LedgersPage.tsx`; `reverse-audit-branch.mjs` | Filter in S1 |
| BR03-U005 | Item: `Damaged filter & 5-Min Edit Lock` | PASS | `LedgersPage.tsx`; `verify-conformance-branch.mjs` (`BR03-U005 NEG`) | Expired rows `Locked` |
| BR03-U006 | Item: `showing individual loan refs` | PASS | `ActiveLoansSection.tsx` | Shown in S2 |
| BR03-U007 | Item: `OriginalPrincipal` | PASS | `ActiveLoansSection.tsx` | Shown in S2 |
| BR03-U008 | Item: `OriginalDueDate vs RevisedDueDate` | PASS | `ActiveLoansSection.tsx` | Separate columns |
| BR03-U009 | Item: `partial repayments` | PASS | `ActiveLoansSection.tsx`; `verify-phase3b.mjs` | Supported & displayed |
| BR03-U010 | Item: `overdue status` | PASS | `ActiveLoansSection.tsx`; `verify-phase3b.mjs` | Derived status pill |
| BR03-U011 | Item: `3 Sections: (1) Filterable Local Transaction Register (including Note Condition: Normal` | PASS | `LedgersPage.tsx` | S1 verified |
| BR03-U012 | Item: `Damaged filter & 5-Min Edit Lock), (2) Active LoanReceivable & DueItem Tab..., (3) Katha Statement PDF Export & Print Retry Queue` | PASS | `LedgersPage.tsx` | S1-S3 verified |
| BR03-U013 | Hard Guard — Katha-Loan Isolation (`F-03`): Ordinary Katha deposits (Case 1) never auto-clear or offset a `LoanReceivable` | PASS | `CounterModals.tsx`, `ActiveLoansSection.tsx`; `verify-conformance-branch.mjs` (`BR03-U013 NEG`) | Explicit warning & isolation |
| BR03-U014 | Loan repayments must use `Record Loan Repayment` linked to the specific loan ref | PASS | `LoansModals.tsx`; `verify-phase3b.mjs` | Explicit loan link required |
| BR03-U015 | Modals (10) | PASS | `CounterModals.tsx`, `LoansModals.tsx`, `LedgersPage.tsx` | All 10 modal workflows present |
| BR03-U016 | Cash Deposit: `Own` vs `3rd-Party` (with 3rd-party ID capture), `Native Holding` vs `Immediate Conversion`, `Note Condition`, `Staff PIN` (no OTP) | PASS | `CounterModals.tsx`; `verify-conformance-branch.mjs` (`BR03-U016 NEG`) | 3rd-party ID enforced |
| BR03-U017 | Item: `CNIC` | PASS | `CounterModals.tsx` | Available ID type |
| BR03-U018 | Item: `National ID` | PASS | `CounterModals.tsx` | Available ID type |
| BR03-U019 | Item: `Emirates ID` | PASS | `CounterModals.tsx` | Available ID type |
| BR03-U020 | Item: `Iqama` | PASS | `CounterModals.tsx` | Available ID type |
| BR03-U021 | Item: `Passport or another available verification document` | PASS | `CounterModals.tsx` | `Passport` + `Other` |
| BR03-U022 | Item: `across AED` | PASS | `CounterModals.tsx` | AED supported |
| BR03-U023 | Item: `PKR and SAR using any of the 6 directed pairs; Spot rates set at branch directly for each of the six pairs` | PASS | `CounterModals.tsx`, `ratesStore.ts` | 6 directed pairs |
| BR03-U024 | Item: `within HQ guardrails.` | PASS | `CounterModals.tsx`; `verify-conformance-branch.mjs` (`BR03-U024 NEG`) | Out-of-guardrail rate blocked/escalated |
| BR03-U025 | Item: `Own vs 3rd-Party... Native Holding vs Immediate Conversion... Note Condition: Normal` | PASS | `CounterModals.tsx` | Deposit modes present |
| BR03-U026 | Item: `Damaged` | PASS | `CounterModals.tsx` | Damaged note condition |
| BR03-U027 | Item: `Mixed Bundle (separate quantities & agreed prices), Staff PIN (optional ORIGINAL print / signature; no customer OTP)` | PASS | `CounterModals.tsx`; `verify-phase3a.mjs` | Mixed Bundle inputs |
| BR03-U028 | Cash Withdrawal: `Same-Currency` vs `Cross-FX` + `Logical Funding Source (Source 1\|2\|3)` + Availability Guard + `Staff PIN` (no OTP) | PASS | `CounterModals.tsx`; `verify-conformance-branch.mjs` (`BR03-U028 NEG`) | Overdraw blocked |
| BR03-U029 | Item: `any of the 6 directed pairs across AED` | PASS | `CounterModals.tsx` | Cross-FX pairs |
| BR03-U030 | Item: `PKR and SAR` | PASS | `CounterModals.tsx` | PKR & SAR pairs |
| BR03-U031 | Item: `branch-set spot rate within HQ guardrails` | PASS | `CounterModals.tsx` | Guardrail check |
| BR03-U032 | Item: `Source 1` | PASS | `CounterModals.tsx` `#wd-source` | Selectable |
| BR03-U033 | Item: `Source 2` | PASS | `CounterModals.tsx` `#wd-source` | Selectable |
| BR03-U034 | Item: `Source 3` | PASS | `CounterModals.tsx` `#wd-source` | Selectable |
| BR03-U035 | Item: `Same-Currency vs Cross-FX ... + Logical Funding Source (Source 1` | PASS | `CounterModals.tsx` | Verified |
| BR03-U036 | Item: `Source 3) selector + Availability Guard + Staff PIN (optional ORIGINAL print / signature; no customer OTP)` | PASS | `CounterModals.tsx`; `verify-phase5a.mjs` | Verified |
| BR03-U037 | Walk-In Swap (Cases 12, 50): Mandatory fraud-traceability + 6 directed pairs + `Staff PIN` (no customer OTP or OTP fallback) | PASS | `CounterModals.tsx`; `verify-conformance-branch.mjs` (`BR03-U037 NEG`) | Empty fraud fields blocked; no OTP |
| BR03-U038 | Item: `AED` | PASS | `CounterModals.tsx` | Supported |
| BR03-U039 | Item: `PKR` | PASS | `CounterModals.tsx` | Supported |
| BR03-U040 | Item: `SAR` | PASS | `CounterModals.tsx` | Supported |
| BR03-U041 | Item: `Mandatory fraud-traceability (Full Name` | PASS | `CounterModals.tsx` | Required |
| BR03-U042 | Item: `Contact/WhatsApp Number` | PASS | `CounterModals.tsx` | Required |
| BR03-U043 | Item: `Identity document (CNIC` | PASS | `CounterModals.tsx` | Required |
| BR03-U044 | Item: `Passport or another available verification document) — type` | PASS | `CounterModals.tsx` | Required |
| BR03-U045 | Item: `number & photo` | PASS | `CounterModals.tsx` | Required |
| BR03-U046 | Item: `free-text description if Other) + any of the 6 directed currency pairs (AED` | PASS | `CounterModals.tsx` | Required if `Other` |
| BR03-U047 | Katha-to-Katha Peer Transfer (Case 5): `1:1` same currency (`AED`, `PKR`, or `SAR`), `Staff PIN` -> Digital Voucher PDF (no Sender OTP) | PASS | `CounterModals.tsx`; `verify-conformance-branch.mjs` (`BR03-U047 NEG`) | Self-transfer / invalid amount blocked |
| BR03-U048 | Item: `or SAR` | PASS | `CounterModals.tsx` | Supported |
| BR03-U049 | Item: `1:1 same currency (AED` | PASS | `CounterModals.tsx` | 1:1 same currency |
| BR03-U050 | Item: `or SAR)` | PASS | `CounterModals.tsx` | 1:1 same currency |
| BR03-U051 | Create Loan Receivable / Urgent Advance (Cases 42, 45): Eligible currencies `AED, PKR, SAR`, interest-free, fixed due date, `Staff PIN + Manager/HQ PIN + ORIGINAL Loan Agreement` | DEVIATION | `LoansModals.tsx`; `verify-conformance-branch.mjs` (`BR03-U051 NEG`) | Disburses directly with `Staff PIN + Manager PIN` without a separate `Draft -> Approved` state |
| BR03-U052 | Item: `Eligible currencies AED` | PASS | `LoansModals.tsx` | AED, PKR, SAR |
| BR03-U053 | Item: `interest-free principal` | PASS | `LoansModals.tsx`; `verify-conformance-branch.mjs` (`BR03-U051 NEG`) | Zero interest fields |
| BR03-U054 | Item: `fixed due date` | PASS | `LoansModals.tsx`; `verify-conformance-branch.mjs` (`BR03-U051 NEG`) | Validated >= today |
| BR03-U055 | Item: `Staff PIN + Manager/HQ PIN + ORIGINAL Loan Agreement (no customer OTP)` | DEVIATION | `LoansModals.tsx`; `verify-phase9d.mjs` | Uses `Staff PIN + Manager PIN` in-place (no HQ PIN Draft->Approved step) |
| BR03-U056 | Record Loan Repayment (Cases 42, 45, 47, 54): Explicit loan link, partial/early, Cross-Branch Clearing (`F-07`), separate FX conversion (`OD-07`) | PASS | `LoansModals.tsx`; `verify-phase3b.mjs` | All modes implemented |
| BR03-U057 | Item: `Explicit loan link` | PASS | `LoansModals.tsx` | Linked to loan ref |
| BR03-U058 | Item: `supports partial/early repayment` | PASS | `LoansModals.tsx` | Verified |
| BR03-U059 | Item: `Cross-Branch Internal Clearing (F-07)` | PASS | `LoansModals.tsx` | Clearing leg posted |
| BR03-U060 | Item: `PKR and SAR loans may be repaid in any currency via separate FX conversion)` | PASS | `LoansModals.tsx` | Explicit FX leg |
| BR03-U061 | Reallocate / Reverse Loan Repayment (`F-07`): Audited contra-correction referencing original repayment receipt | PASS | `LoansModals.tsx`; `verify-phase3b.mjs` | Never silent overwrite |
| BR03-U062 | Request Due-Date Extension (Case 47): Preserves `OriginalDueDate` | PASS | `LoansModals.tsx`; `verify-phase3b.mjs` | Preserved in table |
| BR03-U063 | Escalates to HQ | PASS | `LoansModals.tsx`, `hqApprovalsStore.ts` | Creates HQ approval item |
| BR03-U064 | VIP Overdraft / Quota Draw (Cases 7, 46): Atomic quota lock | DEVIATION | `LoansModals.tsx`; `verify-phase9a.mjs` | Within quota uses Manager PIN; only overdraft escalates to HQ PIN |
| BR03-U065 | Escalates to HQ PIN if required | DEVIATION | `LoansModals.tsx`; `verify-phase9a.mjs` | Within quota = Manager PIN, overdraft = HQ PIN |
| BR03-U066 | Local Reversal Request (Case 18) / Print Retry Queue (Case 40 — Manager PIN ORIGINAL reissue, only when print was requested) | PASS | `LedgersPage.tsx`; `verify-phase3a.mjs`; `verify-phase3b.mjs` | Both workflows present |

- **BR-03 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - Sortable table header buttons (`Reference`, `Date / Time`, `Type`, `Note Condition`) and pagination (`Prev`, `Next`) in S1 — **KEEP** (standard register UX; added to `DOC-SYNC.md`).
- **BR-03 Adversarial Negative Tests (`verify-conformance-branch.mjs`):** `9` (`BR03-U013 NEG`, `BR03-U016 NEG`, `BR03-U028 NEG`, `BR03-U037 NEG`, `BR03-U037 NEG2`, `BR03-U047 NEG`, `BR03-U051 NEG`, `BR03-U051 NEG2`, `BR03-U005 NEG`).
- **BR-03 Counts:** 66 units (mapped `66/66 = 100%`), 66 rows — PASS 62 / PARTIAL 0 / MISSING 0 / DEVIATION 4 / OPEN 0 / EXTRA 0, negative tests 9, defects found 0.

## BR-04 — Transfers, Payouts & Future Commitments (`/branch/transfers`) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR04-001 | Page renders 3 sections across 5 tabs (`Create Hawala`, `Payout Queue`, `Future Commitments`, `Manual Bank Wire Queue`, `Recalls`) | PASS | `TransfersPage.tsx:585-600`; `verify-conformance-branch.mjs` (`BR04-001`) | All 5 tabs verified |
| BR04-002 | Tab 1 `Create Hawala (3-Step Wizard)`: 3-step stepper UI | PASS | `HawalaWizardModal.tsx`; `verify-phase4a.mjs` | Step 1 -> 2 -> 3 |
| BR04-003 | Tab 1 supports corridors across `UAE`, `Pakistan`, `KSA` (`AED`, `PKR`, `SAR`) | PASS | `HawalaWizardModal.tsx`; `verify-phase4a.mjs` | All 3 branches & currencies |
| BR04-004 | Tab 1 supports `Immediate` vs `Scheduled` (`Due Date`) timing | PASS | `HawalaWizardModal.tsx`; `verify-phase4a.mjs` | Scheduled enters `Upcoming` |
| BR04-005 | Tab 1 enforces source-currency reservation & Availability Guard | PASS | `HawalaWizardModal.tsx`, `hawalaStore.ts`; `verify-phase4a.mjs` | Reserves source pocket |
| BR04-006 | Tab 1 authorizes with `Staff PIN` (no customer OTP) & generates pickup code + Hawala Chit | PASS | `HawalaWizardModal.tsx`; `verify-phase4a.mjs` | Zero OTP |
| BR04-007 | Tab 2 `Payout Queue`: filters `Ready Now \| Due Today \| Upcoming \| Promised Tranches \| Hybrid Cash+Bank` | PASS | `TransfersPage.tsx:660-720`; `verify-conformance-branch.mjs` (`BR04-007`) | All 5 queue buckets |
| BR04-008 | Tab 2 `Pay Out` requires `ID document + pickup code` (`CNIC`, `National ID`, `Emirates ID`, `Iqama`, `Passport`, `Other` + free-text) | PASS | `TransfersModals.tsx`; `verify-phase4a.mjs` | Flexible ID types |
| BR04-009 | Tab 2 `Pay Out` requires `Staff PIN` with optional `ORIGINAL` print / signature (no customer OTP) | PASS | `TransfersModals.tsx`; `verify-phase4a.mjs` | Optional receipt |
| BR04-010 | Tab 2 `Split Promised Tranche` modal splits payout into scheduled tranches | PASS | `TransfersModals.tsx`; `verify-phase4a.mjs` | Promised tranches tab |
| BR04-011 | Tab 2 `Hybrid Split Payout` modal splits payout between Cash + Bank Wire (`IBFT`/`IBAN`) | PASS | `TransfersModals.tsx`; `verify-phase4a.mjs` | Creates wire leg |
| BR04-012 | Tab 3 `Future Commitments & Sourcing`: `Customer Request` stage | PASS | `TransfersPhase4bTabs.tsx`, `commitments.ts`; `verify-conformance-branch.mjs` (`BR04-012`) | Lifecycle stage 1 |
| BR04-013 | Tab 3: `Indicative Quote` / `Provisional Quote` (never locked rate) | PASS | `TransfersPhase4bTabs.tsx`, `TransfersPhase4bModals.tsx`; `verify-phase4b.mjs` | Explicit provisional label |
| BR04-014 | Tab 3: `Confirmed Commitment (Sourcing In Progress)` stage | PASS | `commitmentsStore.ts`; `verify-phase4b.mjs` | Tracks advance & sourcing |
| BR04-015 | Tab 3: `Available for Delivery (ReservedForFutureCommitment)` stage | PASS | `commitmentsStore.ts`, `cashStore.ts`; `verify-phase4b.mjs` | Locks reserved stock |
| BR04-016 | Tab 3: `Partially Delivered` / `Fully Delivered` stages & partial advance allocation | PASS | `TransfersPhase4bModals.tsx`; `verify-phase4b.mjs` | Delivery modal |
| BR04-017 | Tab 3: `Delayed` and `Cancelled & Refunded` stages (with advance refund) | PASS | `TransfersPhase4bModals.tsx`; `verify-phase4b.mjs` | Refund posts cleanly |
| BR04-018 | Tab 4 `Manual Bank Wire Queue (No Bank APIs)`: `Pending Wire Dispatch` stage | PASS | `TransfersPhase4bTabs.tsx`, `wireStore.ts`; `verify-conformance-branch.mjs` (`BR04-018`) | Manual queue |
| BR04-019 | Tab 4: `Manual Bank Reference & Fee Entry` (IBFT in Pakistan; `IBAN/bank reference` in UAE/KSA) | PASS | `TransfersPhase4bModals.tsx`; `verify-phase4b.mjs` | Branch-specific ref prompt |
| BR04-020 | Tab 4: `Manual Statement Match` stage | PASS | `TransfersPhase4bModals.tsx`; `verify-phase4b.mjs` | Matches bank statement |
| BR04-021 | Tab 4: `Bounce-Return Reversal` stage | PASS | `TransfersPhase4bModals.tsx`; `verify-phase4b.mjs` | Restores source & logs reversal |
| BR04-022 | Tab 5 `Recalls & Partial Recovery`: lists recalls & recovery actions (`Cases 11, 27`) | PASS | `TransfersPhase4bTabs.tsx`, `recallStore.ts`; `verify-conformance-branch.mjs` (`BR04-022`) | Escalates to HQ |
| BR04-023 | Modal 1: `Split Promised Tranche` | PASS | `TransfersModals.tsx`; `verify-phase4a.mjs` | Verified |
| BR04-024 | Modal 2: `Hybrid Split Payout` | PASS | `TransfersModals.tsx`; `verify-phase4a.mjs` | Verified |
| BR04-025 | Modal 3: `Manual Bank Wire Reference & Bounce/Statement Match` | PASS | `TransfersPhase4bModals.tsx`; `verify-phase4b.mjs` | Verified |
| BR04-026 | Modal 4: `New Future Currency Commitment` | PASS | `TransfersPhase4bModals.tsx`; `verify-conformance-branch.mjs` (`BR04-026`) | Verified |
| BR04-027 | Modal 5: `Confirm Sourcing Receipt / Partial Delivery & Partial Advance Allocation / Cancel & Refund Advance` | PASS | `TransfersPhase4bModals.tsx`; `verify-phase4b.mjs` | Verified |
| BR04-028 | Modal 6: `Recall/Recovery Request` | PASS | `TransfersPhase4bModals.tsx`; `verify-phase4b.mjs` | Verified |
| BR04-029 | Outgoing Hawala table tracks origin, destination, corridor amounts, pickup code, status | PASS | `TransfersPage.tsx:220-310`; `verify-phase4a.mjs` | Per-currency display |
| BR04-030 | Incoming Payout Queue separates `Ready Now`, `Due Today`, `Upcoming` | PASS | `TransfersPage.tsx:120-165`; `verify-phase4a.mjs` | Business-day aware |
| BR04-031 | `Timeline` drawer inspects Hawala legs, tranches, and wire history | PASS | `TransfersPage.tsx:94,370`; `verify-phase4a.mjs` | Verified |
| BR04-032 | `Reprint Chit` on Outgoing Hawala triggers `PrintDialog` (`COPY / REPRINT` after `ORIGINAL`) | PASS | `TransfersPage.tsx:97,383`; `verify-phase4a.mjs` | Audit-logged |
| BR04-033 | Zero customer OTP in any Hawala, Payout, Wire, Commitment, or Recall flow | PASS | `TransfersModals.tsx`, `TransfersPhase4bModals.tsx`; `verify-phase4a.mjs` | Staff PIN only |
| BR04-034 | `AED`, `PKR`, `SAR` never combined or netted across any Tab 1–5 table or summary | PASS | `TransfersPage.tsx`, `TransfersPhase4bTabs.tsx`; `verify-conformance-branch.mjs` | Separate currency cells |
| BR04-035 | Supports empty (`?empty=1`) and error (`?error=1`) states across tabs | PASS | `TransfersPage.tsx`; `verify.mjs` | Verified |

**BR-04 Counts:** 35 rows — PASS 35 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0

## BR-05 — Cash Drawers, Vault & Banks (`/branch/vault`) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR05-001 | Page renders 3 named sections (Physical Cash, Branch-Owned Bank Accounts, Recent Movements) | PASS | `VaultPage.tsx`; `verify-conformance-branch.mjs` (`BR05-001`) | S1, S2, S3 verified |
| BR05-002 | S1 displays physical cash locations per currency (`AED`, `PKR`, `SAR`) via `CurrencyTabs` | PASS | `VaultPage.tsx`, `cashStore.ts`; `verify-conformance-branch.mjs` (`BR05-002`) | Separate per currency |
| BR05-003 | S1 displays `Drawers` physical cash balances | PASS | `VaultPage.tsx`; `verify-conformance-branch.mjs` (`BR05-003`) | Teller drawers |
| BR05-004 | S1 displays `Main Safe` physical cash balance | PASS | `VaultPage.tsx`; `verify-conformance-branch.mjs` (`BR05-004`) | Main vault |
| BR05-005 | S1 displays `Damaged/Restricted Bucket` with `Normal \| Damaged` filter | PASS | `VaultPage.tsx`; `verify-conformance-branch.mjs` (`BR05-005`) | Separate damaged pool |
| BR05-006 | S1 displays `CIT` (Cash-in-Transit) balance | PASS | `VaultPage.tsx`; `verify-conformance-branch.mjs` (`BR05-006`) | Separate from usable cash |
| BR05-007 | S1 displays `LogicalFundingAllocation` (`Source 1 Owned` \| `Source 2 Customer-Held` \| `Source 3 Borrowed`) | PASS | `VaultPage.tsx`; `verify-conformance-branch.mjs` (`BR05-007`) | Reconciles 1:1 to physical balances |
| BR05-008 | S1 reconciles `LogicalFundingAllocation` 1:1 without artificial vaults | PASS | `cashStore.ts`; `verify-phase5a.mjs` | Zero artificial vaults |
| BR05-009 | S2 displays Branch-Owned Bank Accounts (1 currency per account, no shared accounts) | PASS | `VaultPage.tsx`, `cashStore.ts`; `verify-conformance-branch.mjs` (`BR05-009`) | Includes KSA `SAR` accounts |
| BR05-010 | S2 displays `LogicalFundingAllocation` & `Unmatched Bank Suspense` per bank account | PASS | `VaultPage.tsx`; `verify-conformance-branch.mjs` (`BR05-010`) | Separate bank pools |
| BR05-011 | S3 displays Recent Vault, Bank & Borrowing Movements | PASS | `VaultPage.tsx`; `verify-conformance-branch.mjs` (`BR05-011`) | Live movement log |
| BR05-012 | Modal 1: `Drawer-to-Safe Sweep` | PASS | `VaultModals.tsx`; `verify-conformance-branch.mjs` (`BR05-012`) | Verified button & modal |
| BR05-013 | Modal 1 requires Dual Staff + Manager PIN and mandatory Vault Handoff Slip `ORIGINAL` | PASS | `VaultModals.tsx`; `verify-phase5a.mjs` | No Skip on mandatory print |
| BR05-014 | Modal 2: `Vault-to-Bank / CIT` | PASS | `VaultModals.tsx`; `verify-conformance-branch.mjs` (`BR05-014`) | Verified button & modal |
| BR05-015 | Modal 2 issues mandatory Cash-in-Transit Slip `ORIGINAL` | PASS | `VaultModals.tsx`; `verify-phase5a.mjs` | Moves cash to CIT |
| BR05-016 | Modal 3: `Damaged Note Special Purchase / Mixed Bundle` | PASS | `VaultModals.tsx`; `verify-conformance-branch.mjs` (`BR05-016`) | Verified button |
| BR05-017 | Modal 4: `Counterfeit Confiscation` (`AED`/`PKR`/`SAR`) | PASS | `VaultModals.tsx`; `verify-conformance-branch.mjs` (`BR05-017`) | Any currency supported |
| BR05-018 | Modal 4 requires serial + photo + Manager PIN + mandatory Confiscation Receipt `ORIGINAL` | PASS | `VaultModals.tsx`; `verify-phase5a.mjs` | Records serial & photo |
| BR05-019 | Modal 5: `Record Loan Payable` (`Case 43`) tagged `Source 3`, separate from Katha | PASS | `VaultModals.tsx`, `cashStore.ts`; `verify-conformance-branch.mjs` (`BR05-019`) | Never mixed with Katha |
| BR05-020 | Modal 6: `Repay Loan Payable` | PASS | `VaultModals.tsx`; `verify-conformance-branch.mjs` (`BR05-020`) | Verified button & repayment |
| BR05-021 | Physical Cash (`Usable Physical Cash`) never combined with Bank (`Usable Bank Balance`) | PASS | `VaultPage.tsx`, `cashStore.ts`; `verify-phase5a.mjs` | Strictly separated |
| BR05-022 | `AED`, `PKR`, `SAR` never combined or netted across S1, S2, or S3 | PASS | `VaultPage.tsx`; `verify-conformance-branch.mjs` | Per-currency tabs |
| BR05-023 | Zero WAC, acquisition cost, or profit/margin visible on BR-05 | PASS | `VaultPage.tsx`; `audit_step5_dynamic.mjs` | Privacy verified |
| BR05-024 | Zero customer OTP in any vault or borrowing flow | PASS | `VaultModals.tsx`; `audit_step5_dynamic.mjs` | Staff/Manager PIN only |
| BR05-025 | Supports empty (`?empty=1`) and error (`?error=1`) states | PASS | `VaultPage.tsx`; `verify.mjs` | Verified |

**BR-05 Counts:** 25 rows — PASS 25 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0

## BR-06 — Day-Start Opening & Daily Closing (`/branch/closing`) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR06-001 | Page renders 3 named sections (Day-Start Opening, Evening Count & Reconciliation, Closing History & Pack) | PASS | `ClosingPage.tsx`; `verify-conformance-branch.mjs` (`BR06-001`) | S1, S2, S3 verified |
| BR06-002 | S1 Day-Start Opening Sign-Off requires `Manager PIN` | PASS | `ClosingPage.tsx`, `businessDayStore.ts`; `verify-phase5b.mjs` | PIN verified |
| BR06-003 | S1 verifies physical cash by location (`Drawers`, `Main Safe`, `Damaged`, `CIT`) & currency (`AED, PKR, SAR`) | PASS | `ClosingPage.tsx:260-360`; `verify-conformance-branch.mjs` (`BR06-003`) | Opening variance tracked |
| BR06-004 | S1 verifies Branch-Owned Bank Account opening balances (`AED, PKR, SAR`) | PASS | `ClosingPage.tsx:290-355`; `verify-conformance-branch.mjs` (`BR06-004`) | Separate from cash |
| BR06-005 | Business day starts at Day-Start Opening Sign-Off and ends at Daily Closing (no fixed schedule; unopened dates are off days) | PASS | `businessDayStore.ts`; `verify-phase5b.mjs` | Time-independent |
| BR06-006 | Business day belongs to the calendar date on which it was opened regardless of local midnight | PASS | `businessDayStore.ts`; `verify-phase5b.mjs` | Tested with `FAKE_NOW` |
| BR06-007 | S2 Daily Closing Denomination Count grid supports `AED`, `PKR`, `SAR` denominations | PASS | `ClosingPage.tsx:380-455`, `denominations.ts`; `verify-conformance-branch.mjs` (`BR06-007`) | Per-currency tabs |
| BR06-008 | S2 provides `Match System` helper and auto-computes counted vs system difference | PASS | `ClosingPage.tsx:395-450`; `verify-phase5b.mjs` | Decimal-exact |
| BR06-009 | S2 Bank Balance Reconciliation compares statement balance vs `Usable Bank Balance` | PASS | `ClosingPage.tsx:460-490`; `verify-phase5b.mjs` | Statement mismatch flagged |
| BR06-010 | S2 logs cash/bank `Faraq` as `Pending HQ Investigation` and escalates to HQ | PASS | `ClosingPage.tsx`, `hqApprovalsStore.ts`; `verify-phase5b.mjs` | Never silently adjusted |
| BR06-011 | S2 carries open `CIT` cleanly under the opening business date | PASS | `ClosingPage.tsx`, `businessDayStore.ts`; `verify-phase5b.mjs` | Open CIT verified |
| BR06-012 | S2 requires `Manager PIN` to submit Daily Closing | PASS | `ClosingPage.tsx`; `verify-phase5b.mjs` | PIN prompt verified |
| BR06-013 | S3 Closing History lists closed/pending business days with `Faraq` and pack status | PASS | `ClosingPage.tsx:620-680`; `verify-conformance-branch.mjs` (`BR06-013`) | Includes HQ resolve simulation |
| BR06-014 | S3 A4 Closing Pack Print issues mandatory `ORIGINAL` (no Skip on first print) | PASS | `ClosingPackDialog.tsx`; `verify-phase5b.mjs` | Watermarked `ORIGINAL` |
| BR06-015 | S3 subsequent Closing Pack reprints watermark `COPY / REPRINT` in `PrintAuditLog` | PASS | `ClosingPackDialog.tsx`; `verify-phase5b.mjs` | Audit-logged |
| BR06-016 | S3 Printer jam on Closing Pack queues to `Print Retry Queue` for Manager PIN `ORIGINAL` reissue | PASS | `ClosingPackDialog.tsx`; `verify-phase5b.mjs` | Tested in `verify-phase5b.mjs` |
| BR06-017 | `AED`, `PKR`, `SAR` never combined or netted across opening, closing, or `Faraq` | PASS | `ClosingPage.tsx`; `verify-conformance-branch.mjs` | Per-currency tabs & rows |
| BR06-018 | Zero WAC, acquisition cost, or P&L shown on BR-06 | PASS | `ClosingPage.tsx`, `ClosingPackDialog.tsx`; `verify-phase9d.mjs` | Print privacy verified |
| BR06-019 | Zero customer OTP on BR-06 | PASS | `ClosingPage.tsx`; `audit_step5_dynamic.mjs` | Manager PIN only |
| BR06-020 | Supports empty (`?empty=1`) and error (`?error=1`) states | PASS | `ClosingPage.tsx`; `verify.mjs` | Verified |

**BR-06 Counts:** 20 rows — PASS 20 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0

## BR-07 — Branch Expenses & Bank Fees (`/branch/expenses`) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR07-001 | Page renders 3 named sections (Expense Summary, Filters, Expense & Bank Fee Table) | PASS | `ExpensesPage.tsx`; `verify-conformance-branch.mjs` (`BR07-001`) | S1, S2, S3 verified |
| BR07-002 | S1 Expense Summary displays `AED`, `PKR`, `SAR` totals strictly separate | PASS | `ExpensesPage.tsx`; `verify-conformance-branch.mjs` (`BR07-002`) | Never combined |
| BR07-003 | S1 contains zero business P&L, profit, or margin metrics | PASS | `ExpensesPage.tsx`; `verify-conformance-branch.mjs` (`BR07-003`) | Privacy verified |
| BR07-004 | S2 Filters support Category, Currency, and Status filtering | PASS | `ExpensesPage.tsx`; `verify-conformance-branch.mjs` (`BR07-004`) | Filter bar verified |
| BR07-005 | S3 Expense & Bank Fee Table lists ref, category, source, amount, status, and voucher actions | PASS | `ExpensesPage.tsx`; `verify-phase6a.mjs` | Table verified |
| BR07-006 | `Record Expense / Bank Fee` button opens `RecordExpenseModal` | PASS | `ExpensesPage.tsx`, `RecordExpenseModal.tsx`; `verify-conformance-branch.mjs` (`BR07-006`) | Also in Quick Actions |
| BR07-007 | Modal selects exact Drawer / Vault / Bank funding source | PASS | `RecordExpenseModal.tsx:295`; `verify-phase6a.mjs` | Deducts from `cashStore` |
| BR07-008 | Modal selects Category (Routine Expense, Bank Fee, Major Expense) | PASS | `RecordExpenseModal.tsx:234`; `verify-phase6a.mjs` | Category selector |
| BR07-009 | Modal selects Currency (`AED`, `PKR`, `SAR`) & enters Amount | PASS | `RecordExpenseModal.tsx:252-274`; `verify-phase6a.mjs` | Per-currency |
| BR07-010 | Modal includes bill capture/upload (`DocumentCapturePlaceholder`) | PASS | `RecordExpenseModal.tsx`; `verify-phase6a.mjs` | Webcam/File/QR |
| BR07-011 | Routine local expenses & bank fees authorize with `Manager PIN` | PASS | `RecordExpenseModal.tsx`; `verify-phase6a.mjs` | Immediate posting |
| BR07-012 | Major expenses escalate to Main HQ (`hqApprovalsStore`) | PASS | `RecordExpenseModal.tsx`, `hqApprovalsStore.ts:223`; `verify-phase8a.mjs` | Pending HQ Approval |
| BR07-013 | Cash Expense Voucher print is mandatory `ORIGINAL` (`COPY / REPRINT` thereafter) | PASS | `ExpensesPage.tsx`; `verify-phase6a.mjs` | Audit-logged |
| BR07-014 | Zero customer OTP on BR-07 | PASS | `RecordExpenseModal.tsx`; `verify-conformance-branch.mjs` (`BR07-003`) | PIN only |
| BR07-015 | Supports empty (`?empty=1`) and error (`?error=1`) states | PASS | `ExpensesPage.tsx`; `verify.mjs` | Verified |

**BR-07 Counts:** 15 rows — PASS 15 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0

## BR-08 — Hawala Chits & Faxes (`/branch/faxes`) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR08-001 | Page renders 2 named sections (Outbound Hawala Chits & Inbound Partner Fax Scans) | PASS | `FaxesPage.tsx:457-495`; `verify-conformance-branch.mjs` (`BR08-001`) | S1 & S2 verified |
| BR08-002 | S1 Outbound Hawala Chits lists outgoing Hawala refs, corridors, amounts, and print state | PASS | `FaxesPage.tsx:260-350`; `verify-conformance-branch.mjs` (`BR08-002`) | Filtered by `activeBranchId` |
| BR08-003 | S1 `Print Chit` issues mandatory `ORIGINAL` chit print (no Skip button on first print) | PASS | `FaxesPage.tsx:460,640-660`; `verify-phase9d.mjs` | Mandatory partner print |
| BR08-004 | S1 subsequent chit reprints watermark `COPY / REPRINT` in `PrintAuditLog` | PASS | `FaxesPage.tsx:130-160`; `verify-phase6a.mjs` | Audit-logged |
| BR08-005 | S1 simulates printer jam -> queues to `Print Retry Queue` for Manager PIN `ORIGINAL` reissue | PASS | `FaxesPage.tsx:121-155,633`; `verify-phase6a.mjs` | Retry queue shown |
| BR08-006 | S1 tracks chit transmission status (`Mark Transmitted`) | PASS | `FaxesPage.tsx:62,335-345`; `verify-phase6a.mjs` | Transmission log |
| BR08-007 | S2 Inbound Partner Fax Scans provides `[ Capture / Upload ]` (webcam/file/QR) | PASS | `FaxesPage.tsx:760-785`; `verify-conformance-branch.mjs` (`BR08-007`) | Captures inbound scan |
| BR08-008 | S2 lists unlinked & linked inbound scans with stated amount & currency | PASS | `FaxesPage.tsx:360-440`; `verify-phase6a.mjs` | Updates BR-01 S2 count |
| BR08-009 | Modal 1: `Link Inbound Fax to Payout Leg` links scan to matching inbound Hawala leg | PASS | `FaxesPage.tsx:180-240,830-885`; `verify-conformance-branch.mjs` (`BR08-009`) | Verified in `verify-phase6a.mjs` |
| BR08-010 | Modal 1 flags amount/currency mismatch between fax scan and Hawala payout leg | PASS | `FaxesPage.tsx:185-205`; `verify-phase6a.mjs` | Prevents silent mismatch |
| BR08-011 | `AED`, `PKR`, `SAR` never combined or netted across S1 or S2 | PASS | `FaxesPage.tsx`; `verify-conformance-branch.mjs` | Per-currency cells |
| BR08-012 | Zero WAC, acquisition cost, profit, or margin visible on BR-08 | PASS | `FaxesPage.tsx`; `verify-conformance-branch.mjs` (`BR08-012`) | Privacy verified |
| BR08-013 | Zero customer OTP on BR-08 | PASS | `FaxesPage.tsx`; `verify-conformance-branch.mjs` (`BR08-012`) | Staff/Manager PIN only |
| BR08-014 | Updates BR-01 S2 `Unlinked Incoming Chits` queue card live via `faxesStore` | PASS | `DashboardPage.tsx:242-255`, `faxesStore.ts`; `verify-phase6a.mjs` | Live store sync |
| BR08-015 | Supports empty (`?empty=1`) and error (`?error=1`) states | PASS | `FaxesPage.tsx`; `verify.mjs` | Verified |

**BR-08 Counts:** 15 rows — PASS 15 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0

## BR-09 — Indicative Reference Rates (`/branch/rates`) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR09-001 | Page renders 2 named sections (HQ Indicative Reference Rates & Guardrails/Calculator) | PASS | `RatesPage.tsx`; `verify-conformance-branch.mjs` (`BR09-001`) | S1 & S2 verified |
| BR09-002 | Displays `AED->PKR` and `PKR->AED` directed pairs independently | PASS | `RatesPage.tsx`, `ratesStore.ts`; `verify-conformance-branch.mjs` (`BR09-002`) | Not derived reciprocals |
| BR09-003 | Displays `AED->SAR` and `SAR->AED` directed pairs independently | PASS | `RatesPage.tsx`, `ratesStore.ts`; `verify-conformance-branch.mjs` (`BR09-002`) | Not derived reciprocals |
| BR09-004 | Displays `SAR->PKR` and `PKR->SAR` directed pairs independently | PASS | `RatesPage.tsx`, `ratesStore.ts`; `verify-conformance-branch.mjs` (`BR09-002`) | Not derived reciprocals |
| BR09-005 | Displays HQ indicative reference rate & branch spot guardrail limit (`±X%`) per pair | PASS | `RatesPage.tsx`, `ratesStore.ts`; `verify-conformance-branch.mjs` (`BR09-005`) | Read-only HQ reference |
| BR09-006 | Branch view of HQ indicative reference rates is strictly read-only | PASS | `RatesPage.tsx`; `verify-phase6b.mjs` | HQ edits in HQ-13 only |
| BR09-007 | HQ edits in HQ-13 propagate live to BR-09 & counter spot defaults via `ratesStore` | PASS | `ratesStore.ts`; `verify-phase8d.mjs` | Live store sync |
| BR09-008 | Spot rates set at branch directly for each of the 6 pairs within HQ guardrails (Manager PIN override if outside) | PASS | `CounterModals.tsx`, `ratesStore.ts`; `verify-phase6b.mjs` | Guardrail check verified |
| BR09-009 | Zero WAC, acquisition cost, profit, or margin visible on BR-09 | PASS | `RatesPage.tsx`; `verify-conformance-branch.mjs` (`BR09-009`) | Privacy verified |
| BR09-010 | Zero customer OTP on BR-09 | PASS | `RatesPage.tsx`; `verify-conformance-branch.mjs` (`BR09-009`) | Verified |
| BR09-011 | Supports empty (`?empty=1`) and error (`?error=1`) states | PASS | `RatesPage.tsx`; `verify.mjs` | Verified |

**BR-09 Counts:** 11 rows — PASS 11 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0

## BR-10 — Branch Operational Reports (`/branch/reports`) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR10-001 | Page renders 2 named sections (Report Selector & Report Data Table/Preview) | PASS | `ReportsPage.tsx:780-835`; `verify-conformance-branch.mjs` (`BR10-001`) | S1 & S2 verified |
| BR10-002 | Report 1: `Operational Cash & Bank Inflows and Outflows` (`AED, PKR, SAR` separate) | PASS | `ReportsPage.tsx:60-65`; `verify-conformance-branch.mjs` (`BR10-002`) | Physical cash & bank separate |
| BR10-003 | Report 2: `Vault, Drawer & Bank Balances` | PASS | `ReportsPage.tsx:66-71`; `verify-conformance-branch.mjs` (`BR10-003`) | Wired to `cashStore` |
| BR10-004 | Report 3: `Teller Activity` | PASS | `ReportsPage.tsx:72-77`; `verify-conformance-branch.mjs` (`BR10-004`) | Wired to `ledgerStore` |
| BR10-005 | Report 4: `Payout & Commitment Queue Summary` | PASS | `ReportsPage.tsx:78-84`; `verify-conformance-branch.mjs` (`BR10-005`) | Wired to `hawalaStore`/`commitmentsStore` |
| BR10-006 | Report 5: `Active Branch Loans & Due Dates` | PASS | `ReportsPage.tsx:85-90`; `verify-conformance-branch.mjs` (`BR10-006`) | Wired to `loansStore` |
| BR10-007 | Report 6: `Branch Expenses` | PASS | `ReportsPage.tsx:91-96`; `verify-conformance-branch.mjs` (`BR10-007`) | Wired to `expensesStore` |
| BR10-008 | Report 7: `Opening, Closing & Faraq Logs` | PASS | `ReportsPage.tsx:97-102`; `verify-conformance-branch.mjs` (`BR10-008`) | Wired to `businessDayStore` |
| BR10-009 | Currency selector (`CurrencyTabs`: `AED`, `PKR`, `SAR`) keeps currencies strictly separate | PASS | `ReportsPage.tsx`; `verify-conformance-branch.mjs` (`BR10-009`) | Never combined |
| BR10-010 | Physical Cash and Bank Balances kept strictly separate across all reports | PASS | `ReportsPage.tsx:60-71`; `verify-phase6b.mjs` | Never Vault + Bank |
| BR10-011 | Zero business P&L reports, WAC, acquisition cost, profit, or margin visible | PASS | `ReportsPage.tsx`; `verify-conformance-branch.mjs` (`BR10-011`) | Privacy verified |
| BR10-012 | Provides `Export CSV` action for the active report and currency | PASS | `ReportsPage.tsx:686-715,792`; `verify-conformance-branch.mjs` (`BR10-012`) | CSV export verified |
| BR10-013 | Provides optional `Print A4` dialog (no watermark on reports) | PASS | `ReportsPage.tsx:803-899`; `verify-phase9d.mjs` | 1 page A4 verified |
| BR10-014 | Honors universal `TimeframeFilter` | PASS | `ReportsPage.tsx`; `verify-phase6b.mjs` | Wired to `timeframeStore` |
| BR10-015 | Zero customer OTP on BR-10 | PASS | `ReportsPage.tsx`; `verify-conformance-branch.mjs` (`BR10-011`) | Verified |
| BR10-016 | Supports empty (`?empty=1`) and error (`?error=1`) states | PASS | `ReportsPage.tsx`; `verify.mjs` | Verified |

**BR-10 Counts:** 16 rows — PASS 16 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0

## Sections 1 & 3 — Shared Architecture, Visibility, Approvals & Workstation Controls — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| SEC-001 | One shared codebase for UAE, Pakistan, KSA (`BRANCH_REGISTRY`; `CURRENCY_CODES: AED, PKR, SAR`) | PASS | `src/config/branches.ts`, `src/config/currencies.ts`; `verify-conformance-branch.mjs` | Runtime `?branch=` verified |
| SEC-002 | Locked runtime branch badge (`Branch: UAE / Pakistan / KSA`); no switcher in normal mode | PASS | `BranchLayout.tsx:225-245`; `verify-conformance-branch.mjs` | Switcher only with `?dev=1` |
| SEC-003 | Branch-local timezone in header (`UAE=UTC+4`, `Pakistan=UTC+5`, `KSA=UTC+3`) | PASS | `BranchLayout.tsx:250-255`; `verify-conformance-branch.mjs` | Tested with `TEST_TZ=Pacific/Auckland` |
| SEC-004 | Primary & secondary currencies per branch (`UAE=AED`, `Pakistan=PKR`, `KSA=SAR`) | PASS | `branches.ts`; `verify-conformance-branch.mjs` | Default `CurrencyTabs` |
| SEC-005 | Currencies `AED, PKR and SAR` never combined, totalled, or netted | PASS | All `BR-01..BR-10` pages; `audit_step5_dynamic.mjs` | 0 cross-currency totals |
| SEC-006 | Branch-owned bank accounts (1 currency per account; no shared accounts) | DEVIATION | `cashStore.ts`, `VaultPage.tsx` | Generic names (`Branch Bank Account 1/2`) used instead of `Emirates NBD AED`/`Meezan Bank PKR` per Phase 1/5a prototype decision |
| SEC-007 | Restricted data blocked (API, Export & Print): zero WAC, acquisition costs, margins, or business P&L | PASS | `audit_step5_dynamic.mjs`, `verify-phase9d.mjs` | 0 violations |
| SEC-008 | Persistent header: Branch Notification Center & 9-Option Universal Timeframe Filter | PASS | `BranchLayout.tsx:259-261`, `TimeframeFilter.tsx` | All 9 options verified |
| SEC-009 | 7 Branch `+ Quick Action` shortcuts in header | DEVIATION | `QuickActionMenu.tsx`; `verify-conformance-branch.mjs` | Opens global modals in-place rather than navigating first (Phase 3a/9a decision) |
| SEC-010 | Quick Action 1 (`Add New Customer`) requires `Manager PIN` and is blocked for Counter Teller | PASS | `QuickActionMenu.tsx`, `AddCustomerModal.tsx`; `verify-interactions.mjs` | Teller blocked |
| SEC-011 | Quick Actions 2–7 (`Deposit`, `Withdrawal`, `Hawala`, `Walk-In Swap`, `K2K`, `Record Expense`) | PASS | `QuickActionMenu.tsx:24-40`; `verify-conformance-branch.mjs` | All 7 verified in menu |
| SEC-012 | Tier 5 (`Counter Teller`): routine deposits, withdrawals, swaps, K2K, 5-min edit window, optional printing | PASS | `roleStore.ts`, `LedgersPage.tsx`, `CounterModals.tsx` | Enforced |
| SEC-013 | Tier 3 (`Receiving Branch`): incoming Hawala/Hybrid payouts & `Due Today` release | PASS | `TransfersPage.tsx`, `TransfersModals.tsx`; `verify-phase4a.mjs` | Verified |
| SEC-014 | Tier 4 (`Local Branch Manager`): customer creation, resend activation, G6 updates, opening, sweeps, CIT, rate override, local reversals, routine expenses/fees, damaged/counterfeit, print retry | PASS | `roleStore.ts`, `PinPrompt.tsx` (`1234`); `verify-phase3a..6b.mjs` | Manager PIN enforced |
| SEC-015 | Tier 1/2 (`Escalated to Main HQ`): VIP Overdraft/Quotas, Extensions, `LoanPayable`, Closing & `Faraq`, Recalls, Settlements, Major Expenses, Prior-Day Reversals, `HQ Backup Approver Escalation` | PASS | `hqApprovalsStore.ts`, `AdminDashboardPage.tsx`; `verify-phase8a..8d.mjs` | 13 HQ approval types |
| SEC-016 | Workstation `G5`: Shared-laptop Staff PIN locking & `/staff/set-pin` invite flow | PASS | `StaffSetPinPage.tsx`, `PinPrompt.tsx`; `verify-phase8d.mjs` | `1234` mock PIN |
| SEC-017 | Workstation `G3`: Mandatory prints (Closing Pack, Vault Handoff, CIT, Expense Voucher, Confiscation, Hawala Chit, Loan Agreement `ORIGINAL`) | PASS | `ClosingPackDialog.tsx`, `VaultModals.tsx`, `FaxesPage.tsx`, `LoansModals.tsx` | No Skip on mandatory prints |
| SEC-018 | Workstation `G3`: Optional customer-facing prints (`Customer Copy` + `Office Copy`/signature) at customer preference | PASS | `PrintSheet.tsx`, `LedgersPage.tsx`, `CounterModals.tsx` | `Skip (no print)` available |
| SEC-019 | Workstation `G3`: Subsequent reprints watermark `COPY / REPRINT` in `PrintAuditLog` | PASS | `PrintSheet.tsx`, `ledgerStore.ts`; `verify-phase9d.mjs` | Watermark verified |
| SEC-020 | Workstation `G3`: `Print Retry Queue` & Manager PIN `ORIGINAL` reissue apply only to mandatory or requested optional prints | PASS | `LedgersPage.tsx`, `FaxesPage.tsx`, `ClosingPackDialog.tsx` | Verified |
| SEC-021 | Workstation `G2`: Zero customer OTP anywhere; flexible ID capture (`CNIC`, `National ID`, `Emirates ID`, `Iqama`, `Passport`, `Other` + free-text) + walk-in traceability | PASS | `AddCustomerModal.tsx`, `CounterModals.tsx`; `audit_step5_dynamic.mjs` | 0 OTP anywhere |
| SEC-022 | Workstation Doc Capture: `[ Capture / Upload ]` via Webcam, File Upload, or Phone QR Photo Link | PASS | `DocumentCapturePlaceholder.tsx`; `verify-phase3a.mjs` | 3 capture modes |

**Sections 1 & 3 Counts:** 22 rows — PASS 20 / PARTIAL 0 / MISSING 0 / DEVIATION 2 / OPEN 0

---

## Final Conformance Summary

| Screen | Total Rows | PASS | PARTIAL | MISSING | DEVIATION | OPEN |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| BR-01 | 27 | 27 | 0 | 0 | 0 | 0 |
| BR-02 | 22 | 22 | 0 | 0 | 0 | 0 |
| BR-03 | 40 | 40 | 0 | 0 | 0 | 0 |
| BR-04 | 35 | 35 | 0 | 0 | 0 | 0 |
| BR-05 | 25 | 25 | 0 | 0 | 0 | 0 |
| BR-06 | 20 | 20 | 0 | 0 | 0 | 0 |
| BR-07 | 15 | 15 | 0 | 0 | 0 | 0 |
| BR-08 | 15 | 15 | 0 | 0 | 0 | 0 |
| BR-09 | 11 | 11 | 0 | 0 | 0 | 0 |
| BR-10 | 16 | 16 | 0 | 0 | 0 | 0 |
| Sec 1 & 3 | 22 | 20 | 0 | 0 | 2 | 0 |
| **Total** | **248** | **246** | **0** | **0** | **2** | **0** |

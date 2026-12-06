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

## BR-04 — Transfers, Payouts & Future Commitments (`/branch/transfers`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `30 / 30` (`100%` of `BR04-U001..BR04-U030` from `scripts/audit/spec-units.mjs --screen BR-04`)
- **Known Deviations on BR-04:**
  - `BR04-U002` (`DEVIATION`): `HawalaWizardModal` accepts both `Cash at Counter` and `Katha` funding sources (documented for future spec alignment).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR04-U001 | Section Count: `3 Sections across 5 Tabs` | PASS | `TransfersPage.tsx`; `verify-conformance-branch.mjs` | All 5 tabs verified |
| BR04-U002 | `Create Hawala (3-Step Wizard)` (Cases 4, 20, 51, 52): Corridors across UAE/Pakistan/KSA, Immediate vs Scheduled, source reservation, Availability Guard, `Staff PIN` (no OTP) | DEVIATION | `HawalaWizardModal.tsx`; `verify-phase4a.mjs`; `verify-conformance-branch.mjs` (`BR04-U002 NEG`) | Accepts both `Cash at Counter` & `Katha`; zero OTP |
| BR04-U003 | Item: `Corridors across UAE` | PASS | `HawalaWizardModal.tsx` | UAE corridor |
| BR04-U004 | Item: `Pakistan and KSA (AED` | PASS | `HawalaWizardModal.tsx` | Pakistan & KSA corridors |
| BR04-U005 | Item: `PKR and SAR)` | PASS | `HawalaWizardModal.tsx` | AED, PKR, SAR |
| BR04-U006 | Item: `Immediate vs Scheduled` | PASS | `HawalaWizardModal.tsx`; `verify-phase4a.mjs` | Scheduled enters Upcoming |
| BR04-U007 | Item: `source-currency reservation` | PASS | `HawalaWizardModal.tsx`, `hawalaStore.ts` | Reserves source pocket |
| BR04-U008 | Item: `Availability Guard` | PASS | `HawalaWizardModal.tsx`; `verify-conformance-branch.mjs` (`BR04-U008 NEG`) | Overdraw / empty blocked |
| BR04-U009 | Item: `Staff PIN (no customer OTP)` | PASS | `HawalaWizardModal.tsx`; `verify-conformance-branch.mjs` (`BR04-U002 NEG`) | Zero OTP |
| BR04-U010 | `Payout Queue`: ID document + pickup code + `Staff PIN` (optional `ORIGINAL` print; no customer OTP) | PASS | `TransfersModals.tsx`; `verify-conformance-branch.mjs` (`BR04-U010 NEG`) | Wrong/missing pickup code or ID blocked |
| BR04-U011 | Item: `Ready Now` | PASS | `TransfersPage.tsx`; `reverse-audit-branch.mjs` | Filter bucket |
| BR04-U012 | Item: `Due Today` | PASS | `TransfersPage.tsx` | Filter bucket |
| BR04-U013 | Item: `Upcoming` | PASS | `TransfersPage.tsx`; `verify-conformance-branch.mjs` (`BR04-U013 NEG`) | Isolated from `Ready Now` |
| BR04-U014 | Item: `Promised Tranches` | PASS | `TransfersPage.tsx` | Filter bucket |
| BR04-U015 | Item: `Hybrid Cash+Bank` | PASS | `TransfersPage.tsx` | Filter bucket |
| BR04-U016 | Item: `CNIC` | PASS | `TransfersModals.tsx` | Available ID type |
| BR04-U017 | Item: `National ID` | PASS | `TransfersModals.tsx` | Available ID type |
| BR04-U018 | Item: `Emirates ID` | PASS | `TransfersModals.tsx` | Available ID type |
| BR04-U019 | Item: `Iqama` | PASS | `TransfersModals.tsx` | Available ID type |
| BR04-U020 | Item: `Passport or another available verification document` | PASS | `TransfersModals.tsx` | `Passport` + `Other` |
| BR04-U021 | Item: `ID document + pickup code (Identity document (CNIC` | PASS | `TransfersModals.tsx`; `verify-phase4a.mjs` | Verified |
| BR04-U022 | `Future Commitments & Sourcing` (Cases 44, 48): Customer Request -> Indicative/Provisional Quote (never locked rate) -> Confirmed -> Available -> Delivered / Delayed / Cancelled & Refunded | PASS | `TransfersPhase4bTabs.tsx`; `verify-conformance-branch.mjs` (`BR04-U022 NEG`) | Never shows locked rate |
| BR04-U023 | `Manual Bank Wire Queue (No Bank APIs)` (Cases 8, 33, 51, 52): Pending Wire Dispatch -> Manual Bank Ref & Fee Entry -> Manual Statement Match / Bounce-Return Reversal | PASS | `TransfersPhase4bTabs.tsx`; `verify-conformance-branch.mjs` (`BR04-U023 NEG`) | Zero Bank APIs; empty ref blocked |
| BR04-U024 | `Recalls & Partial Recovery` (Cases 11, 27) | PASS | `TransfersPhase4bTabs.tsx`, `recallStore.ts` | Escalates to HQ |
| BR04-U025 | Modals (6): Split Promised Tranche, Hybrid Split Payout, Manual Bank Wire Ref & Bounce/Statement Match, New Future Currency Commitment, Confirm Sourcing/Partial Delivery/Cancel, Recall/Recovery Request | PASS | `TransfersModals.tsx`, `TransfersPhase4bModals.tsx`; `verify-conformance-branch.mjs` (`BR04-U025 NEG`) | All 6 modals present |
| BR04-U026 | Item: `Split Promised Tranche` | PASS | `TransfersModals.tsx`; `verify-phase4a.mjs` | Verified |
| BR04-U027 | Item: `Hybrid Split Payout` | PASS | `TransfersModals.tsx`; `verify-phase4a.mjs` | Verified |
| BR04-U028 | Item: `Manual Bank Wire Reference & Bounce/Statement Match` | PASS | `TransfersPhase4bModals.tsx`; `verify-phase4b.mjs` | Verified |
| BR04-U029 | Item: `New Future Currency Commitment` | PASS | `TransfersPhase4bModals.tsx`; `verify-phase4b.mjs` | Verified |
| BR04-U030 | Item: `Recall/Recovery Request` | PASS | `TransfersPhase4bModals.tsx`; `verify-conformance-branch.mjs` (`BR04-U030 NEG`) | Empty reason / `<=0` blocked |

- **BR-04 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - Sortable table header buttons (`Ref`, `Created`, `Sender`, `Receiving Branch`, `Mode`) and pagination (`Prev`, `Next`) on Outgoing Hawalas — **KEEP** (standard table UX; added to `DOC-SYNC.md`).
- **BR-04 Adversarial Negative Tests (`verify-conformance-branch.mjs`):** `8` (`BR04-U002 NEG`, `BR04-U008 NEG`, `BR04-U010 NEG`, `BR04-U013 NEG`, `BR04-U022 NEG`, `BR04-U023 NEG`, `BR04-U025 NEG`, `BR04-U030 NEG`).
- **BR-04 Counts:** 30 units (mapped `30/30 = 100%`), 30 rows — PASS 29 / PARTIAL 0 / MISSING 0 / DEVIATION 1 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

## BR-05 — Cash Drawers, Vault & Banks (`/branch/vault`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `21 / 21` (`100%` of `BR05-U001..BR05-U021` from `scripts/audit/spec-units.mjs --screen BR-05`)
- **Known Deviations on BR-05:** `0` (generic seeded bank account names `Branch Bank Account 1/2` are tracked under `SEC-U...`).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR05-U001 | Section Count: `3 Sections`: (1) Physical Cash Locations + LogicalFundingAllocation reconciling 1:1, (2) Branch-Owned Bank Accounts, (3) Recent Vault/Bank/Borrowing Movements | PASS | `VaultPage.tsx`, `cashStore.ts`; `verify-conformance-branch.mjs` (`BR05-U001 NEG`) | S1, S2, S3 verified; never combines Cash + Bank |
| BR05-U002 | Item: `AED, PKR and SAR across Drawers, Main Safe, Damaged/Restricted Bucket with Normal` | PASS | `VaultPage.tsx`; `CurrencyTabs` | Normal filter & locations |
| BR05-U003 | Item: `Damaged filter, CIT` | PASS | `VaultPage.tsx` | Damaged filter & CIT |
| BR05-U004 | Item: `Source 1 Owned` | PASS | `VaultPage.tsx` | Reconciled in S1 & S2 |
| BR05-U005 | Item: `Source 2 Customer-Held` | PASS | `VaultPage.tsx` | Reconciled in S1 & S2 |
| BR05-U006 | Item: `Source 3 Borrowed` | PASS | `VaultPage.tsx` | Reconciled in S1 & S2 |
| BR05-U007 | Item: `1 currency per account` | PASS | `VaultPage.tsx`; `verify-conformance-branch.mjs` (`BR05-U007 NEG`) | Per-currency bank tables |
| BR05-U008 | Item: `including KSA SAR accounts configured at setup` | PASS | `VaultPage.tsx`, `cash.ts` | KSA SAR bank accounts present |
| BR05-U009 | Item: `with LogicalFundingAllocation & Unmatched Bank Suspense` | PASS | `VaultPage.tsx` | Suspense column in S2 |
| BR05-U010 | Item: `3 Sections: (1) Physical Cash Locations per currency...` | PASS | `VaultPage.tsx` | S1 verified |
| BR05-U011 | Item: `Damaged filter, CIT) + LogicalFundingAllocation...` | PASS | `VaultPage.tsx` | S1 verified |
| BR05-U012 | Item: `Source 3 Borrowed) reconciling 1:1... (2) Branch-Owned Bank Accounts... (3) Recent Movements` | PASS | `VaultPage.tsx` | S1-S3 verified |
| BR05-U013 | Modals (6): `Drawer-to-Safe Sweep`, `Vault-to-Bank / CIT`, `Damaged Note Special Purchase`, `Counterfeit Confiscation`, `Record Loan Payable`, `Repay Loan Payable` | PASS | `VaultModals.tsx` | All 6 modals present |
| BR05-U014 | Item: `Drawer-to-Safe Sweep (Dual Staff + Manager PIN)` | PASS | `VaultModals.tsx`; `verify-conformance-branch.mjs` (`BR05-U014 NEG`) | Empty/overdraw blocked |
| BR05-U015 | Item: `Vault-to-Bank / CIT` | PASS | `VaultModals.tsx`; `verify-conformance-branch.mjs` (`BR05-U015 NEG`) | Overdraw blocked |
| BR05-U016 | Item: `Damaged Note Special Purchase / Mixed Bundle` | PASS | `VaultModals.tsx`; `verify-conformance-branch.mjs` (`BR05-U016 NEG`) | Zero/invalid blocked |
| BR05-U017 | Item: `Counterfeit Confiscation (serial + photo + Manager PIN` | PASS | `VaultModals.tsx`; `verify-conformance-branch.mjs` (`BR05-U017 NEG`) | Serial & photo required |
| BR05-U018 | Item: `any currency AED/PKR/SAR)` | PASS | `VaultModals.tsx` | Currency selector AED/PKR/SAR |
| BR05-U019 | Item: `Record Loan Payable (Case 43 — tagged Source 3` | PASS | `VaultModals.tsx`; `verify-conformance-branch.mjs` (`BR05-U019 NEG`) | Tagged Source 3; invalid blocked |
| BR05-U020 | Item: `separate from Katha)` | PASS | `VaultPage.tsx`, `VaultModals.tsx` | Explicit separate table |
| BR05-U021 | Item: `Repay Loan Payable` | PASS | `VaultModals.tsx`; `verify-conformance-branch.mjs` (`BR05-U021 NEG`) | Over-repayment blocked |

- **BR-05 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - Sortable table headers (`Time`, `Ref`, `Type`, `Source`, `Staff`, `Status`, `Lender`, `Currency`, `Due Date`) and pagination (`Prev`, `Next`) — **KEEP** (standard table UX; added to `DOC-SYNC.md`).
- **BR-05 Adversarial Negative Tests (`verify-conformance-branch.mjs`):** `8` (`BR05-U001 NEG`, `BR05-U007 NEG`, `BR05-U014 NEG`, `BR05-U015 NEG`, `BR05-U016 NEG`, `BR05-U017 NEG`, `BR05-U019 NEG`, `BR05-U021 NEG`).
- **BR-05 Counts:** 21 units (mapped `21/21 = 100%`), 21 rows — PASS 21 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

## BR-06 — Day-Start Opening & Daily Closing (`/branch/closing`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `8 / 8` (`100%` of `BR06-U001..BR06-U008` from `scripts/audit/spec-units.mjs --screen BR-06`)
- **Known Deviations on BR-06:**
  - `BR06-U008` (`DEVIATION`): A4 Closing Pack Print opens as an in-app `ClosingPackDialog` preview modal and logs `ORIGINAL` / `COPY / REPRINT` + `Print Retry Queue` directly rather than a separate background PDF job queue.

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR06-U001 | Section Count: `3 Sections`: (1) Day-Start Opening Sign-Off, (2) Daily Closing Denomination Count & Bank Balance Reconciliation, (3) Closing History & A4 Closing Pack Print | PASS | `ClosingPage.tsx`; `verify-conformance-branch.mjs` (`BR06-U001 NEG`) | Cannot open duplicate day / close unopened day |
| BR06-U002 | Item: `Manager PIN verifying physical cash by location & currency AED` | PASS | `ClosingPage.tsx`; `verify-conformance-branch.mjs` (`BR06-U002 NEG`) | Wrong PIN `9999` rejected |
| BR06-U003 | Item: `PKR` | PASS | `ClosingPage.tsx`; `verify-conformance-branch.mjs` (`BR06-U003 NEG`) | PKR tab isolated |
| BR06-U004 | Item: `SAR + bank balances; Business day starts at Day-Start Opening Sign-Off and ends at Daily Closing; no fixed schedule` | PASS | `ClosingPage.tsx`, `businessDayStore.ts`; `verify-conformance-branch.mjs` (`BR06-U004 NEG`) | Zero WAC/profit/OTP |
| BR06-U005 | Item: `unopened dates are off days; business day belongs to opening calendar date and ends only at Daily Closing` | PASS | `businessDayStore.ts`; `verify-phase5b.mjs`; `verify-conformance-branch.mjs` (`BR06-U005 NEG`) | Faraq flagged on mismatch |
| BR06-U006 | Item: `regardless of local midnight.` | PASS | `businessDayStore.ts`; `verify-phase5b.mjs` (`FAKE_NOW`); `verify-conformance-branch.mjs` (`BR06-U006 NEG`) | Bank mismatch flagged |
| BR06-U007 | Item: `regardless of local midnight.)` | PASS | `ClosingPage.tsx`; `verify-conformance-branch.mjs` (`BR06-U007 NEG`) | Teller role blocked |
| BR06-U008 | Item: `(3) Closing History & A4 Closing Pack Print` | DEVIATION | `ClosingPackDialog.tsx`; `verify-phase5b.mjs`; `verify-conformance-branch.mjs` (`BR06-U008 NEG`) | In-app A4 `ClosingPackDialog` preview + audit log |

- **BR-06 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - `Timeline` button in S1, `Match System` helper button in S2, and sortable table headers / `Prev` / `Next` pagination in S3 — **KEEP** (operational convenience & standard table UX; added to `DOC-SYNC.md`).
- **BR-06 Adversarial Negative Tests (`verify-conformance-branch.mjs`):** `8` (`BR06-U001 NEG`, `BR06-U002 NEG`, `BR06-U003 NEG`, `BR06-U004 NEG`, `BR06-U005 NEG`, `BR06-U006 NEG`, `BR06-U007 NEG`, `BR06-U008 NEG`).
- **BR-06 Counts:** 8 units (mapped `8/8 = 100%`), 8 rows — PASS 7 / PARTIAL 0 / MISSING 0 / DEVIATION 1 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

## BR-07 — Branch Expenses & Bank Fees (`/branch/expenses`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `9 / 9` (`100%` of `BR07-U001..BR07-U009` from `scripts/audit/spec-units.mjs --screen BR-07`)
- **Known Deviations on BR-07:** `0` (all 9 units implemented as specified; generic bank source names tracked under `SEC-U...`).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR07-U001 | Section Count: `3 Sections`: (1) Expense Summary (AED, PKR and SAR separate, zero P&L), (2) Filters, (3) Expense & Bank Fee Table | PASS | `ExpensesPage.tsx`; `verify-conformance-branch.mjs` | S1, S2, S3 verified |
| BR07-U002 | Item: `AED` | PASS | `ExpensesPage.tsx`; `verify-conformance-branch.mjs` (`BR07-U002 NEG`) | AED summary separate |
| BR07-U003 | Item: `PKR and SAR separate` | PASS | `ExpensesPage.tsx`; `verify-conformance-branch.mjs` (`BR07-U002 NEG`) | PKR & SAR separate |
| BR07-U004 | Item: `zero P&L` | PASS | `ExpensesPage.tsx`; `verify-conformance-branch.mjs` (`BR07-U004 NEG`) | Zero P&L/profit/WAC |
| BR07-U005 | Item: `3 Sections: (1) Expense Summary (AED` | PASS | `ExpensesPage.tsx` | S1 verified |
| BR07-U006 | Item: `zero P&L)` | PASS | `ExpensesPage.tsx` | Zero P&L |
| BR07-U007 | Item: `(2) Filters` | PASS | `ExpensesPage.tsx`; `verify-conformance-branch.mjs` (`BR07-U007 NEG`) | Category, Currency, Source, Status filters |
| BR07-U008 | Item: `(3) Expense & Bank Fee Table` | PASS | `ExpensesPage.tsx`; `verify-conformance-branch.mjs` (`BR07-U008 NEG`) | Register & Reverse action |
| BR07-U009 | Modal (1): `Record Expense / Bank Fee` (selects exact Drawer/Vault/Bank source + bill upload + Manager PIN / HQ escalation) | PASS | `RecordExpenseModal.tsx`; `verify-conformance-branch.mjs` (`BR07-U009 NEG`, `NEG2`, `NEG3`, `NEG4`) | Invalid/overdraw/wrong PIN/Teller blocked |

- **BR-07 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - `Reverse` action button on posted expenses and `Prev` / `Next` pagination in S3 — **KEEP** (audited contra-reversal & standard pagination; added to `DOC-SYNC.md`).
- **BR-07 Adversarial Negative Tests (`verify-conformance-branch.mjs`):** `8` (`BR07-U004 NEG`, `BR07-U002 NEG`, `BR07-U007 NEG`, `BR07-U008 NEG`, `BR07-U009 NEG`, `BR07-U009 NEG2`, `BR07-U009 NEG3`, `BR07-U009 NEG4`).
- **BR-07 Counts:** 9 units (mapped `9/9 = 100%`), 9 rows — PASS 9 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

## BR-08 — Hawala Chits & Faxes (`/branch/faxes`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `2 / 2` (`100%` of `BR08-U001..BR08-U002` from `scripts/audit/spec-units.mjs --screen BR-08`)
- **Known Deviations on BR-08:** `0` (all units implemented as specified).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR08-U001 | Section Count: `2 Sections`: Outbound Hawala chit transmissions & Inbound partner fax scan linking (`[ Capture / Upload ]`) | PASS | `FaxesPage.tsx`; `verify-conformance-branch.mjs` (`BR08-U001 NEG`, `NEG2`, `NEG3`, `NEG4`, `NEG5`, `NEG6`) | Mandatory `ORIGINAL` chit (no Skip); zero WAC/OTP |
| BR08-U002 | Modal (1): `Link Inbound Fax to Payout Leg` | PASS | `FaxesPage.tsx`; `verify-phase6a.mjs`; `verify-conformance-branch.mjs` (`BR08-U002 NEG`, `NEG2`) | Blocks empty leg; flags amount/currency mismatch |

- **BR-08 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - `Mark Transmitted` button in S1 and `Prev` / `Next` pagination — **KEEP** (transmission log & standard pagination; added to `DOC-SYNC.md`).
- **BR-08 Adversarial Negative Tests (`verify-conformance-branch.mjs`):** `8` (`BR08-U001 NEG`, `BR08-U001 NEG2`, `BR08-U001 NEG3`, `BR08-U001 NEG4`, `BR08-U001 NEG5`, `BR08-U002 NEG`, `BR08-U002 NEG2`, `BR08-U001 NEG6`).
- **BR-08 Counts:** 2 units (mapped `2/2 = 100%`), 2 rows — PASS 2 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

## BR-09 — Indicative Reference Rates (`/branch/rates`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `9 / 9` (`100%` of `BR09-U001..BR09-U009` from `scripts/audit/spec-units.mjs --screen BR-09`)
- **Known Deviations on BR-09:** `0` (all 9 units implemented as specified).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR09-U001 | Section Count: `2 Sections`: Read-only view of HQ indicative reference rates and branch spot guardrail limits (`±X%`) for all six directed pairs | PASS | `RatesPage.tsx`; `verify-conformance-branch.mjs` (`BR09-U001 NEG`, `NEG2`) | S1 strictly read-only |
| BR09-U002 | Item: `AED->PKR` | PASS | `RatesPage.tsx`; `verify-conformance-branch.mjs` (`BR09-U002 NEG`) | Independent directed pair |
| BR09-U003 | Item: `PKR->AED` | PASS | `RatesPage.tsx`; `verify-conformance-branch.mjs` (`BR09-U002 NEG`) | Independent directed pair |
| BR09-U004 | Item: `AED->SAR` | PASS | `RatesPage.tsx`; `verify-conformance-branch.mjs` (`BR09-U004 NEG`) | Independent directed pair |
| BR09-U005 | Item: `SAR->AED` | PASS | `RatesPage.tsx`; `verify-conformance-branch.mjs` (`BR09-U004 NEG`) | Independent directed pair |
| BR09-U006 | Item: `SAR->PKR` | PASS | `RatesPage.tsx`; `verify-conformance-branch.mjs` (`BR09-U006 NEG`) | Independent directed pair |
| BR09-U007 | Item: `PKR->SAR` | PASS | `RatesPage.tsx`; `verify-conformance-branch.mjs` (`BR09-U006 NEG`) | Independent directed pair |
| BR09-U008 | Item: `PKR->SAR)` | PASS | `RatesPage.tsx` | Guardrail displayed |
| BR09-U009 | Spot rates set at branch directly for each of the six pairs within HQ guardrails; zero WAC or acquisition cost visible | PASS | `RatesPage.tsx`, `CounterModals.tsx`; `verify-conformance-branch.mjs` (`BR09-U009 NEG`, `NEG2`, `NEG3`) | Out-of-guardrail & `<=0` flagged; zero WAC |

- **BR-09 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - `Prev` / `Next` pagination and `AED->PKR` pair selector in S2 Spot Guardrail Rate Checker — **KEEP** (interactive guardrail checker; added to `DOC-SYNC.md`).
- **BR-09 Adversarial Negative Tests (`verify-conformance-branch.mjs`):** `8` (`BR09-U009 NEG`, `BR09-U001 NEG`, `BR09-U002 NEG`, `BR09-U004 NEG`, `BR09-U006 NEG`, `BR09-U009 NEG2`, `BR09-U009 NEG3`, `BR09-U001 NEG2`).
- **BR-09 Counts:** 9 units (mapped `9/9 = 100%`), 9 rows — PASS 9 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

## BR-10 — Branch Operational Reports (`/branch/reports`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `10 / 10` (`100%` of `BR10-U001..BR10-U010` from `scripts/audit/spec-units.mjs --screen BR-10`)
- **Known Deviations on BR-10:** `0` (all 10 units implemented as specified).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR10-U001 | Section Count: `2 Sections`: Operational cash/bank inflows & outflows, vault/drawer/bank balances, teller activity, payout & commitment queue, active branch loans, branch expenses, opening/closing & Faraq logs | PASS | `ReportsPage.tsx`; `verify-conformance-branch.mjs` (`BR10-U001 NEG`, `NEG2`) | All 7 operational reports |
| BR10-U002 | Item: `2 Sections: Operational cash/bank inflows & outflows (AED` | PASS | `ReportsPage.tsx` | Report 1 |
| BR10-U003 | Item: `PKR and SAR separate)` | PASS | `ReportsPage.tsx`; `verify-conformance-branch.mjs` (`BR10-U003 NEG`, `NEG2`) | Per-currency tabs |
| BR10-U004 | Item: `vault/drawer/bank balances` | PASS | `ReportsPage.tsx`; `verify-conformance-branch.mjs` (`BR10-U004 NEG`) | Report 2; Cash != Bank |
| BR10-U005 | Item: `teller activity` | PASS | `ReportsPage.tsx` | Report 3 |
| BR10-U006 | Item: `payout & commitment queue summary` | PASS | `ReportsPage.tsx` | Report 4 |
| BR10-U007 | Item: `active branch loans & due dates` | PASS | `ReportsPage.tsx` | Report 5 |
| BR10-U008 | Item: `branch expenses` | PASS | `ReportsPage.tsx` | Report 6 |
| BR10-U009 | Item: `opening/closing & Faraq logs` | PASS | `ReportsPage.tsx` | Report 7 |
| BR10-U010 | Zero business P&L reports | PASS | `ReportsPage.tsx`; `verify-conformance-branch.mjs` (`BR10-U010 NEG`, `NEG2`, `NEG3`) | Zero P&L/WAC/margin |

- **BR-10 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - `Export CSV`, `Print A4`, sortable column headers (`Transaction Type`, `Count`, `Physical Cash In`, `Physical Cash Out`, `Bank In / Out`), and `Prev` / `Next` pagination — **KEEP** (operational export/print & standard table UX; added to `DOC-SYNC.md`).
- **BR-10 Adversarial Negative Tests (`verify-conformance-branch.mjs`):** `8` (`BR10-U010 NEG`, `BR10-U010 NEG2`, `BR10-U003 NEG`, `BR10-U004 NEG`, `BR10-U010 NEG3`, `BR10-U003 NEG2`, `BR10-U001 NEG`, `BR10-U001 NEG2`).
- **BR-10 Counts:** 10 units (mapped `10/10 = 100%`), 10 rows — PASS 10 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

## Sections 1 & 3 — Shared Architecture, Visibility, Approvals & Workstation Controls — REAUDIT DONE

- **Mechanical Spec Coverage:** `105 / 105` (`100%` of `SEC-U001..SEC-U105` from `scripts/audit/spec-units.mjs --screen SEC`)
- **Known Deviations on Sections 1 & 3:**
  - `SEC-U015`..`SEC-U017` (`DEVIATION`, `3` units): Generic seeded bank account names (`Branch Bank Account 1/2`) used until real bank names (`Emirates NBD AED`, `Meezan Bank PKR`, etc.) are configured in `HQ-16`.
  - `SEC-U033`..`SEC-U040` (`DEVIATION`, `8` units): `+ Quick Action` shortcuts open global modals in-place without navigating away from the current screen.
  - `SEC-U074` (`DEVIATION`, `1` unit): Shared-laptop `PinPrompt` accepts universal prototype PIN `1234` alongside `/staff/set-pin` per-employee PIN setup; UI is English-only.

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| SEC-U001 | Timezone & Business Day: Branch-local timezone for Start-of-Day Summary & due-date reminders | PASS | `BranchLayout.tsx`, `businessDayStore.ts`; `verify-conformance-branch.mjs` | Local TZ enforced |
| SEC-U002 | Timezone & Business Day: Business day starts at Day-Start Opening Sign-Off and ends at Daily Closing | PASS | `businessDayStore.ts`; `verify-conformance-branch.mjs` (`SEC-U002 NEG`) | No branch switcher in normal mode |
| SEC-U003 | Timezone & Business Day: No fixed schedule; unopened dates are off days | PASS | `businessDayStore.ts`; `verify-phase5b.mjs` | Time-independent |
| SEC-U004 | Timezone & Business Day: `UTC+4` (UAE) | PASS | `branches.ts`; `verify-conformance-branch.mjs` (`SEC-U004 NEG`) | Verified under `TEST_TZ` |
| SEC-U005 | Timezone & Business Day: `UTC+5` (Pakistan) | PASS | `branches.ts`; `verify-conformance-branch.mjs` (`SEC-U004 NEG`) | Verified under `TEST_TZ` |
| SEC-U006 | Timezone & Business Day: `UTC+3` (KSA) | PASS | `branches.ts`; `verify-conformance-branch.mjs` (`SEC-U004 NEG`) | Verified under `TEST_TZ` |
| SEC-U007 | Currencies: Handles AED, PKR and SAR (never combined, totalled or netted) | PASS | `currencies.ts`; `verify-conformance-branch.mjs` (`SEC-U007 NEG`) | 0 cross-currency totals |
| SEC-U008 | Currencies: UAE Primary `AED` | PASS | `branches.ts` | Default `CurrencyTabs` |
| SEC-U009 | Currencies: UAE Secondary `PKR` and `SAR` | PASS | `branches.ts` | Separate tabs |
| SEC-U010 | Currencies: Pakistan Primary `PKR` | PASS | `branches.ts` | Default `CurrencyTabs` |
| SEC-U011 | Currencies: Pakistan Secondary `AED` and `SAR` | PASS | `branches.ts` | Separate tabs |
| SEC-U012 | Currencies: KSA Primary `SAR` | PASS | `branches.ts` | Default `CurrencyTabs` |
| SEC-U013 | Currencies: KSA Secondary `AED` and `PKR` | PASS | `branches.ts` | Separate tabs |
| SEC-U014 | Branch-Owned Banks: Branch-specific bank accounts (no shared accounts; 1 currency per account) | PASS | `cashStore.ts`, `VaultPage.tsx` | 1 currency per account |
| SEC-U015 | Branch-Owned Banks: UAE bank accounts + Manual Bank Wire Queue (`IBAN/bank reference`) | DEVIATION | `cashStore.ts`, `VaultPage.tsx` | Uses generic `Branch Bank Account 1/2` names |
| SEC-U016 | Branch-Owned Banks: Pakistan bank accounts + Manual IBFT Wire Queue | DEVIATION | `cashStore.ts`, `VaultPage.tsx` | Uses generic `Branch Bank Account 1/2` names |
| SEC-U017 | Branch-Owned Banks: KSA SAR bank accounts + Manual Bank Wire Queue (`IBAN/bank reference`) | DEVIATION | `cashStore.ts`, `VaultPage.tsx` | Uses generic `Branch Bank Account 1/2` names |
| SEC-U018 | Primary Operational Mix: All 55-case branch workflows supported | PASS | `BR-01`..`BR-10` | Verified |
| SEC-U019 | Primary Operational Mix: UAE originating Hawalas, deposits, local AED payouts, damaged AED notes | PASS | `BR-01`..`BR-05` | Verified |
| SEC-U020 | Primary Operational Mix: Pakistan inward pickups, Hybrid Cash+IBFT, counterfeit PKR serials | PASS | `BR-04`, `BR-05` | Verified |
| SEC-U021 | Primary Operational Mix: KSA originating Hawalas, deposits, SAR cash/wire payouts, damaged/counterfeit SAR | PASS | `BR-03`..`BR-05` | Verified |
| SEC-U022 | Restricted Data: Strictly Blocked (API, Export & Print): Zero WAC, acquisition costs, margins, or business P&L | PASS | `dynamic-privacy-scan.mjs`; `verify-conformance-branch.mjs` (`SEC-U022 NEG`) | 0 leaks |
| SEC-U023 | Restricted Data: Same strict block (all branch exports & prints) | PASS | `verify-phase9d.mjs` | 0 leaks |
| SEC-U024 | Persistent Header: Locked badge, Branch-Local Clock, Notification Center, 9-Option Timeframe Filter, 7 Quick Actions | PASS | `BranchLayout.tsx`; `verify-conformance-branch.mjs` (`SEC-U002 NEG`) | Header verified |
| SEC-U025 | Item: `Branch: UAE` | PASS | `BranchLayout.tsx` | Locked badge |
| SEC-U026 | Item: `Branch: Pakistan` | PASS | `BranchLayout.tsx` | Locked badge |
| SEC-U027 | Item: `or Branch: KSA — no branch switcher` | PASS | `BranchLayout.tsx`; `verify-conformance-branch.mjs` (`SEC-U002 NEG`) | Switcher hidden in normal mode |
| SEC-U028 | Item: `Locked badge (Branch: UAE` | PASS | `BranchLayout.tsx` | Verified |
| SEC-U029 | Item: `or Branch: KSA — no branch switcher)` | PASS | `BranchLayout.tsx` | Verified |
| SEC-U030 | Item: `Branch-Local Clock` | PASS | `BranchLayout.tsx`; `verify-conformance-branch.mjs` (`SEC-U004 NEG`) | Verified |
| SEC-U031 | Item: `Branch Notification Center` | PASS | `BranchLayout.tsx` | Verified |
| SEC-U032 | Item: `9-Option Universal Timeframe Filter` | PASS | `TimeframeFilter.tsx`; `verify-conformance-branch.mjs` (`SEC-U032 NEG`) | All 9 options verified |
| SEC-U033 | Item: `and 7 Branch + Quick Action Shortcuts` | DEVIATION | `QuickActionMenu.tsx` | Opens global modals in-place without route navigation |
| SEC-U034 | Quick Action 1: `Add New Customer -> Add Customer modal` (Manager PIN; Tellers blocked) | DEVIATION | `QuickActionMenu.tsx`; `verify-conformance-branch.mjs` (`SEC-U034 NEG`) | In-place modal; Teller blocked |
| SEC-U035 | Quick Action 2: `New Cash Deposit / 3rd-Party Deposit -> Cash Deposit modal` | DEVIATION | `QuickActionMenu.tsx` | Opens in-place modal |
| SEC-U036 | Quick Action 3: `New Cash Withdrawal -> Cash Withdrawal modal` | DEVIATION | `QuickActionMenu.tsx` | Opens in-place modal |
| SEC-U037 | Quick Action 4: `New Hawala Transfer -> 3-Step Transfer Wizard` | DEVIATION | `QuickActionMenu.tsx` | Opens in-place modal |
| SEC-U038 | Quick Action 5: `Instant Walk-In Counter Swap -> Walk-In Cash Exchange modal` | DEVIATION | `QuickActionMenu.tsx` | Opens in-place modal |
| SEC-U039 | Quick Action 6: `Katha-to-Katha Peer Transfer -> Peer Transfer modal` | DEVIATION | `QuickActionMenu.tsx` | Opens in-place modal |
| SEC-U040 | Quick Action 7: `Record Branch Expense / Bank Fee -> Record Expense / Fee modal` | DEVIATION | `QuickActionMenu.tsx` | Opens in-place modal |
| SEC-U041 | Approval Boundaries (6-Tier Matrix) | PASS | `roleStore.ts`, `PinPrompt.tsx`, `hqApprovalsStore.ts` | Enforced |
| SEC-U042 | Counter Teller (Tier 5): Routine deposits, withdrawals, swaps, K2K, 5-min edit window, optional printing | PASS | `roleStore.ts`, `CounterModals.tsx` | Verified |
| SEC-U043 | Item: `Routine deposits` | PASS | `CounterModals.tsx` | Tier 5 |
| SEC-U044 | Item: `withdrawals` | PASS | `CounterModals.tsx` | Tier 5 |
| SEC-U045 | Item: `walk-in swaps` | PASS | `CounterModals.tsx` | Tier 5 |
| SEC-U046 | Item: `K2K` | PASS | `CounterModals.tsx` | Tier 5 |
| SEC-U047 | Item: `5-min edit window` | PASS | `LedgersPage.tsx`, `DashboardPage.tsx` | Tier 5 |
| SEC-U048 | Item: `optional customer-facing ORIGINAL printing (cannot create customer accounts)` | PASS | `PrintSheet.tsx`, `AddCustomerModal.tsx` | Teller cannot create customers |
| SEC-U049 | Receiving Branch (Tier 3): Incoming Hawala/Hybrid payouts & Due Today release | PASS | `TransfersPage.tsx`, `TransfersModals.tsx` | Verified |
| SEC-U050 | Local Branch Manager (Tier 4): Customer creation, activation resend, G6 updates, Day-Start, sweeps, CIT, guardrails, reversals, expenses, damaged/counterfeit, print retry | PASS | `roleStore.ts`, `PinPrompt.tsx` | Manager PIN enforced |
| SEC-U051 | Item: `Customer account creation (Manager PIN)` | PASS | `AddCustomerModal.tsx` | Manager PIN |
| SEC-U052 | Item: `resending unused activation links (Manager PIN)` | PASS | `CustomersPage.tsx` | Manager PIN |
| SEC-U053 | Item: `branch-controlled email/contact/WhatsApp updates (G6 Option A)` | PASS | `CustomersModals.tsx` | Manager PIN |
| SEC-U054 | Item: `Day-Start Opening Sign-Off` | PASS | `ClosingPage.tsx` | Manager PIN |
| SEC-U055 | Item: `Drawer-to-Safe sweeps` | PASS | `VaultModals.tsx` | Dual Staff + Manager PIN |
| SEC-U056 | Item: `Vault-to-Bank/CIT` | PASS | `VaultModals.tsx` | Manager PIN |
| SEC-U057 | Item: `spot rate guardrail overrides` | PASS | `CounterModals.tsx` | Manager PIN |
| SEC-U058 | Item: `same-day local reversals` | PASS | `LedgersPage.tsx`, `ExpensesPage.tsx` | Manager PIN |
| SEC-U059 | Item: `routine local expenses` | PASS | `RecordExpenseModal` | Manager PIN |
| SEC-U060 | Item: `bank fee entries` | PASS | `RecordExpenseModal` | Manager PIN |
| SEC-U061 | Item: `damaged/counterfeit approvals` | PASS | `VaultModals.tsx` | Manager PIN |
| SEC-U062 | Item: `ORIGINAL print-jam retry (G3` | PASS | `LedgersPage.tsx`, `FaxesPage.tsx`, `ClosingPage.tsx` | Manager PIN |
| SEC-U063 | Item: `when print requested)` | PASS | `LedgersPage.tsx` | Only when print requested |
| SEC-U064 | Escalated to Main HQ (Tier 1/2): VIP Overdrafts/Quotas, Extensions, LoanPayable, Closing/Faraq, Recalls, Settlements, Major Expenses, Prior-Day Reversals, HQ Backup Approver | PASS | `hqApprovalsStore.ts`, `AdminDashboardPage.tsx` | All 13 HQ approval types wired |
| SEC-U065 | Item: `VIP Overdrafts & Credit Quotas` | PASS | `LoansModals.tsx`, `hqApprovalsStore.ts` | Overdraft escalates to HQ |
| SEC-U066 | Item: `Due-Date Extensions` | PASS | `LoansModals.tsx`, `hqApprovalsStore.ts` | Escalates to HQ |
| SEC-U067 | Item: `LoanPayable approvals` | PASS | `VaultModals.tsx`, `hqApprovalsStore.ts` | Escalates to HQ |
| SEC-U068 | Item: `Daily Closing & Faraq` | PASS | `ClosingPage.tsx`, `hqApprovalsStore.ts` | Faraq escalates to HQ |
| SEC-U069 | Item: `Cross-Branch Recalls` | PASS | `TransfersPhase4bModals.tsx`, `hqApprovalsStore.ts` | Escalates to HQ |
| SEC-U070 | Item: `Inter-Location Settlements` | PASS | `hqApprovalsStore.ts` | Escalates to HQ |
| SEC-U071 | Item: `Major Expenses` | PASS | `ExpensesPage.tsx`, `hqApprovalsStore.ts` | Escalates to HQ |
| SEC-U072 | Item: `Prior-Day/Cross-Branch Reversals` | PASS | `LedgersPage.tsx`, `hqApprovalsStore.ts` | Escalates to HQ |
| SEC-U073 | Item: `HQ Backup Approver Escalation (Case 40)` | PASS | `LedgersPage.tsx`, `hqApprovalsStore.ts` | Escalates to HQ |
| SEC-U074 | Shared-Laptop Staff PIN Locking (G5): HQ Email Invite -> 4–6 digit PIN -> finalizations lock | DEVIATION | `StaffSetPinPage.tsx`, `PinPrompt.tsx`; `verify-conformance-branch.mjs` (`SEC-U074 NEG`) | Prototype `PinPrompt` accepts universal `1234` & English-only UI |
| SEC-U075 | Mandatory Prints & Optional Customer-Facing Printing (G3): Mandatory prints list | PASS | `PrintSheet.tsx`, `ClosingPackDialog.tsx`, `VaultModals.tsx`, `FaxesPage.tsx`, `LoansModals.tsx` | No Skip on mandatory prints |
| SEC-U076 | Item: `Mandatory prints: A4 Daily Closing Pack` | PASS | `ClosingPackDialog.tsx` | Mandatory ORIGINAL |
| SEC-U077 | Item: `Vault Handoff Slip` | PASS | `VaultModals.tsx` | Mandatory ORIGINAL |
| SEC-U078 | Item: `Cash-in-Transit Slip` | PASS | `VaultModals.tsx` | Mandatory ORIGINAL |
| SEC-U079 | Item: `Cash Expense Voucher` | PASS | `ExpensesPage.tsx` | Mandatory ORIGINAL |
| SEC-U080 | Item: `Damaged/Counterfeit Confiscation Receipt` | PASS | `VaultModals.tsx` | Mandatory ORIGINAL |
| SEC-U081 | Item: `partner Hawala chits and the Loan Agreement ORIGINAL` | PASS | `FaxesPage.tsx`, `LoansModals.tsx` | Mandatory ORIGINAL |
| SEC-U082 | Optional prints (customer preference): customer-facing receipts (`Customer Copy` and `Office Copy`) | PASS | `PrintSheet.tsx`, `CounterModals.tsx` | Optional `Skip (no print)` |
| SEC-U083 | Customer-facing receipts optional; transaction completes on responsible staff PIN whether printed or not | PASS | `CounterModals.tsx` | Completes on Staff PIN |
| SEC-U084 | Subsequent reprints watermark `COPY / REPRINT` in `PrintAuditLog` | PASS | `PrintSheet.tsx`, `ledgerStore.ts`; `verify-phase9d.mjs` | Watermark verified |
| SEC-U085 | `Print Retry Queue` & Manager PIN ORIGINAL reissue apply to mandatory prints and requested optional prints | PASS | `LedgersPage.tsx`, `FaxesPage.tsx`, `ClosingPage.tsx` | Verified |
| SEC-U086 | Authorisation & Identity Traceability (`G2`): Zero customer OTP in any flow | PASS | `verify-conformance-branch.mjs` (`SEC-U086 NEG`); `dynamic-privacy-scan.mjs` | 0 OTP anywhere |
| SEC-U087 | Item: `no Email OTP` | PASS | `verify-conformance-branch.mjs` (`SEC-U086 NEG`) | Absent |
| SEC-U088 | Item: `Phone SMS OTP` | PASS | `verify-conformance-branch.mjs` (`SEC-U086 NEG`) | Absent |
| SEC-U089 | Item: `WhatsApp OTP` | PASS | `verify-conformance-branch.mjs` (`SEC-U086 NEG`) | Absent |
| SEC-U090 | Item: `or 6-digit OTP` | PASS | `verify-conformance-branch.mjs` (`SEC-U086 NEG`) | Absent |
| SEC-U091 | Item: `There is no customer OTP (no Email OTP` | PASS | `verify-conformance-branch.mjs` (`SEC-U086 NEG`) | Absent |
| SEC-U092 | Item: `or 6-digit OTP) in any flow` | PASS | `verify-conformance-branch.mjs` (`SEC-U086 NEG`) | Absent |
| SEC-U093 | Operations authorized by Staff/Manager/HQ PIN while retaining ID document capture & walk-in traceability | PASS | `PinPrompt.tsx`, `AddCustomerModal.tsx`, `CounterModals.tsx` | Verified |
| SEC-U094 | Item: `CNIC` | PASS | `AddCustomerModal.tsx`, `CounterModals.tsx` | Supported |
| SEC-U095 | Item: `National ID` | PASS | `AddCustomerModal.tsx`, `CounterModals.tsx` | Supported |
| SEC-U096 | Item: `Emirates ID` | PASS | `AddCustomerModal.tsx`, `CounterModals.tsx` | Supported |
| SEC-U097 | Item: `Iqama` | PASS | `AddCustomerModal.tsx`, `CounterModals.tsx` | Supported |
| SEC-U098 | Item: `Passport or another available verification document` | PASS | `AddCustomerModal.tsx`, `CounterModals.tsx` | `Passport` + `Other` |
| SEC-U099 | Item: `Full Name` | PASS | `CounterModals.tsx` | Required walk-in field |
| SEC-U100 | Item: `Contact/WhatsApp Number` | PASS | `CounterModals.tsx` | Required walk-in field |
| SEC-U101 | Item: `Identity document type/number + photo` | PASS | `CounterModals.tsx` | Required walk-in field |
| SEC-U102 | Document Capture: `[ Capture / Upload ]` via Laptop Webcam, File Upload, or Phone QR Photo Link | PASS | `DocumentCapturePlaceholder.tsx`; `verify-phase3a.mjs` | 3 capture modes |
| SEC-U103 | Item: `[ Capture / Upload ] via Laptop Webcam` | PASS | `DocumentCapturePlaceholder.tsx` | Mode 1 |
| SEC-U104 | Item: `File Upload` | PASS | `DocumentCapturePlaceholder.tsx` | Mode 2 |
| SEC-U105 | Item: `or Phone QR Photo Link` | PASS | `DocumentCapturePlaceholder.tsx` | Mode 3 |

- **Sections 1 & 3 Adversarial Negative Tests (`verify-conformance-branch.mjs`):** `8` (`SEC-U002 NEG`, `SEC-U004 NEG`, `SEC-U007 NEG`, `SEC-U022 NEG`, `SEC-U086 NEG`, `SEC-U034 NEG`, `SEC-U074 NEG`, `SEC-U032 NEG`).
- **Sections 1 & 3 Counts:** 105 units (mapped `105/105 = 100%`), 105 rows — PASS 93 / PARTIAL 0 / MISSING 0 / DEVIATION 12 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

---

## Final Conformance Summary (Phase 10a Mechanical Re-Audit)

| Screen | Units (Mapped) | Total Rows | PASS | PARTIAL | MISSING | DEVIATION | OPEN | EXTRA | NEG Tests |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| BR-01 | 49 (100%) | 49 | 49 | 0 | 0 | 0 | 0 | 0 | 8 |
| BR-02 | 39 (100%) | 39 | 39 | 0 | 0 | 0 | 0 | 0 | 8 |
| BR-03 | 66 (100%) | 66 | 62 | 0 | 0 | 4 | 0 | 0 | 9 |
| BR-04 | 30 (100%) | 30 | 29 | 0 | 0 | 1 | 0 | 0 | 8 |
| BR-05 | 21 (100%) | 21 | 21 | 0 | 0 | 0 | 0 | 0 | 8 |
| BR-06 | 8 (100%) | 8 | 7 | 0 | 0 | 1 | 0 | 0 | 8 |
| BR-07 | 9 (100%) | 9 | 9 | 0 | 0 | 0 | 0 | 0 | 8 |
| BR-08 | 2 (100%) | 2 | 2 | 0 | 0 | 0 | 0 | 0 | 8 |
| BR-09 | 9 (100%) | 9 | 9 | 0 | 0 | 0 | 0 | 0 | 8 |
| BR-10 | 10 (100%) | 10 | 10 | 0 | 0 | 0 | 0 | 0 | 8 |
| Sec 1 & 3 | 105 (100%) | 105 | 93 | 0 | 0 | 12 | 0 | 0 | 8 |
| **Total** | **348 (100%)** | **348** | **330** | **0** | **0** | **18** | **0** | **0** | **89** |

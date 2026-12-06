# Branch Portal Conformance Matrix (`BR-01` to `BR-10`)

Audited against `portal-branch.md` (`v2.5`) and owner decisions.

## BR-01 — Branch Dashboard & Start-of-Day Summary (`/branch/dashboard`) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR01-001 | Page renders 5 named sections (Flow Cards, Queue Cards, Cash/Bank Positions, Start-of-Day, Live Feed) | PASS | `DashboardPage.tsx` (`5` `<SectionCard>` blocks); `verify-conformance-branch.mjs` (`BR01-001`) | All 5 sections verified in DOM |
| BR01-002 | S1 renders `Local Incoming AED` operational flow card (no profit card) | PASS | `DashboardPage.tsx:516-540`; `verify-conformance-branch.mjs` (`BR01-002`) | Live `ledgerStore` movements merged |
| BR01-003 | S1 renders `Local Outgoing AED` operational flow card | PASS | `DashboardPage.tsx:516-540`; `verify-conformance-branch.mjs` (`BR01-003`) | Live `ledgerStore` movements merged |
| BR01-004 | S1 renders `Local Incoming PKR` operational flow card | PASS | `DashboardPage.tsx:516-540`; `verify-conformance-branch.mjs` (`BR01-004`) | Live `ledgerStore` movements merged |
| BR01-005 | S1 renders `Local Outgoing PKR` operational flow card | PASS | `DashboardPage.tsx:516-540`; `verify-conformance-branch.mjs` (`BR01-005`) | Live `ledgerStore` movements merged |
| BR01-006 | S1 renders `Local Incoming SAR` operational flow card | PASS | `DashboardPage.tsx:516-540`; `verify-conformance-branch.mjs` (`BR01-006`) | Live `ledgerStore` movements merged |
| BR01-007 | S1 renders `Local Outgoing SAR` operational flow card | PASS | `DashboardPage.tsx:516-540`; `verify-conformance-branch.mjs` (`BR01-007`) | Live `ledgerStore` movements merged |
| BR01-008 | Clicking any S1 flow card opens transaction drawer with underlying flows | PASS | `DashboardPage.tsx` `Sheet`; `verify-interactions.mjs` (`S1 flow card opens drawer`) | Verified >=1 row & Escape close |
| BR01-009 | S2 renders queue card `Today's Counter Tickets` | PASS | `branch-dashboard.ts` `getBranchQueues`; `verify-conformance-branch.mjs` (`BR01-009`) | Links to `/branch/ledgers` |
| BR01-010 | S2 renders queue card `Pending & Hybrid Payouts` | PASS | `branch-dashboard.ts` `getBranchQueues`; `verify-conformance-branch.mjs` (`BR01-010`) | Links to `/branch/transfers` |
| BR01-011 | S2 renders queue card `Scheduled & Promised Tranches` (`Due Today`/`Upcoming`) | PASS | `branch-dashboard.ts` `getBranchQueues`; `verify-conformance-branch.mjs` (`BR01-011`) | Links to `/branch/transfers` |
| BR01-012 | S2 renders queue card `Unlinked Incoming Chits` wired to `faxesStore` | PASS | `DashboardPage.tsx:242-255`; `verify-conformance-branch.mjs` (`BR01-012`) | Live count from `inboundScans` |
| BR01-013 | S3 displays physical cash by location (`Drawers`, `Main Safe`, `Damaged Bucket`, `CIT`) per currency | PASS | `DashboardPage.tsx:256-305`; `verify-conformance-branch.mjs` (`BR01-013`) | Wired to `cashStore` |
| BR01-014 | S3 displays `Usable Physical Cash` strictly separate from `Usable Bank Balance` (never Vault + Bank combined) | PASS | `DashboardPage.tsx:620-690`; `verify-conformance-branch.mjs` (`BR01-014`) | Separate tiles & tables |
| BR01-015 | S3 lists individual Branch-Owned Bank Accounts (1 currency per account) | PASS | `DashboardPage.tsx:660-690`; `verify-conformance-branch.mjs` (`BR01-015`) | Per-currency via `CurrencyTabs` |
| BR01-016 | S3 uses `CurrencyTabs` (`AED`, `PKR`, `SAR`) defaulting to branch primary currency | PASS | `DashboardPage.tsx:147-166`; `verify-conformance-branch.mjs` (`BR01-016`) | UAE=AED, Pakistan=PKR, KSA=SAR |
| BR01-017 | S4 Start-of-Day Summary generated once per opened business day (never duplicated on re-login or midnight) | PASS | `DashboardPage.tsx:103-136`, `businessDayStore.ts`; `verify-phase5b.mjs` | Tied to `currentDayByBranch` |
| BR01-018 | S4 renders `Collect Today` (`LoanReceivable` remaining due only; never unused quotas) | PASS | `DashboardPage.tsx:760-800`; `verify-conformance-branch.mjs` (`BR01-018`) | Per-currency list |
| BR01-019 | S4 renders `Pay Today` (`LoanPayable` repayments due today) | PASS | `DashboardPage.tsx:760-800`; `verify-conformance-branch.mjs` (`BR01-019`) | Separate from withdrawals |
| BR01-020 | S4 renders `Customer Fulfilment Due Today` | PASS | `DashboardPage.tsx:760-800`; `verify-conformance-branch.mjs` (`BR01-020`) | Confirmed withdrawals/tranches/commitments |
| BR01-021 | S4 renders `Operational Follow-Ups Due Today` | PASS | `DashboardPage.tsx:760-800`; `verify-conformance-branch.mjs` (`BR01-021`) | Wires/mismatches/bounces/Faraq |
| BR01-022 | S4 renders `Due (carried from off day)` label for off-day items | PASS | `branch-dashboard.ts` `carriedFromOffDay`; `verify-conformance-branch.mjs` (`BR01-022`) | Owner decision preserved |
| BR01-023 | S4 renders `Urgent Alerts` (`Day-Start Opening Sign-Off`, `Overdue Loans/Dues`, `Source 2 Replenishment Needed`, `Overdue Blocks`) | PASS | `DashboardPage.tsx:830-885`; `verify-conformance-branch.mjs` (`BR01-023`) | Clicking navigates to target screen |
| BR01-024 | S5 Live Activity Feed simulates real-time local transactions & 5-min edit timers | PASS | `DashboardPage.tsx:175-235`; `verify-interactions.mjs` | Timer & live append verified |
| BR01-025 | S5 provides `Timeline` drawer and audit-logged `Copy / Reprint` button | PASS | `DashboardPage.tsx:370-395`; `verify-conformance-branch.mjs` (`BR01-025`) | `PrintAuditLog` updated |
| BR01-026 | S5 shows failed customer notification visibility | PASS | `DashboardPage.tsx` `getBranchFailedNotifications`; `verify-conformance-branch.mjs` (`BR01-026`) | Rendered in S5 |
| BR01-027 | Supports loading skeleton, empty (`?empty=1`), and error (`?error=1`) states | PASS | `DashboardPage.tsx:95-145`; `verify.mjs` | All 3 states verified |

**BR-01 Counts:** 27 rows — PASS 27 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0

## BR-02 — Customers & KYC Desk (`/branch/customers`) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR02-001 | Page renders 3 named sections (Search & Filters, Customer Summary, Saved Beneficiaries & KYC Vault) | PASS | `CustomersPage.tsx:439,547,759`; `verify-conformance-branch.mjs` (`BR02-001`) | All 3 sections present |
| BR02-002 | S1 Global search across name, contact, WhatsApp, email, ID number, and Customer ID | PASS | `CustomersPage.tsx:125-135,485`; `verify-conformance-branch.mjs` (`BR02-002`) | Verified search placeholder & filtering |
| BR02-003 | S1 Status filters: `Active`, `Pending Activation`, `Frozen`, `Defaulted`, `Overdue Alert` | PASS | `CustomersPage.tsx:52-58`; `verify-conformance-branch.mjs` (`BR02-003`) | All 5 filter chips rendered |
| BR02-004 | S2 displays separate `AED`, `PKR`, `SAR` `Available` and `Reserved` pockets | PASS | `CustomersPage.tsx:660-688`; `verify-conformance-branch.mjs` (`BR02-004`) | Never combined |
| BR02-005 | S2 displays Credit Quota (`Approved \| Used \| Reserved \| Available`) when approved | PASS | `CustomersPage.tsx:689-725`; `verify-conformance-branch.mjs` (`BR02-005`) | Verified `credit-quota-block` |
| BR02-006 | S2 displays Active `LoanReceivable` / `DueItem` list with loan refs & due dates | PASS | `CustomersPage.tsx:728-752`; `verify-conformance-branch.mjs` (`BR02-006`) | Isolates Katha from loans |
| BR02-007 | S2 displays MySarafi `Pending Activation` vs `Active` badge | PASS | `CustomersPage.tsx:625-633`; `verify-conformance-branch.mjs` (`BR02-007`) | Distinct non-risk badge |
| BR02-008 | S3 displays Saved Beneficiaries table and `Add Beneficiary` modal | PASS | `CustomersPage.tsx:764-790`, `CustomersModals.tsx`; `verify-conformance-branch.mjs` (`BR02-008`) | Counter verification supported |
| BR02-009 | S3 displays KYC Vault with `[ Capture / Upload ]` (webcam/file/QR) | PASS | `CustomersPage.tsx:795-825`, `DocumentCapturePlaceholder`; `verify-conformance-branch.mjs` (`BR02-009`) | 3 capture modes verified |
| BR02-010 | Customer creation requires Branch Manager (`Manager PIN`) or HQ (`HQ PIN`); Tellers blocked | PASS | `CustomersPage.tsx:450-470`, `AddCustomerModal.tsx`; `verify-interactions.mjs` | Teller role hides/blocks creation |
| BR02-011 | `Add Customer` requires Email and Full Name | PASS | `AddCustomerModal.tsx`; `verify-interactions.mjs` | Form validation enforced |
| BR02-012 | `Add Customer` asks for both Contact Number and WhatsApp Number; once one provided, other optional | PASS | `AddCustomerModal.tsx`; `verify-interactions.mjs` | `G6` rule enforced |
| BR02-013 | `Add Customer` records Identity document (`CNIC`, `National ID`, `Emirates ID`, `Iqama`, `Passport`, `Other`) type, number, and photo | PASS | `AddCustomerModal.tsx`; `verify-conformance-branch.mjs` (`BR02-013`) | All 6 doc types available |
| BR02-014 | Selecting ID type `Other` requires free-text description | PASS | `AddCustomerModal.tsx`, `CustomersPage.tsx:606`; `verify-interactions.mjs` | Required validation when `Other` |
| BR02-015 | New accounts default to `Pending Activation` and queue activation email in `MailboxPage` | PASS | `customersStore.ts`, `mailboxStore.ts`; `verify-interactions.mjs` | Single-use non-expiring link |
| BR02-016 | `Resend activation link` requires `Manager PIN` and invalidates earlier unused link | PASS | `CustomersPage.tsx:634-645`, `customersStore.ts`; `verify-phase7a.mjs` | Old token rejected |
| BR02-017 | Counter transactions never depend on account activation (`Pending Activation` customers transact normally) | PASS | `CounterModals.tsx` (no activation gate); `verify-phase7a.mjs` | Verified at counter |
| BR02-018 | Branch-controlled Email / Contact / WhatsApp update (`G6 Option A`) requires `Manager PIN` + KYC verification | PASS | `CustomersModals.tsx`; `verify-conformance-branch.mjs` (`BR02-018`) | Edit Contact/Email modal |
| BR02-019 | Lost MySarafi password uses self-service `Forgot password` (not branch reset) | PASS | `AuthPages.tsx`; `verify-phase7a.mjs` | Self-service `/my/forgot` |
| BR02-020 | Modal 1: `Add/Edit Customer` (`Manager PIN` for creation, updates, resend activation) | PASS | `AddCustomerModal.tsx`, `CustomersModals.tsx`; `verify-conformance-branch.mjs` (`BR02-020`) | Opens from header & BR-02 |
| BR02-021 | Modal 2: `Add Beneficiary` | PASS | `CustomersModals.tsx`; `verify-conformance-branch.mjs` (`BR02-021`) | Verified in S3 |
| BR02-022 | Modal 3: `Document Capture / Branch-Verified KYC Update` | PASS | `CustomersModals.tsx`; `verify-conformance-branch.mjs` (`BR02-022`) | Webcam/File/QR modes |

**BR-02 Counts:** 22 rows — PASS 22 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0

## BR-03 — Counter Transactions, Katha & Due Management (`/branch/ledgers`) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| BR03-001 | Counter transactions never depend on account activation (`Pending Activation` customers transact normally) | PASS | `CounterModals.tsx` (no activation gate); `verify-phase7a.mjs` | Verified at counter |
| BR03-002 | Page renders 3 sections across 3 tabs (`1. Local Transaction Register`, `2. Active Loans & Dues`, `3. Katha Statements & Print Retry Queue`) | PASS | `LedgersPage.tsx:665-675`; `verify-conformance-branch.mjs` (`BR03-002`) | All 3 tabs verified |
| BR03-003 | S1 Filterable Local Transaction Register supports Type & Currency filters | PASS | `LedgersPage.tsx:705-745`; `verify-conformance-branch.mjs` (`BR03-003`) | Per-currency rows |
| BR03-004 | S1 includes `Note Condition: Normal \| Damaged` filter | PASS | `LedgersPage.tsx:746-760`; `verify-conformance-branch.mjs` (`BR03-004`) | `All Note Conditions` / `Normal` / `Damaged` |
| BR03-005 | S1 enforces `5-Min Edit Lock` (`Edit note` countdown, then `Locked`) | PASS | `LedgersPage.tsx:480-520`; `verify-phase3a.mjs` | Verified in register |
| BR03-006 | S2 Active `LoanReceivable` & `DueItem` tab displays individual loan refs & `Original Principal` | PASS | `ActiveLoansSection.tsx:239`; `verify-conformance-branch.mjs` (`BR03-006`) | Verified in S2 table |
| BR03-007 | S2 displays `Original Due Date` vs `Revised Due Date` separately | PASS | `ActiveLoansSection.tsx:260-275`; `verify-conformance-branch.mjs` (`BR03-007`) | Preserved on extension |
| BR03-008 | S2 displays partial repayments and overdue status | PASS | `ActiveLoansSection.tsx:245-295`; `verify-phase3b.mjs` | Derived status pill |
| BR03-009 | S3 `Katha` Statement PDF Export & `Print Retry Queue` (only when print was requested) | PASS | `LedgersPage.tsx:796-905`; `verify-conformance-branch.mjs` (`BR03-009`) | No unrequested print jobs |
| BR03-010 | Hard Guard (`F-03`): Ordinary Katha deposits never auto-clear or offset a `LoanReceivable` | PASS | `CounterModals.tsx`, `ActiveLoansSection.tsx:369`; `verify-phase3b.mjs` | Explicit warning & isolation |
| BR03-011 | M1 `Cash Deposit`: `Own` vs `3rd-Party` depositor mode | PASS | `CounterModals.tsx:730-820`; `verify-conformance-branch.mjs` (`BR03-011`) | Verified in Deposit modal |
| BR03-012 | M1 `Cash Deposit`: 3rd-party Identity document (type, number, photo, free-text if `Other`) | PASS | `CounterModals.tsx:780-835`; `verify-phase3a.mjs` | All 6 doc types |
| BR03-013 | M1 `Cash Deposit`: `Native Holding` vs `Immediate Conversion` across all 6 directed pairs (`AED, PKR, SAR`) | PASS | `CounterModals.tsx:850-920`; `verify-phase3a.mjs` | Branch spot rate within HQ guardrails |
| BR03-014 | M1 `Cash Deposit`: `Note Condition: Normal \| Damaged \| Mixed Bundle` with separate quantities & agreed prices | PASS | `CounterModals.tsx:925-990`; `verify-phase3a.mjs` | Verified Mixed Bundle inputs |
| BR03-015 | M1 `Cash Deposit`: `Staff PIN`, optional `ORIGINAL` print / signature, no customer OTP | PASS | `CounterModals.tsx:1080-1110`; `verify-phase3a.mjs` | `Skip (no print)` available |
| BR03-016 | M2 `Cash Withdrawal`: `Same-Currency` vs `Cross-FX` across 6 directed pairs (branch spot rate within HQ guardrails) | PASS | `CounterModals.tsx:1310-1420`; `verify-phase3a.mjs` | Verified rate override |
| BR03-017 | M2 `Cash Withdrawal`: `Logical Funding Source (Source 1 \| Source 2 \| Source 3)` selector | PASS | `CounterModals.tsx:1430-1470`; `verify-conformance-branch.mjs` (`BR03-017`) | `#wd-source` verified |
| BR03-018 | M2 `Cash Withdrawal`: Availability Guard blocks overdraw of physical/source cash | PASS | `CounterModals.tsx:1230-1290`, `cashStore.ts`; `verify-phase5a.mjs` | Enforced before PIN |
| BR03-019 | M2 `Cash Withdrawal`: `Staff PIN`, optional `ORIGINAL` print, no customer OTP | PASS | `CounterModals.tsx:1550-1575`; `verify-phase3a.mjs` | No OTP anywhere |
| BR03-020 | M3 `Walk-In Swap`: mandatory fraud traceability (`Full Name`, `Contact/WhatsApp Number`) | PASS | `CounterModals.tsx:1730-1790`; `verify-conformance-branch.mjs` (`BR03-020`) | Verified in Swap modal |
| BR03-021 | M3 `Walk-In Swap`: Identity document (type, number, photo, free-text if `Other`) | PASS | `CounterModals.tsx:1790-1830`; `verify-phase3a.mjs` | Mandatory photo & number |
| BR03-022 | M3 `Walk-In Swap`: all 6 directed pairs across `AED, PKR, SAR` | PASS | `CounterModals.tsx:1835-1885`; `verify-phase3a.mjs` | Branch-set spot rate |
| BR03-023 | M3 `Walk-In Swap`: `Staff PIN`, optional `ORIGINAL` print, no customer OTP or OTP fallback | PASS | `CounterModals.tsx:1890-1920`; `verify-phase3a.mjs` | No OTP |
| BR03-024 | M4 `Katha-to-Katha Peer Transfer`: `1:1` same currency (`AED`, `PKR`, or `SAR`) | PASS | `CounterModals.tsx:2025-2090`; `verify-phase3a.mjs` | Zero FX spread |
| BR03-025 | M4 `Katha-to-Katha`: `Staff PIN` -> Digital Voucher PDF (optional paper print; no Sender OTP) | PASS | `CounterModals.tsx:2100-2120`; `verify-phase3a.mjs` | Verified voucher |
| BR03-026 | M5 `Create Loan Receivable / Urgent Advance`: eligible currencies `AED, PKR, SAR`, interest-free principal | PASS | `LoansModals.tsx:200-275`; `verify-phase3b.mjs` | Zero interest fields |
| BR03-027 | M5 `Create Loan Receivable`: fixed due date required (`>= today`) | PASS | `LoansModals.tsx:225-228`; `verify-phase3b.mjs` | Validated on submit |
| BR03-028 | M5 `Create Loan Receivable`: `Staff PIN` + `Manager PIN` + mandatory `ORIGINAL` Loan Agreement (no Skip, no OTP) | PASS | `LoansModals.tsx:405-420,66-120`; `verify-phase9d.mjs` | Dual PIN & compulsory ORIGINAL |
| BR03-029 | M6 `Record Loan Repayment`: explicit loan link, supports partial and early repayment | PASS | `LoansModals.tsx:430-600`; `verify-phase3b.mjs` | Linked to loan ref |
| BR03-030 | M6 `Record Loan Repayment`: Cross-Branch Internal Clearing (`F-07`) | PASS | `LoansModals.tsx:520-560`; `verify-phase3b.mjs` | Clearing leg posted |
| BR03-031 | M6 `Record Loan Repayment`: mandatory separate FX conversion when repayment currency differs from loan currency (`OD-07`) | PASS | `LoansModals.tsx:490-540`; `verify-phase3b.mjs` | Explicit FX leg |
| BR03-032 | M7 `Reallocate / Reverse Loan Repayment` (`F-07`): audited contra-correction referencing original receipt | PASS | `LoansModals.tsx:650-820`; `verify-phase3b.mjs` | Never silent overwrite |
| BR03-033 | M8 `Request Due-Date Extension` (`Case 47`): preserves `OriginalDueDate` and escalates to HQ | PASS | `LoansModals.tsx:850-980`, `hqApprovalsStore.ts`; `verify-phase3b.mjs` | HQ approval item created |
| BR03-034 | M9 `VIP Overdraft / Quota Draw` (`Cases 7, 46`): atomic quota lock and HQ PIN escalation if required | PASS | `LoansModals.tsx:1000-1200`; `verify-phase9a.mjs` | Quota-draw rule verified |
| BR03-035 | M10 `Local Reversal Request` (`Case 18`): audited reversal workflow | PASS | `LedgersPage.tsx:960-1030`; `verify-phase3b.mjs` | Contra entry & journal link |
| BR03-036 | M10 `Print Retry Queue` (`Case 40`): Manager PIN `ORIGINAL` reissue (and `HQ Backup Approver Escalation`) | PASS | `LedgersPage.tsx:900-960,1220-1275`; `verify-phase3a.mjs` | Mandatory reason + Manager PIN |
| BR03-037 | Register `Copy / Reprint` button logs `ORIGINAL` on first print, `COPY / REPRINT` thereafter | PASS | `LedgersPage.tsx:1034-1065`; `verify-phase9d.mjs` | `PrintAuditLog` updated |
| BR03-038 | Register `Timeline` drawer inspects full transaction postings & audit events | PASS | `LedgersPage.tsx:525-537`; `verify-phase3a.mjs` | Verified in S1 |
| BR03-039 | Branch spot rates can be edited per directed pair within HQ guardrails (without deriving reciprocals) | PASS | `CounterModals.tsx`, `ratesStore.ts`; `verify-phase6b.mjs` | Manager PIN for override |
| BR03-040 | Supports empty (`?empty=1`) and error (`?error=1`) states across all 3 tabs | PASS | `LedgersPage.tsx:620-900`; `verify.mjs` | Verified |

**BR-03 Counts:** 40 rows — PASS 40 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0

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

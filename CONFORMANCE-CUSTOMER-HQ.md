# Customer (`CP-01`..`CP-05`) & HQ (`HQ-01`..`HQ-16`) Conformance Matrix

Audited against `portal-customer.md` (`v2.5`) and `portal-main-admin.md` (`v2.5`).

## CP-01 — Overview Dashboard & Notification Center (`/my/dashboard`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `39 / 39` (`100%` of `CP01-U001..CP01-U039` from `scripts/audit/spec-units.mjs --file portal-customer.md --screen CP-01`)
- **Known Deviations on CP-01:** `0` (portal-wide English-only UI, 10-min auto-logout, and email+password activation are tracked under `CPSEC`).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| CP01-U001 | Section Count: `4 Sections` | PASS | `CustomerDashboardPage.tsx`; `verify-conformance-customer-hq.mjs` | All 4 sections rendered |
| CP01-U002 | Welcome, Dynamic Pricing Notice & Customer Notification Center (`Unconverted Native Holding` vs `Immediate Conversion Deposit`) | PASS | `CustomerDashboardPage.tsx`; `verify-conformance-customer-hq.mjs` (`CP01-U002 NEG`) | Signed-out visit redirects to `/my/login` |
| CP01-U003 | Displays unread customer alerts linked to underlying records | PASS | `CustomerDashboardPage.tsx`, `customerNotificationsStore.ts`; `verify-conformance-customer-hq.mjs` (`CP01-U003 NEG`) | Strictly scoped to active customer |
| CP01-U004 | Three Pocket Cards (`AED`, `PKR`, `SAR`): Separate `Available`, `Reserved`, and `Credit / Overdraft / Restricted` badges (`zero until used`; never combined) | PASS | `CustomerDashboardPage.tsx`; `verify-conformance-customer-hq.mjs` (`CP01-U004 NEG`, `NEG2`) | No cross-currency totals; zero Source 1/2/3 or WAC |
| CP01-U005 | Item: `AED` | PASS | `CustomerDashboardPage.tsx` | AED Pocket Card |
| CP01-U006 | Item: `PKR` | PASS | `CustomerDashboardPage.tsx` | PKR Pocket Card |
| CP01-U007 | Item: `SAR` | PASS | `CustomerDashboardPage.tsx` | SAR Pocket Card |
| CP01-U008 | Item: `zero until used; AED` | PASS | `CustomerDashboardPage.tsx` | Badge zero until used |
| CP01-U009 | Item: `PKR and SAR are never combined` | PASS | `CustomerDashboardPage.tsx` | Separate cards |
| CP01-U010 | Item: `totalled or netted against each other.` | PASS | `CustomerDashboardPage.tsx` | Never netted |
| CP01-U011 | Item: `Separate Available` | PASS | `CustomerDashboardPage.tsx` | Available line |
| CP01-U012 | Item: `Reserved` | PASS | `CustomerDashboardPage.tsx` | Reserved line |
| CP01-U013 | Item: `and Credit / Overdraft / Restricted status badges (zero until used; AED` | PASS | `CustomerDashboardPage.tsx` | Status badge |
| CP01-U014 | Item: `totalled or netted against each other.)` | PASS | `CustomerDashboardPage.tsx` | Never combined |
| CP01-U015 | Active Loans / Advances Due, Credit Quota & Business Borrowing Cards | PASS | `CustomerDashboardPage.tsx` | Section 3 rendered |
| CP01-U016 | Loans / Advances Due (`Cases 7, 42, 45, 47, 54`): active `LoanReceivable` / `DueItem` separately in `AED`, `PKR`, `SAR`; zero invented penalties | PASS | `CustomerDashboardPage.tsx`; `verify-conformance-customer-hq.mjs` (`CP01-U016 NEG`) | Zero late fees/penalties |
| CP01-U017 | Item: `PKR or SAR — Ref` | PASS | `CustomerDashboardPage.tsx` | Loan Ref displayed |
| CP01-U018 | Item: `Currency` | PASS | `CustomerDashboardPage.tsx` | Currency displayed |
| CP01-U019 | Item: `OriginalPrincipal` | PASS | `CustomerDashboardPage.tsx` | Original Principal displayed |
| CP01-U020 | Item: `RemainingPrincipal` | PASS | `CustomerDashboardPage.tsx` | Remaining Principal displayed |
| CP01-U021 | Item: `Due Date` | PASS | `CustomerDashboardPage.tsx` | Due Date displayed |
| CP01-U022 | Item: `Extended Date if any; zero invented penalties` | PASS | `CustomerDashboardPage.tsx` | Extended Date displayed |
| CP01-U023 | Item: `Extended Date if any; zero invented penalties)` | PASS | `CustomerDashboardPage.tsx` | Zero penalties |
| CP01-U024 | Credit Quota Summary (`Case 46`): shown only where HQ-approved credit facility exists | PASS | `CustomerDashboardPage.tsx`; `verify-phase7a.mjs` | Synced with `customersStore` |
| CP01-U025 | Item: `Approved Limit` | PASS | `CustomerDashboardPage.tsx` | Displayed |
| CP01-U026 | Item: `Used` | PASS | `CustomerDashboardPage.tsx` | Displayed |
| CP01-U027 | Item: `Available` | PASS | `CustomerDashboardPage.tsx` | Displayed |
| CP01-U028 | Item: `Shown only where HQ-approved credit facility exists (Approved Limit` | PASS | `CustomerDashboardPage.tsx` | Conditional on facility |
| CP01-U029 | Item: `Available)` | PASS | `CustomerDashboardPage.tsx` | Displayed |
| CP01-U030 | Business Borrowing Repayment Due (`Case 43`): `LoanPayable` owed back to customer, distinct from Katha | PASS | `CustomerDashboardPage.tsx`, `cashStore.ts`; `verify-phase7a.mjs` | Separate card |
| CP01-U031 | Active Remittances, Future Commitments & Recent Activity Feed (`Provisional Quote` non-binding) | PASS | `CustomerDashboardPage.tsx`; `verify-conformance-customer-hq.mjs` (`CP01-U031 NEG`) | Never labeled Locked Rate |
| CP01-U032 | Buttons, Modals & States: `[ Report / Flag Issue ]`, `[ View Statement -> ]`, `[ Mark Notification Read ]` | PASS | `CustomerDashboardPage.tsx`, `ReportFlagModal.tsx` | All 3 controls present |
| CP01-U033 | Item: `[ Report / Flag Issue ] (1 Modal)` | PASS | `ReportFlagModal.tsx`; `verify-conformance-customer-hq.mjs` (`CP01-U033 NEG`) | Empty report blocked; no auto-reversal |
| CP01-U034 | Item: `[ View Statement -> ]` | PASS | `CustomerDashboardPage.tsx` | Navigates to `/my/statements` |
| CP01-U035 | Item: `[ Mark Notification Read ]` | PASS | `CustomerDashboardPage.tsx`; `verify-phase7a.mjs` | Updates unread badge |
| CP01-U036 | Explicit empty states & activation/login error states | PASS | `CustomerDashboardPage.tsx`; `verify-conformance-customer-hq.mjs` (`CP01-U036 NEG`) | `?empty=1` verified |
| CP01-U037 | Item: `No active transfers` | PASS | `CustomerDashboardPage.tsx` | Empty state rendered |
| CP01-U038 | Item: `Zero balance` | PASS | `CustomerDashboardPage.tsx` | Empty state rendered |
| CP01-U039 | Item: `No active loans` | PASS | `CustomerDashboardPage.tsx` | Empty state rendered |

- **CP-01 Reverse Audit (`UNSPECIFIED` UI Elements):** None on `CP-01` (all rendered headings, cards, and actions map to `CP01-U001..U039` or `CPSEC` header controls).
- **CP-01 Adversarial Negative Tests (`verify-conformance-customer-hq.mjs`):** `8` (`CP01-U002 NEG`, `CP01-U003 NEG`, `CP01-U004 NEG`, `CP01-U004 NEG2`, `CP01-U016 NEG`, `CP01-U031 NEG`, `CP01-U033 NEG`, `CP01-U036 NEG`).
- **CP-01 Counts:** 39 units (mapped `39/39 = 100%`), 39 rows — PASS 39 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

## CP-02 — My Katha & Loan Statements (`/my/statements`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `32 / 32` (`100%` of `CP02-U001..CP02-U032` from `scripts/audit/spec-units.mjs --file portal-customer.md --screen CP-02`)
- **Known Deviations on CP-02:** `0` (all 32 units implemented as specified).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| CP02-U001 | Section Count: `3 Sections`: (1) Currency Tabs & TimeframeFilter, (2) Opening/Closing Summary Cards, (3) Running Katha & Loan Repayment History Table | PASS | `CustomerStatementsPage.tsx`; `verify-conformance-customer-hq.mjs` (`CP02-U001 NEG`) | Zero Source/WAC/margin/profit/OTP |
| CP02-U002 | Item: `AED` | PASS | `CustomerStatementsPage.tsx`; `verify-conformance-customer-hq.mjs` (`CP02-U002 NEG`) | Never combined |
| CP02-U003 | Item: `PKR` | PASS | `CustomerStatementsPage.tsx`; `verify-conformance-customer-hq.mjs` (`CP02-U002 NEG2`) | PKR tab isolated |
| CP02-U004 | Item: `SAR` | PASS | `CustomerStatementsPage.tsx` | SAR tab isolated |
| CP02-U005 | Item: `Date` | PASS | `CustomerStatementsPage.tsx` | Column in S3 |
| CP02-U006 | Item: `Ref` | PASS | `CustomerStatementsPage.tsx` | Column in S3 |
| CP02-U007 | Item: `Branch` | PASS | `CustomerStatementsPage.tsx` | Column in S3 |
| CP02-U008 | Item: `Narration + 3rd-Party Depositor / Staff Handler` | PASS | `CustomerStatementsPage.tsx`; `verify-conformance-customer-hq.mjs` (`CP02-U008 NEG`) | Strictly scoped to logged-in customer |
| CP02-U009 | Item: `Debit` | PASS | `CustomerStatementsPage.tsx` | Column in S3 |
| CP02-U010 | Item: `Credit` | PASS | `CustomerStatementsPage.tsx` | Column in S3 |
| CP02-U011 | Item: `Balance; cross-currency loan repayments show separate FX conversion line per Case 54` | PASS | `CustomerStatementsPage.tsx`; `verify-phase7a.mjs` | Column + FX line |
| CP02-U012 | Item: `3 Sections: (1) Currency Tabs (AED` | PASS | `CustomerStatementsPage.tsx` | S1 verified |
| CP02-U013 | Item: `SAR) & TimeframeFilter, (2) Opening/Closing Summary Cards, (3) Running Table` | PASS | `CustomerStatementsPage.tsx` | S1-S3 verified |
| CP02-U014 | Transparent Line Items | PASS | `CustomerStatementsPage.tsx` | Rendered in S3 |
| CP02-U015 | Native Deposit (`Case 1`): `Cash Deposit at UAE Branch (Deposited by: Self | Handled by: [Staff])` | PASS | `CustomerStatementsPage.tsx`; `verify-phase7a.mjs` | Verified line item |
| CP02-U016 | Item: `Deposited by: Self` | PASS | `CustomerStatementsPage.tsx` | Rendered |
| CP02-U017 | Item: `Handled by: [Staff]` | PASS | `CustomerStatementsPage.tsx` | Rendered |
| CP02-U018 | Item: `Cash Deposit at UAE Branch (Deposited by: Self` | PASS | `CustomerStatementsPage.tsx` | Rendered |
| CP02-U019 | Item: `Handled by: [Staff])` | PASS | `CustomerStatementsPage.tsx` | Rendered |
| CP02-U020 | Item: `+AED 100,000.00` | PASS | `CustomerStatementsPage.tsx` | Per-currency amount |
| CP02-U021 | 3rd-Party Deposit (`Case 6`): exact 3rd-party depositor name & masked ID | PASS | `CustomerStatementsPage.tsx`; `verify-conformance-customer-hq.mjs` (`CP02-U021 NEG`) | Masked ID only |
| CP02-U022 | Immediate Conversion Deposit (`Case 29`): deposit-time conversion rate (`AED -> PKR`) | PASS | `CustomerStatementsPage.tsx`; `verify-phase7a.mjs` | Rate shown |
| CP02-U023 | Damaged Note Special Purchase (`Case 13`): Face Value, agreed adjustment, net credit | PASS | `CustomerStatementsPage.tsx`; `verify-phase7a.mjs` | Transparent line |
| CP02-U024 | Item: `Shows Face Value` | PASS | `CustomerStatementsPage.tsx` | Rendered |
| CP02-U025 | Item: `agreed adjustment` | PASS | `CustomerStatementsPage.tsx` | Rendered |
| CP02-U026 | Item: `and net credit` | PASS | `CustomerStatementsPage.tsx` | Rendered |
| CP02-U027 | Contra-Reversal (`Case 18`): formal reversal line cleanly (no silent deletion) | PASS | `CustomerStatementsPage.tsx`; `verify-phase7a.mjs` | Contra line visible |
| CP02-U028 | Buttons & Modals: `[ Download Official PDF Statement ]`, `[ Download Digital Voucher ]`, `[ Report / Flag Issue ]` | PASS | `CustomerStatementsPage.tsx`, `ReportFlagModal.tsx` | All 3 present |
| CP02-U029 | Item: `[ Download Official PDF Statement ] (watermarked with QR verification)` | PASS | `CustomerStatementsPage.tsx`; `verify-phase9d.mjs`; `verify-conformance-customer-hq.mjs` (`CP02-U029 NEG`) | Print privacy verified |
| CP02-U030 | Item: `[ Download Digital Voucher ]` | PASS | `CustomerStatementsPage.tsx`; `verify-phase9d.mjs`; `verify-conformance-customer-hq.mjs` (`CP02-U030 NEG`) | Print privacy verified |
| CP02-U031 | Item: `[ Report / Flag Issue ] (1 Modal)` | PASS | `ReportFlagModal.tsx`; `verify-conformance-customer-hq.mjs` (`CP02-U031 NEG`) | Empty report blocked |
| CP02-U032 | Explicit empty state (`No transactions in selected timeframe`) | PASS | `CustomerStatementsPage.tsx`; `verify-phase7a.mjs` | `?empty=1` verified |

- **CP-02 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - Sortable table headers (`Date`, `Ref`, `Branch`, `Narration`) and pagination (`Prev`, `Next`) in S3 — **KEEP** (standard table UX; added to `DOC-SYNC.md`).
- **CP-02 Adversarial Negative Tests (`verify-conformance-customer-hq.mjs`):** `8` (`CP02-U001 NEG`, `CP02-U002 NEG`, `CP02-U002 NEG2`, `CP02-U008 NEG`, `CP02-U021 NEG`, `CP02-U029 NEG`, `CP02-U030 NEG`, `CP02-U031 NEG`).
- **CP-02 Counts:** 32 units (mapped `32/32 = 100%`), 32 rows — PASS 32 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

## CP-03 — Live Transfer & Commitment Tracker (`/my/tracking`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `8 / 8` (`100%` of `CP03-U001..CP03-U008` from `scripts/audit/spec-units.mjs --file portal-customer.md --screen CP-03`)
- **Known Deviations on CP-03:** `0` (all 8 units implemented as specified).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| CP03-U001 | Section Count: `2 Sections`: (1) `HW-` / `FC-` Reference Search Bar, (2) Visual Progress Bar & Chronological Timeline | PASS | `CustomerTrackingPage.tsx`; `verify-conformance-customer-hq.mjs` (`CP03-U001 NEG`, `NEG2`) | Read-only; zero Source/WAC/OTP |
| CP03-U002 | Standard & Multi-Leg Hawalas across `UAE`, `Pakistan` and `KSA` corridors (`Cases 4, 51, 52`) | PASS | `CustomerTrackingPage.tsx`, `hawalaStore.ts`; `verify-phase7b.mjs` | All 3 corridors |
| CP03-U003 | Scheduled Future Payouts (`Case 20`) & Promised Tranches (`Case 21`) | PASS | `CustomerTrackingPage.tsx`; `verify-phase7b.mjs` | Scheduled & tranche timelines |
| CP03-U004 | Hybrid Split Payouts (`Cases 8, 52` — Cash Slice + IBFT / Bank Wire Ref without exposing branch bank totals) | PASS | `CustomerTrackingPage.tsx`; `verify-conformance-customer-hq.mjs` (`CP03-U004 NEG`) | Hides branch bank totals |
| CP03-U005 | Partial Payout / Exact-Rate Recalls (`Cases 11, 27`) & Bounced IBFT (`Case 33` — `Returned by Bank — Action Required`) | PASS | `CustomerTrackingPage.tsx`, `recallStore.ts`; `verify-phase7b.mjs` | Recall & bounce milestones |
| CP03-U006 | Future Currency Commitments (`Cases 44, 48`): `Requested -> Sourcing In Progress -> Ready for Pickup / Delayed / Partially Delivered / Cancelled & Refunded` (`Provisional Quote` never locked) | PASS | `CustomerTrackingPage.tsx`, `commitmentsStore.ts`; `verify-conformance-customer-hq.mjs` (`CP03-U006 NEG`) | Never labeled Locked Rate |
| CP03-U007 | Buttons & Modals: `[ Report / Flag Issue ]` (`1 Modal`) | PASS | `CustomerTrackingPage.tsx`, `ReportFlagModal.tsx`; `verify-conformance-customer-hq.mjs` (`CP03-U007 NEG`) | Empty report blocked |
| CP03-U008 | Explicit empty/error state (`Reference not found`) | PASS | `CustomerTrackingPage.tsx`; `verify-conformance-customer-hq.mjs` (`CP03-U008 NEG`, `NEG2`) | Unknown/other-customer ref returns not found |

- **CP-03 Reverse Audit (`UNSPECIFIED` UI Elements):** None on `CP-03`.
- **CP-03 Adversarial Negative Tests (`verify-conformance-customer-hq.mjs`):** `7` (`CP03-U008 NEG`, `CP03-U001 NEG`, `CP03-U004 NEG`, `CP03-U006 NEG`, `CP03-U007 NEG`, `CP03-U001 NEG2`, `CP03-U008 NEG2`) + `CP01-U002 NEG` (`/my/*` auth guard).
- **CP-03 Counts:** 8 units (mapped `8/8 = 100%`), 8 rows — PASS 8 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

## CP-04 — Saved Beneficiaries (`/my/beneficiaries`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `13 / 13` (`100%` of `CP04-U001..CP04-U013` from `scripts/audit/spec-units.mjs --file portal-customer.md --screen CP-04`)
- **Known Deviations on CP-04:** `0` (all 13 units implemented as specified).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| CP04-U001 | Section Count: `2 Sections`: (1) Saved Recipients Grid (Cash Pickup city or Bank IBAN), (2) Add Beneficiary Action | PASS | `CustomerBeneficiariesPage.tsx`; `verify-conformance-customer-hq.mjs` (`CP04-U001 NEG`, `NEG2`) | Scoped to customer; zero Source/WAC |
| CP04-U002 | Buttons & Modals: `+ Add New Beneficiary` (`1 Modal`, ID type/number, free-text if `Other`), `Edit / Remove` (`1 Confirmation Dialog`) | PASS | `CustomerBeneficiariesPage.tsx`; `verify-conformance-customer-hq.mjs` (`CP04-U002 NEG`) | Empty submit blocked |
| CP04-U003 | Item: `CNIC` | PASS | `CustomerBeneficiariesPage.tsx` | Available ID type |
| CP04-U004 | Item: `National ID` | PASS | `CustomerBeneficiariesPage.tsx` | Available ID type |
| CP04-U005 | Item: `Emirates ID` | PASS | `CustomerBeneficiariesPage.tsx` | Available ID type |
| CP04-U006 | Item: `Iqama` | PASS | `CustomerBeneficiariesPage.tsx` | Available ID type |
| CP04-U007 | Item: `Passport or another available verification document` | PASS | `CustomerBeneficiariesPage.tsx` | `Passport` + `Other` |
| CP04-U008 | Item: `+ Add New Beneficiary (1 Modal` | PASS | `CustomerBeneficiariesPage.tsx` | Opens modal |
| CP04-U009 | Item: `capturing beneficiary Identity document (CNIC` | PASS | `CustomerBeneficiariesPage.tsx` | ID capture |
| CP04-U010 | Item: `Passport or another available verification document) — type & number` | PASS | `CustomerBeneficiariesPage.tsx` | Type & number |
| CP04-U011 | Item: `with free-text description if Other)` | PASS | `CustomerBeneficiariesPage.tsx`; `verify-conformance-customer-hq.mjs` (`CP04-U011 NEG`) | Required when `Other` |
| CP04-U012 | Item: `Edit / Remove (1 Confirmation Dialog)` | PASS | `CustomerBeneficiariesPage.tsx`; `verify-conformance-customer-hq.mjs` (`CP04-U012 NEG`, `NEG2`) | Confirmation dialog required |
| CP04-U013 | Pre-registered beneficiaries require counter verification (`Staff PIN` + ID document check) before payout execution; no customer OTP | PASS | `CustomerBeneficiariesPage.tsx`, `customersStore.ts`; `verify-conformance-customer-hq.mjs` (`CP04-U013 NEG`) | Zero OTP; no self-payout |

- **CP-04 Reverse Audit (`UNSPECIFIED` UI Elements):** None on `CP-04`.
- **CP-04 Adversarial Negative Tests (`verify-conformance-customer-hq.mjs`):** `8` (`CP04-U002 NEG`, `CP04-U011 NEG`, `CP04-U012 NEG`, `CP04-U013 NEG`, `CP04-U001 NEG`, `CP04-U001 NEG2`, `CP04-U012 NEG2`, plus `CP04-U002` modal escape).
- **CP-04 Counts:** 13 units (mapped `13/13 = 100%`), 13 rows — PASS 13 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

## CP-05 — Profile & KYC Vault (`/my/profile`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `24 / 24` (`100%` of `CP05-U001..CP05-U024` from `scripts/audit/spec-units.mjs --file portal-customer.md --screen CP-05`)
- **Known Deviations on CP-05:** `0` (all 24 units implemented as specified).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| CP05-U001 | Section Count: `3 Sections`: Verified Personal Info (masked ID, Email, Contact/WhatsApp, MySarafi status) | PASS | `CustomerProfilePage.tsx`; `verify-conformance-customer-hq.mjs` (`CP05-U001 NEG`, `NEG2`) | Full ID never exposed; zero Source/WAC/OTP |
| CP05-U002 | Masked Identity document, Registered Email, Contact/WhatsApp, MySarafi status (`Active` / `Pending Activation`) | PASS | `CustomerProfilePage.tsx`, `maskIdNumber`; `verify-conformance-customer-hq.mjs` (`CP05-U002 NEG`) | Strictly scoped to active customer |
| CP05-U003 | Item: `CNIC` | PASS | `CustomerProfilePage.tsx` | Supported |
| CP05-U004 | Item: `National ID` | PASS | `CustomerProfilePage.tsx` | Supported |
| CP05-U005 | Item: `Emirates ID` | PASS | `CustomerProfilePage.tsx` | Supported |
| CP05-U006 | Item: `Iqama` | PASS | `CustomerProfilePage.tsx` | Supported |
| CP05-U007 | Item: `Passport or another available verification document` | PASS | `CustomerProfilePage.tsx` | `Passport` + `Other` |
| CP05-U008 | Item: `Masked Identity document` | PASS | `CustomerProfilePage.tsx` | Masked |
| CP05-U009 | Item: `Passport or another available verification document) (type & masked number)` | PASS | `CustomerProfilePage.tsx` | Masked |
| CP05-U010 | Item: `Registered Email (required — account identity)` | PASS | `CustomerProfilePage.tsx` | Read-only |
| CP05-U011 | Item: `Contact Number & WhatsApp Number (both asked; once one is provided` | PASS | `CustomerProfilePage.tsx` | `G6` dual display |
| CP05-U012 | Item: `the other becomes optional — G6)` | PASS | `CustomerProfilePage.tsx` | Verified |
| CP05-U013 | Item: `and MySarafi status (Active / Pending Activation)` | PASS | `CustomerProfilePage.tsx` | Status badge |
| CP05-U014 | KYC & Supporting Document Vault: Upload renewed ID or supporting proof (`Under Review` until HQ approves — `Case 19`) | PASS | `CustomerProfilePage.tsx`; `verify-conformance-customer-hq.mjs` (`CP05-U014 NEG`) | Empty upload blocked |
| CP05-U015 | Item: `Passport` | PASS | `CustomerProfilePage.tsx` | Supported |
| CP05-U016 | Item: `or Other with free-text description` | PASS | `CustomerProfilePage.tsx` | Supported |
| CP05-U017 | Item: `Upload renewed identity document` | PASS | `CustomerProfilePage.tsx` | Upload modal |
| CP05-U018 | Security, Sessions & Account Changes (`G6 — Option A`): Active sessions + `[ Change Password ]` + `[ Log Out All Devices ]` + `[ Request Email / Contact Update ]` | PASS | `CustomerProfilePage.tsx`; `verify-conformance-customer-hq.mjs` (`CP05-U018 NEG`) | Password empty/mismatch rejected |
| CP05-U019 | Registered email/contact/WhatsApp changes stay branch-controlled (require branch visit + physical KYC); lost passwords use `Forgot password` | PASS | `CustomerProfilePage.tsx`; `verify-conformance-customer-hq.mjs` (`CP05-U019 NEG`) | No online email/contact edit |
| CP05-U020 | Item: `registered email` | PASS | `CustomerProfilePage.tsx` | Branch-controlled |
| CP05-U021 | Item: `contact` | PASS | `CustomerProfilePage.tsx` | Branch-controlled |
| CP05-U022 | Item: `and WhatsApp changes require branch visit + physical KYC verification + branch-controlled update` | PASS | `CustomerProfilePage.tsx` | Branch-controlled |
| CP05-U023 | Item: `protecting customers with active loans or Katha balances; lost passwords use self-service Forgot password` | PASS | `AuthPages.tsx`, `CustomerProfilePage.tsx` | Self-service `/my/forgot` |
| CP05-U024 | Modals: `[ Upload Document ]` (`1 Modal`), `[ Log Out All Devices ]` (`1 Confirmation Dialog`) | PASS | `CustomerProfilePage.tsx`; `verify-conformance-customer-hq.mjs` (`CP05-U024 NEG`) | Confirmation dialog required |

- **CP-05 Reverse Audit (`UNSPECIFIED` UI Elements):** None on `CP-05`.
- **CP-05 Adversarial Negative Tests (`verify-conformance-customer-hq.mjs`):** `8` (`CP05-U001 NEG`, `CP05-U019 NEG`, `CP05-U014 NEG`, `CP05-U018 NEG`, `CP05-U024 NEG`, `CP05-U001 NEG2`, `CP05-U002 NEG`, plus `CP05-U016` modal validation).
- **CP-05 Counts:** 24 units (mapped `24/24 = 100%`), 24 rows — PASS 24 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

## Customer Portal Section 1 (`CPSEC`) — Purpose, Security & Client Boundaries — REAUDIT DONE

- **Mechanical Spec Coverage:** `32 / 32` (`100%` of `CPSEC-U001..CPSEC-U032` from `scripts/audit/spec-units.mjs --file portal-customer.md --screen CPSEC`)
- **Known Deviations on CPSEC:**
  - `CPSEC-U004` (`DEVIATION`, `1` unit): Email + password with single-use activation link (`/my/activate`) instead of SMS/email OTP.
  - `CPSEC-U021` (`DEVIATION`, `1` unit): 10-minute inactivity auto-logout timer is not enforced in the in-memory prototype.
  - `CPSEC-U022` (`DEVIATION`, `1` unit): Language toggle `[ English | اردو (Urdu) | العربية (Arabic) ]` deferred post-v1 (English-only UI).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| CPSEC-U001 | Account Creation & Activation: created by Branch Manager (`Manager PIN`) or HQ (`HQ PIN`) with Email + Contact/WhatsApp (`G6`) | PASS | `AddCustomerModal.tsx`; `verify-conformance-customer-hq.mjs` (`CPSEC-U001 NEG`) | Customers have zero admin/branch controls |
| CPSEC-U002 | Counter Tellers cannot create customers | PASS | `CustomersPage.tsx`; `verify-conformance-customer-hq.mjs` (`CPSEC-U002 NEG`) | Teller blocked |
| CPSEC-U003 | New accounts default to `Pending Activation` (not a risk status) | PASS | `customersStore.ts` | Default status |
| CPSEC-U004 | 4-step single-use, non-expiring activation link (`/my/activate`); resend invalidates earlier unused link | DEVIATION | `AuthPages.tsx`, `customersStore.ts`; `verify-conformance-customer-hq.mjs` (`CPSEC-U004 NEG`) | Email + password + activation link instead of OTP; invalid token rejected |
| CPSEC-U005 | Counter Independence (`D4`): counter transactions never depend on account activation | PASS | `CounterModals.tsx` | `Pending Activation` blocked on `/my/login` only |
| CPSEC-U006 | Activation only controls MySarafi access (email alerts may send before activation; in-app/statements/tracker require `Active`) | PASS | `AuthPages.tsx`, `mailboxStore.ts` | Enforced on `/my/login` |
| CPSEC-U007 | Login & Password Reset (No Customer OTP Anywhere): log in with registered email + password | PASS | `AuthPages.tsx`; `verify-conformance-customer-hq.mjs` (`CPSEC-U007 NEG`) | Zero OTP on `/my/login` |
| CPSEC-U008 | Lost passwords use self-service `Forgot password` reset | PASS | `AuthPages.tsx`; `verify-conformance-customer-hq.mjs` (`CPSEC-U008 NEG`) | `/my/forgot` -> `/my/reset` |
| CPSEC-U009 | No customer OTP (`Email OTP`, `Phone SMS OTP`, `WhatsApp OTP`, `6-digit OTP`) in any flow | PASS | `audit_step5_dynamic.mjs`, `verify-conformance-customer-hq.mjs` | Zero OTP |
| CPSEC-U010 | Item: `no Email OTP` | PASS | `AuthPages.tsx` | Absent |
| CPSEC-U011 | Item: `Phone SMS OTP` | PASS | `AuthPages.tsx` | Absent |
| CPSEC-U012 | Item: `WhatsApp OTP` | PASS | `AuthPages.tsx` | Absent |
| CPSEC-U013 | Item: `or 6-digit OTP` | PASS | `AuthPages.tsx` | Absent |
| CPSEC-U014 | Customer Notification Center (`Case 49`): real-time in-app alerts scoped strictly to that customer | PASS | `customerNotificationsStore.ts`; `verify-phase7a.mjs` | Scoped |
| CPSEC-U015 | Item: `withdrawals` | PASS | `customerNotificationsStore.ts` | Supported |
| CPSEC-U016 | Item: `scheduled fulfilments` | PASS | `customerNotificationsStore.ts` | Supported |
| CPSEC-U017 | Item: `loan due/overdue/repayment updates` | PASS | `customerNotificationsStore.ts` | Supported |
| CPSEC-U018 | Item: `and security/recovery events` | PASS | `customerNotificationsStore.ts` | Supported |
| CPSEC-U019 | Automatic customer notifications are non-blocking | PASS | `customerNotificationsStore.ts` | No blocking ack |
| CPSEC-U020 | Dispute Flagging: `[ Report / Flag Issue ]` alerts HQ & Branch Manager without auto-reversing balances (`Case 36`) | PASS | `ReportFlagModal.tsx`, `flagsStore.ts` | No balance reversal |
| CPSEC-U021 | Session & Language: 10-minute inactivity auto-logout | DEVIATION | `CustomerLayout.tsx` | Inactivity timer not enforced in in-memory prototype |
| CPSEC-U022 | Toggle `[ English | اردو (Urdu) | العربية (Arabic) ]` | DEVIATION | `CustomerLayout.tsx` | English-only UI in prototype |
| CPSEC-U023 | 9-Option Universal Timeframe Filter | PASS | `CustomerLayout.tsx`, `TimeframeFilter.tsx`; `verify-conformance-customer-hq.mjs` (`CPSEC-U023 NEG`) | All 9 options present |
| CPSEC-U024 | Item: `All Records` | PASS | `TimeframeFilter.tsx` | Option 1 |
| CPSEC-U025 | Item: `Today` | PASS | `TimeframeFilter.tsx` | Option 2 |
| CPSEC-U026 | Item: `Yesterday` | PASS | `TimeframeFilter.tsx` | Option 3 |
| CPSEC-U027 | Item: `This Week` | PASS | `TimeframeFilter.tsx` | Option 4 |
| CPSEC-U028 | Item: `This Month` | PASS | `TimeframeFilter.tsx` | Option 5 |
| CPSEC-U029 | Item: `This Quarter` | PASS | `TimeframeFilter.tsx` | Option 6 |
| CPSEC-U030 | Item: `This Year` | PASS | `TimeframeFilter.tsx` | Option 7 |
| CPSEC-U031 | Item: `Custom Date` | PASS | `TimeframeFilter.tsx` | Option 8 |
| CPSEC-U032 | Item: `Custom Duration` | PASS | `TimeframeFilter.tsx` | Option 9 |

- **CPSEC Reverse Audit (`UNSPECIFIED` UI Elements):** None (all header controls map to `CPSEC-U001..U032`).
- **CPSEC Adversarial Negative Tests (`verify-conformance-customer-hq.mjs`):** `6` (`CPSEC-U001 NEG`, `CPSEC-U002 NEG`, `CPSEC-U004 NEG`, `CPSEC-U007 NEG`, `CPSEC-U008 NEG`, `CPSEC-U023 NEG`) + `CP01-U033 NEG` / `CP01-U036 NEG`.
- **CPSEC Counts:** 32 units (mapped `32/32 = 100%`), 32 rows — PASS 29 / PARTIAL 0 / MISSING 0 / DEVIATION 3 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

---

## Part 2: Main Admin / HQ Portal (`HQ-01` to `HQ-16`)

### HQ-01 — Executive Dashboard (`/admin/dashboard`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `67 / 67` (`100%` of `HQ01-U001..HQ01-U067` from `scripts/audit/spec-units.mjs --file portal-main-admin.md --screen HQ-01`)
- **Known Deviations on HQ-01:**
  - `HQ01-U002`, `HQ01-U006`, `HQ01-U014` (`DEVIATION`, `3` units): Per-pair P&L cards use seeded baseline figures in `src/mock/hq-finance.ts` (with live `ratesStore` `PKR` conversion via optional HQ-only toggle) rather than full transaction-level cost-layer attribution.
  - `HQ01-U028`, `HQ01-U066` (`DEVIATION`, `2` units): Unified HQ Approvals Inbox (`Approve` / `Reject`) replaces separate simulate buttons.

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| HQ01-U001 | Section Count: `5 Sections` | PASS | `AdminDashboardPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ01-U001 NEG`, `NEG2`) | All 5 sections verified; zero OTP |
| HQ01-U002 | Operational Flow & Central Per-Pair Business Profit Cards (`AED/PKR`, `AED/SAR`, `SAR/PKR` in margin currency; never added in primary view; optional PKR toggle) | DEVIATION | `AdminDashboardPage.tsx`, `hq-finance.ts`; `verify-conformance-customer-hq.mjs` (`HQ01-U002 NEG`) | Seeded baseline P&L figures + live `ratesStore` PKR toggle; primary pairs never added |
| HQ01-U003 | Item: `AED/PKR` | PASS | `AdminDashboardPage.tsx` | Pair card |
| HQ01-U004 | Item: `AED/SAR` | PASS | `AdminDashboardPage.tsx` | Pair card |
| HQ01-U005 | Item: `SAR/PKR — both directions shown as detail lines under each pair` | PASS | `AdminDashboardPage.tsx` | Pair card + direction lines |
| HQ01-U006 | Item: `each in its pair's margin currency; no cross-pair totalling in the primary view` | DEVIATION | `AdminDashboardPage.tsx`, `hq-finance.ts` | Seeded baseline P&L; no cross-pair primary total |
| HQ01-U007 | Item: `plus optional HQ-only PKR-converted summary toggle; Realized` | PASS | `AdminDashboardPage.tsx`; `verify-phase8a.mjs` | HQ-only PKR toggle |
| HQ01-U008 | Item: `Provisional` | PASS | `AdminDashboardPage.tsx` | Margin pill |
| HQ01-U009 | Item: `Committed` | PASS | `AdminDashboardPage.tsx` | Margin pill |
| HQ01-U010 | Item: `Estimated` | PASS | `AdminDashboardPage.tsx` | Margin pill |
| HQ01-U011 | Item: `Expenses & Bank Fees` | PASS | `AdminDashboardPage.tsx` | Margin pill |
| HQ01-U012 | Item: `Unrealized pills—never branch-owned P&L` | PASS | `AdminDashboardPage.tsx` | Margin pill |
| HQ01-U013 | Item: `Separate AED` | PASS | `AdminDashboardPage.tsx` | Separate flow cards |
| HQ01-U014 | Item: `and Per-Currency-Pair Business Net Profit/Loss (AED/PKR` | DEVIATION | `AdminDashboardPage.tsx`, `hq-finance.ts` | Seeded baseline P&L |
| HQ01-U015 | Item: `Unrealized pills—never branch-owned P&L)` | PASS | `AdminDashboardPage.tsx` | Never branch-owned |
| HQ01-U016 | Operational Volume & Risk Cards (4 clickable cards) | PASS | `AdminDashboardPage.tsx`; `verify-phase8a.mjs` | All 4 cards |
| HQ01-U017 | Item: `Today's Transactions` | PASS | `AdminDashboardPage.tsx` | Card 1 |
| HQ01-U018 | Item: `Active & Scheduled Hawalas` | PASS | `AdminDashboardPage.tsx` | Card 2 |
| HQ01-U019 | Item: `Pending & Promised Payouts` | PASS | `AdminDashboardPage.tsx` | Card 3 |
| HQ01-U020 | Item: `Partner/Credit/Loan/Commitment Alerts` | PASS | `AdminDashboardPage.tsx` | Card 4 |
| HQ01-U021 | Branch Cash & Bank Position Matrix | PASS | `AdminDashboardPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ01-U021 NEG`) | Cash & Bank never combined |
| HQ01-U022 | Item: `Location [UAE` | PASS | `AdminDashboardPage.tsx` | Row UAE |
| HQ01-U023 | Item: `Pakistan` | PASS | `AdminDashboardPage.tsx` | Row Pakistan |
| HQ01-U024 | Item: `KSA], Opening Sign-Off, AED/PKR/SAR Cash, Corporate Bank Accounts, Reserved, Usable Physical Cash, Usable Bank Balance` | PASS | `AdminDashboardPage.tsx` | All columns |
| HQ01-U025 | Item: `Table (Location [UAE` | PASS | `AdminDashboardPage.tsx` | Matrix table |
| HQ01-U026 | Item: `KSA] ... Usable Bank Balance)` | PASS | `AdminDashboardPage.tsx` | Matrix table |
| HQ01-U027 | Row click opens `Location Cash & Bank Inspection Drawer` | PASS | `AdminDashboardPage.tsx`; `verify-phase8a.mjs` | Drawer verified |
| HQ01-U028 | HQ Central Daily Summary & `"Needs Immediate Attention"` Queue (`Cases 49, 55`) | DEVIATION | `AdminDashboardPage.tsx`, `hqApprovalsStore.ts`; `verify-conformance-customer-hq.mjs` (`HQ01-U028 NEG`) | Unified HQ Approvals Inbox replaces separate simulate buttons; resolved item cannot be approved twice |
| HQ01-U029 | Item: `UAE` | PASS | `AdminDashboardPage.tsx` | Branch slice |
| HQ01-U030 | Item: `KSA` | PASS | `AdminDashboardPage.tsx` | Branch slice |
| HQ01-U031 | Item: `Branch-wise (UAE` | PASS | `AdminDashboardPage.tsx` | Branch-wise summary |
| HQ01-U032 | Item: `KSA) Collect Today` | PASS | `AdminDashboardPage.tsx` | Collect Today |
| HQ01-U033 | Item: `Pay Today` | PASS | `AdminDashboardPage.tsx` | Pay Today |
| HQ01-U034 | Item: `Customer Fulfilments` | PASS | `AdminDashboardPage.tsx` | Fulfilments |
| HQ01-U035 | Item: `Overdue Obligations` | PASS | `AdminDashboardPage.tsx` | Overdue |
| HQ01-U036 | Item: `Source 2 Replenishment Exposure` | PASS | `AdminDashboardPage.tsx` | Exposure |
| HQ01-U037 | Item: `Future Commitments` | PASS | `AdminDashboardPage.tsx` | Commitments |
| HQ01-U038 | Item: `Opening Variances` | PASS | `AdminDashboardPage.tsx` | Variances |
| HQ01-U039 | Item: `Pending Faraq Closings` | PASS | `AdminDashboardPage.tsx` | Faraq |
| HQ01-U040 | Item: `Partner Disputes` | PASS | `AdminDashboardPage.tsx` | Disputes |
| HQ01-U041 | Item: `Unlinked Faxes` | PASS | `AdminDashboardPage.tsx` | Unlinked faxes |
| HQ01-U042 | Item: `Notification Failures (Cases 49` | PASS | `AdminDashboardPage.tsx` | Notification failures |
| HQ01-U043 | Item: `55)` | PASS | `AdminDashboardPage.tsx` | Verified |
| HQ01-U044 | Real-Time Master Activity Stream & HQ Notification Center | PASS | `AdminDashboardPage.tsx`, `NotificationBell.tsx` | Live stream + bell |
| HQ01-U045 | Item: `Time` | PASS | `AdminDashboardPage.tsx` | Column |
| HQ01-U046 | Item: `Ref` | PASS | `AdminDashboardPage.tsx` | Column |
| HQ01-U047 | Item: `Operating Branch` | PASS | `AdminDashboardPage.tsx` | Column |
| HQ01-U048 | Item: `Payout Location` | PASS | `AdminDashboardPage.tsx` | Column |
| HQ01-U049 | Item: `Customer` | PASS | `AdminDashboardPage.tsx` | Column |
| HQ01-U050 | Item: `Type` | PASS | `AdminDashboardPage.tsx` | Column |
| HQ01-U051 | Item: `Inflow` | PASS | `AdminDashboardPage.tsx` | Column |
| HQ01-U052 | Item: `Outflow` | PASS | `AdminDashboardPage.tsx` | Column |
| HQ01-U053 | Item: `Agreed Rate` | PASS | `AdminDashboardPage.tsx` | Column |
| HQ01-U054 | Item: `Margin Status` | PASS | `AdminDashboardPage.tsx` | Column |
| HQ01-U055 | Item: `Entered By` | PASS | `AdminDashboardPage.tsx` | Column |
| HQ01-U056 | Item: `Physical Handler` | PASS | `AdminDashboardPage.tsx` | Column |
| HQ01-U057 | Item: `External Party` | PASS | `AdminDashboardPage.tsx` | Column |
| HQ01-U058 | Item: `Print Status` | PASS | `AdminDashboardPage.tsx` | Column |
| HQ01-U059 | Item: `Status` | PASS | `AdminDashboardPage.tsx` | Column |
| HQ01-U060 | Item: `Live table (Time` | PASS | `AdminDashboardPage.tsx` | Live stream |
| HQ01-U061 | Item: `Status) + Notification Center bell/drawer` | PASS | `AdminDashboardPage.tsx`, `AdminLayout.tsx` | Bell drawer |
| HQ01-U062 | Row click opens `Timeline & Journal Drawer` | PASS | `AdminDashboardPage.tsx`; `verify-phase8a.mjs` | Drawer verified |
| HQ01-U063 | Modals/Drawers: 2 Drawers, 2 Confirmation Dialogs, + 9 Quick Action modals | PASS | `AdminDashboardPage.tsx`, `AdminLayout.tsx` | All wired |
| HQ01-U064 | Item: `2 Drawers (Location Cash & Bank Inspection` | PASS | `AdminDashboardPage.tsx` | Drawer 1 |
| HQ01-U065 | Item: `Timeline & Journal)` | PASS | `AdminDashboardPage.tsx` | Drawer 2 |
| HQ01-U066 | Item: `2 Confirmation Dialogs (Quick Approve Faraq/VIP Override)` | DEVIATION | `AdminDashboardPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ01-U066 NEG`, `NEG2`) | Unified Inbox Approve (`HQ PIN`) & Reject (mandatory reason) |
| HQ01-U067 | Item: `+ 9 + Quick Action modals` | PASS | `AdminLayout.tsx`; `verify-phase9a.mjs` | All 9 Quick Actions |

- **HQ-01 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - Sortable headers (`Type`, `Branch`, `Ref`, `Summary`) and filter dropdowns (`All Branches`, `All Types`) in S4 Unified HQ Approvals Inbox — **KEEP** (standard table UX; added to `DOC-SYNC.md`).
- **HQ-01 Adversarial Negative Tests (`verify-conformance-customer-hq.mjs`):** `8` (`HQ01-U001 NEG`, `HQ01-U001 NEG2`, `HQ01-U002 NEG`, `HQ01-U021 NEG`, `HQ01-U028 NEG`, `HQ01-U066 NEG`, `HQ01-U066 NEG2`, `HQ01-U067 NEG`).
- **HQ-01 Counts:** 67 units (mapped `67/67 = 100%`), 67 rows — PASS 62 / PARTIAL 0 / MISSING 0 / DEVIATION 5 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

### HQ-02 — Global Customer Directory (`/admin/customers`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `25 / 25` (`100%` of `HQ02-U001..HQ02-U025` from `scripts/audit/spec-units.mjs --file portal-main-admin.md --screen HQ-02`)
- **Known Deviations on HQ-02:**
  - `HQ02-U004`, `HQ02-U025` (`DEVIATION`, `2` units): `Frozen` status on customer record does not automatically block counter or MySarafi transactions in the prototype.

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| HQ02-U001 | Section Count: `3 Sections`: (1) Search & Filter Toolbar, (2) Customer Master Table, (3) Pagination & Export Bar | PASS | `AdminCustomersPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ02-U001 NEG`) | All 3 sections; zero OTP |
| HQ02-U002 | Item: `Branch, Status: Active` | PASS | `AdminCustomersPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ02-U002 NEG`) | Non-existent search shows clean empty state |
| HQ02-U003 | Item: `Pending Activation` | PASS | `AdminCustomersPage.tsx` | Status filter & badge |
| HQ02-U004 | Item: `Frozen` | DEVIATION | `AdminCustomersPage.tsx`, `customersStore.ts` | Filter & badge present; `Frozen` does not block counter/MySarafi transactions in prototype |
| HQ02-U005 | Item: `Defaulted` | PASS | `AdminCustomersPage.tsx` | Status filter |
| HQ02-U006 | Item: `VIP Credit, KYC Status` | PASS | `AdminCustomersPage.tsx` | Filter chips |
| HQ02-U007 | Item: `3 Sections: (1) Search & Filter Toolbar (Branch, Status: Active` | PASS | `AdminCustomersPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ02-U007 NEG`) | AED/PKR/SAR never combined |
| HQ02-U008 | Item: `VIP Credit, KYC Status), (2) Customer Master Table, (3) Pagination & Export Bar` | PASS | `AdminCustomersPage.tsx` | S1-S3 verified |
| HQ02-U009 | Modals/Drawers: `Add/Edit Customer` (`HQ PIN` / `Manager PIN`, Tellers blocked), resend activation, `G6 Option A` updates, `Freeze/Unfreeze` | PASS | `AddCustomerModal.tsx`; `verify-conformance-customer-hq.mjs` (`HQ02-U009 NEG`, `NEG2`) | Empty required fields blocked; Teller blocked |
| HQ02-U010 | Item: `CNIC` | PASS | `AddCustomerModal.tsx` | ID type |
| HQ02-U011 | Item: `National ID` | PASS | `AddCustomerModal.tsx` | ID type |
| HQ02-U012 | Item: `Emirates ID` | PASS | `AddCustomerModal.tsx` | ID type |
| HQ02-U013 | Item: `Iqama` | PASS | `AddCustomerModal.tsx` | ID type |
| HQ02-U014 | Item: `Passport or another available verification document` | PASS | `AddCustomerModal.tsx` | `Passport` + `Other` |
| HQ02-U015 | Item: `1 Form Modal (Add/Edit Customer: Email required` | PASS | `AddCustomerModal.tsx` | Email required |
| HQ02-U016 | Item: `plus Contact Number & WhatsApp Number where once one is provided` | PASS | `AddCustomerModal.tsx`; `verify-conformance-customer-hq.mjs` (`HQ02-U016 NEG`) | Both empty blocked |
| HQ02-U017 | Item: `the other is optional` | PASS | `AddCustomerModal.tsx` | `G6` rule |
| HQ02-U018 | Item: `and Identity document (CNIC` | PASS | `AddCustomerModal.tsx` | Required |
| HQ02-U019 | Item: `Passport or another available verification document) with type` | PASS | `AddCustomerModal.tsx` | Required |
| HQ02-U020 | Item: `number` | PASS | `AddCustomerModal.tsx` | Required |
| HQ02-U021 | Item: `photo` | PASS | `AddCustomerModal.tsx` | Capture/upload |
| HQ02-U022 | Item: `non-expiring activation link` | PASS | `customersStore.ts`; `verify-conformance-customer-hq.mjs` (`HQ02-U022 NEG`) | Wrong PIN rejected on Resend |
| HQ02-U023 | Item: `invalidating the earlier unused link` | PASS | `customersStore.ts`; `verify-phase7a.mjs` | Single-use rotation |
| HQ02-U024 | Item: `and process G6 Option A branch-controlled email/contact updates)` | PASS | `AdminCustomerDetailPage.tsx` | PIN-gated |
| HQ02-U025 | Item: `1 Confirmation Dialog (Freeze/Unfreeze)` | DEVIATION | `AdminCustomersPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ02-U025 NEG`) | Confirmation Dialog + PIN required; `Frozen` has no blocking effect in prototype |

- **HQ-02 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - Sortable table headers (`ID`, `Customer`, `Branch`) and pagination (`Prev`, `Next`) in S2 — **KEEP** (standard directory UX; added to `DOC-SYNC.md`).
- **HQ-02 Adversarial Negative Tests (`verify-conformance-customer-hq.mjs`):** `8` (`HQ02-U001 NEG`, `HQ02-U002 NEG`, `HQ02-U007 NEG`, `HQ02-U009 NEG`, `HQ02-U009 NEG2`, `HQ02-U016 NEG`, `HQ02-U022 NEG`, `HQ02-U025 NEG`).
- **HQ-02 Counts:** 25 units (mapped `25/25 = 100%`), 25 rows — PASS 23 / PARTIAL 0 / MISSING 0 / DEVIATION 2 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

### HQ-03 — Customer Profile / Katha, Quotas & Loans Deep-Dive (`/admin/customers/:id`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `23 / 23` (`100%` of `HQ03-U001..HQ03-U023` from `scripts/audit/spec-units.mjs --file portal-main-admin.md --screen HQ-03`)
- **Known Deviations on HQ-03:**
  - `HQ03-U021`, `HQ03-U023` (`DEVIATION`, `2` units): Bad-Debt Write-Off Console settles active `LoanReceivable` to `Written Off` + posts GL contra entry in `journalStore` using prototype write-off semantics (`Credit Settlement / Bad-Debt Write-Off Console`).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| HQ03-U001 | Section Count: `6 Sections` | PASS | `AdminCustomerDetailPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ03-U001 NEG`) | All 6 sections verified; zero OTP |
| HQ03-U002 | Identity Header & Credit Quota Config (`Approved \| Used \| Reserved \| Available`) with overdue alert/review flag (no blanket freeze) | PASS | `AdminCustomerDetailPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ03-U002 NEG`) | No blanket freeze |
| HQ03-U003 | Item: `Approved` | PASS | `AdminCustomerDetailPage.tsx` | Displayed |
| HQ03-U004 | Item: `Used` | PASS | `AdminCustomerDetailPage.tsx` | Displayed |
| HQ03-U005 | Item: `Reserved` | PASS | `AdminCustomerDetailPage.tsx` | Displayed |
| HQ03-U006 | Item: `Available` | PASS | `AdminCustomerDetailPage.tsx` | Displayed |
| HQ03-U007 | AED, PKR and SAR Pocket Cards (`Available`, `Reserved`, derived `CreditExposure`; never combined) | PASS | `AdminCustomerDetailPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ03-U007 NEG`) | Never combined |
| HQ03-U008 | Item: `derived CreditExposure view; AED` | PASS | `AdminCustomerDetailPage.tsx` | Derived live |
| HQ03-U009 | Item: `PKR and SAR are never combined` | PASS | `AdminCustomerDetailPage.tsx` | Separate cards |
| HQ03-U010 | Item: `totalled or netted against each other.` | PASS | `AdminCustomerDetailPage.tsx` | Never netted |
| HQ03-U011 | Active `LoanReceivable` / `LoanPayable` & `DueItem` Schedule (`OriginalDueDate` preserved on extensions) | PASS | `AdminCustomerDetailPage.tsx`; `verify-phase8a.mjs` | Separate from Katha |
| HQ03-U012 | Saved Beneficiaries Table | PASS | `AdminCustomerDetailPage.tsx` | Synced with `customersStore` |
| HQ03-U013 | Transaction & 3rd-Party Deposit History with `Timeline` drawer | PASS | `AdminCustomerDetailPage.tsx` | Wired to `ledgerStore` |
| HQ03-U014 | KYC & Supporting Document Vault | PASS | `AdminCustomerDetailPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ03-U014 NEG`) | Unknown ID shows `Customer not found` |
| HQ03-U015 | Modals/Drawers: 3 Form Modals, 1 Write-Off Modal, 1 Document Viewer Modal, 1 Confirmation Dialog | PASS | `AdminCustomerDetailPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ03-U015 NEG`) | Negative/empty quota blocked |
| HQ03-U016 | Item: `Configure Credit Quota` | PASS | `AdminCustomerDetailPage.tsx` | PIN-gated |
| HQ03-U017 | Item: `Approve/Extend Loan Due Date preserving OriginalDueDate` | PASS | `AdminCustomerDetailPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ03-U017 NEG`) | Preserves OriginalDueDate |
| HQ03-U018 | Item: `Add/Edit Beneficiary` | PASS | `AdminCustomerDetailPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ03-U018 NEG`) | Empty fields blocked |
| HQ03-U019 | Item: `3 Form Modals (Configure Credit Quota` | PASS | `AdminCustomerDetailPage.tsx` | Verified |
| HQ03-U020 | Item: `Add/Edit Beneficiary)` | PASS | `AdminCustomerDetailPage.tsx` | Verified |
| HQ03-U021 | Item: `1 Write-Off Modal (Credit Settlement / Bad-Debt Write-Off Console)` | DEVIATION | `AdminCustomerDetailPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ03-U021 NEG`) | Prototype write-off semantics; empty reason blocked |
| HQ03-U022 | Item: `1 Document Viewer Modal` | PASS | `AdminCustomerDetailPage.tsx` | Verified |
| HQ03-U023 | Item: `1 Confirmation Dialog (Approve Write-Off with HQ PIN)` | DEVIATION | `AdminCustomerDetailPage.tsx`; `verify-phase8a.mjs` | Prototype write-off confirmation + GL contra |

- **HQ-03 Reverse Audit (`UNSPECIFIED` UI Elements):** None (all sections and buttons map to `HQ03-U001..U023`).
- **HQ-03 Adversarial Negative Tests (`verify-conformance-customer-hq.mjs`):** `8` (`HQ03-U001 NEG`, `HQ03-U002 NEG`, `HQ03-U007 NEG`, `HQ03-U014 NEG`, `HQ03-U015 NEG`, `HQ03-U017 NEG`, `HQ03-U018 NEG`, `HQ03-U021 NEG`).
- **HQ-03 Counts:** 23 units (mapped `23/23 = 100%`), 23 rows — PASS 21 / PARTIAL 0 / MISSING 0 / DEVIATION 2 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

### HQ-04 — Master Transaction Register (`/admin/ledgers`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `12 / 12` (`100%` of `HQ04-U001..HQ04-U012` from `scripts/audit/spec-units.mjs --file portal-main-admin.md --screen HQ-04`)
- **Known Deviations on HQ-04:** `0` (all 12 units implemented as specified).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| HQ04-U001 | Section Count: `3 Sections`: (1) Advanced Filters, (2) Master Transaction Table (`5-Min Edit Lock`), (3) Filtered Summary Bar | PASS | `AdminLedgersPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ04-U001 NEG`, `NEG2`, `NEG3`) | Zero OTP; `Locked` after 5 min; `?empty=1` clean |
| HQ04-U002 | Item: `Type, Currency, Physical Handler Staff, Print Status: Optional / Not Requested` | PASS | `AdminLedgersPage.tsx` | All filters present |
| HQ04-U003 | Item: `ORIGINAL` | PASS | `AdminLedgersPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ04-U003 NEG`, `NEG2`) | Per-currency summary & PKR filter isolation |
| HQ04-U004 | Item: `COPY / REPRINT` | PASS | `AdminLedgersPage.tsx` | Filter & audit log |
| HQ04-U005 | Item: `Print Retry Queue, Note Condition: Normal` | PASS | `AdminLedgersPage.tsx` | Filter present |
| HQ04-U006 | Item: `Damaged` | PASS | `AdminLedgersPage.tsx` | Filter present |
| HQ04-U007 | Item: `3 Sections: (1) Advanced Filters` | PASS | `AdminLedgersPage.tsx` | S1 verified |
| HQ04-U008 | Item: `Damaged), (2) Master Transaction Table (5-Min Edit Lock), (3) Filtered Summary Bar` | PASS | `AdminLedgersPage.tsx` | S2 & S3 verified |
| HQ04-U009 | Modals/Drawers: 1 Drawer (`Transaction Timeline & Journal`), 1 Form Modal (`Contra-Entry Reversal`), 1 Modal (`Reprint`) | PASS | `AdminLedgersPage.tsx` | All 3 present |
| HQ04-U010 | Item: `1 Drawer (Transaction Timeline & Journal)` | PASS | `AdminLedgersPage.tsx` | Opens from `Journal` button |
| HQ04-U011 | Item: `1 Form Modal (Contra-Entry Reversal with mandatory reason + HQ PIN)` | PASS | `AdminLedgersPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ04-U011 NEG`, `NEG2`) | Empty reason & wrong PIN `9999` rejected |
| HQ04-U012 | Item: `1 Modal (Reprint with COPY/REPRINT Reason)` | PASS | `AdminLedgersPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ04-U012 NEG`) | Empty reason blocked |

- **HQ-04 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - Sortable table headers (`Time / Lock`, `Ref`, `Branch`, `Type`, `Status`) and `Prev` / `Next` pagination — **KEEP** (standard table UX; added to `DOC-SYNC.md`).
- **HQ-04 Adversarial Negative Tests (`verify-conformance-customer-hq.mjs`):** `8` (`HQ04-U001 NEG`, `HQ04-U001 NEG2`, `HQ04-U001 NEG3`, `HQ04-U003 NEG`, `HQ04-U003 NEG2`, `HQ04-U011 NEG`, `HQ04-U011 NEG2`, `HQ04-U012 NEG`).
- **HQ-04 Counts:** 12 units (mapped `12/12 = 100%`), 12 rows — PASS 12 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

### HQ-05 — Katha-to-Katha Peer Transfer Desk (`/admin/ledgers/peer-transfer`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `11 / 11` (`100%` of `HQ05-U001..HQ05-U011` from `scripts/audit/spec-units.mjs --file portal-main-admin.md --screen HQ-05`)
- **Known Deviations on HQ-05:** `0` (all 11 units implemented as specified).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| HQ05-U001 | Section Count: `2 Sections`: (1) Peer Transfer Form, (2) Recent Peer Transfers Table | PASS | `AdminPeerTransferPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ05-U001 NEG`) | `?error=1` clean |
| HQ05-U002 | Item: `Sender` | PASS | `AdminPeerTransferPage.tsx` | Sender selector |
| HQ05-U003 | Item: `Receiver` | PASS | `AdminPeerTransferPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ05-U003 NEG`) | Self-transfer / `0` blocked |
| HQ05-U004 | Item: `Currency` | PASS | `AdminPeerTransferPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ05-U004 NEG`) | AED/PKR/SAR never combined |
| HQ05-U005 | Item: `Amount` | PASS | `AdminPeerTransferPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ05-U005 NEG`, `NEG2`) | Overdraw & negative blocked |
| HQ05-U006 | Item: `Narration` | PASS | `AdminPeerTransferPage.tsx` | Narration input |
| HQ05-U007 | Item: `Staff PIN — no customer OTP` | PASS | `AdminPeerTransferPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ05-U007 NEG`) | Zero OTP |
| HQ05-U008 | Item: `2 Sections: (1) Peer Transfer Form` | PASS | `AdminPeerTransferPage.tsx` | S1 verified |
| HQ05-U009 | Item: `Staff PIN — no customer OTP)` | PASS | `AdminPeerTransferPage.tsx` | PIN-gated |
| HQ05-U010 | Item: `(2) Recent Peer Transfers Table` | PASS | `AdminPeerTransferPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ05-U010 NEG`) | `?empty=1` clean |
| HQ05-U011 | Modals/Drawers: `1 Confirmation Dialog`, `1 Digital Voucher Preview Modal` | PASS | `AdminPeerTransferPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ05-U011 NEG`) | Voucher hides WAC/profit |

- **HQ-05 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - Sortable headers (`Time`, `Ref`, `Acting Branch`, `Status`) and `Prev` / `Next` pagination in S2 — **KEEP** (standard table UX; added to `DOC-SYNC.md`).
- **HQ-05 Adversarial Negative Tests (`verify-conformance-customer-hq.mjs`):** `8` (`HQ05-U001 NEG`, `HQ05-U003 NEG`, `HQ05-U004 NEG`, `HQ05-U005 NEG`, `HQ05-U005 NEG2`, `HQ05-U007 NEG`, `HQ05-U010 NEG`, `HQ05-U011 NEG`).
- **HQ-05 Counts:** 11 units (mapped `11/11 = 100%`), 11 rows — PASS 11 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

### HQ-06 — Customer Katha Statement Generator (`/admin/ledgers/statements`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `19 / 19` (`100%` of `HQ06-U001..HQ06-U019` from `scripts/audit/spec-units.mjs --file portal-main-admin.md --screen HQ-06`)
- **Known Deviations on HQ-06:** `0` (all 19 units implemented as specified).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| HQ06-U001 | Section Count: `2 Sections`: (1) Filter & Opening/Closing Summary Cards, (2) Running Ledger Table | PASS | `AdminStatementsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ06-U001 NEG`, `NEG2`, `NEG3`) | Zero OTP; `?empty=1` & `?error=1` clean |
| HQ06-U002 | Item: `Customer Selector, Currency: AED` | PASS | `AdminStatementsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ06-U002 NEG`) | Never combined |
| HQ06-U003 | Item: `PKR` | PASS | `AdminStatementsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ06-U003 NEG`) | PKR tab isolated |
| HQ06-U004 | Item: `SAR, Universal Timeframe Filter` | PASS | `AdminStatementsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ06-U004 NEG`) | All 9 timeframe options |
| HQ06-U005 | Item: `Date` | PASS | `AdminStatementsPage.tsx` | Column |
| HQ06-U006 | Item: `Ref` | PASS | `AdminStatementsPage.tsx` | Column |
| HQ06-U007 | Item: `Branch` | PASS | `AdminStatementsPage.tsx` | Column |
| HQ06-U008 | Item: `Narration / 3rd-Party Depositor` | PASS | `AdminStatementsPage.tsx` | Column |
| HQ06-U009 | Item: `Debit` | PASS | `AdminStatementsPage.tsx` | Column |
| HQ06-U010 | Item: `Credit` | PASS | `AdminStatementsPage.tsx` | Column |
| HQ06-U011 | Item: `Running Balance` | PASS | `AdminStatementsPage.tsx` | Column |
| HQ06-U012 | Item: `Export Watermarked PDF` | PASS | `AdminStatementsPage.tsx` | Watermarked PDF |
| HQ06-U013 | Item: `2 Sections: (1) Filter & Opening/Closing Summary Cards` | PASS | `AdminStatementsPage.tsx` | S1 verified |
| HQ06-U014 | Item: `SAR, Universal Timeframe Filter), (2) Running Ledger Table` | PASS | `AdminStatementsPage.tsx` | S2 verified |
| HQ06-U015 | Buttons & Modals/Drawers: `[ Generate Statement ]`, `[ Export Watermarked PDF ]`, `[ Email Statement to Customer ]` | PASS | `AdminStatementsPage.tsx` | All actions present |
| HQ06-U016 | Item: `[ Generate Statement ]` | PASS | `AdminStatementsPage.tsx` | Auto-generated on filter |
| HQ06-U017 | Item: `[ Export Watermarked PDF ]` | PASS | `AdminStatementsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ06-U017 NEG`) | Zero WAC/margin/profit in PDF |
| HQ06-U018 | Item: `[ Email Statement to Customer ]` | PASS | `AdminStatementsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ06-U018 NEG`) | Emails selected customer |
| HQ06-U019 | `1 Modal (PDF Preview & Watermark Confirmation)`, `1 Drawer (Transaction Source & Timeline Drill-Down)` | PASS | `AdminStatementsPage.tsx`; `verify-phase8b.mjs` | Both present |

- **HQ-06 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - `Export CSV` button and sortable headers (`Date`, `Ref`, `Branch`, `Narration`) / `Prev` / `Next` pagination — **KEEP** (operational export & standard table UX; added to `DOC-SYNC.md`).
- **HQ-06 Adversarial Negative Tests (`verify-conformance-customer-hq.mjs`):** `8` (`HQ06-U001 NEG`, `HQ06-U001 NEG2`, `HQ06-U001 NEG3`, `HQ06-U002 NEG`, `HQ06-U003 NEG`, `HQ06-U004 NEG`, `HQ06-U017 NEG`, `HQ06-U018 NEG`).
- **HQ-06 Counts:** 19 units (mapped `19/19 = 100%`), 19 rows — PASS 19 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

### HQ-07 — Hawala Instruction Register & Multi-Leg Wizard (`/admin/transfers`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `7 / 7` (`100%` of `HQ07-U001..HQ07-U007` from `scripts/audit/spec-units.mjs --file portal-main-admin.md --screen HQ-07`)
- **Known Deviations on HQ-07:** `0` (all 7 units implemented as specified).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| HQ07-U001 | Section Count: `3 Sections`: (1) Status & Schedule Filters, (2) Instructions Table, (3) 3-Step Transfer Wizard | PASS | `AdminTransfersPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ07-U001 NEG`, `NEG2`, `NEG3`) | Zero OTP; Cash != Bank; Schedule filter isolates |
| HQ07-U002 | Item: `3 Sections: (1) Status & Schedule Filters` | PASS | `AdminTransfersPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ07-U002 NEG`, `NEG2`) | `?empty=1` & `?error=1` clean |
| HQ07-U003 | Item: `(2) Instructions Table` | PASS | `AdminTransfersPage.tsx` | Cross-branch table |
| HQ07-U004 | Modals/Drawers: `1 Wizard Modal`, `1 Drawer`, `1 Modal` | PASS | `AdminTransfersPage.tsx`, `HawalaWizardModal.tsx` | All 3 present |
| HQ07-U005 | Item: `1 Wizard Modal (3-Step Transfer Wizard)` | PASS | `HawalaWizardModal.tsx`; `verify-conformance-customer-hq.mjs` (`HQ07-U005 NEG`) | Blocks Step 1 invalid amount; zero OTP |
| HQ07-U006 | Item: `1 Drawer (Instruction Timeline & Legs)` | PASS | `AdminTransfersPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ07-U006 NEG`) | Zero OTP in drawer |
| HQ07-U007 | Item: `1 Modal (Split Promised Tranches)` | PASS | `AdminTransfersPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ07-U007 NEG`) | Invalid/zero split blocked |

- **HQ-07 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - Sortable table headers (`Ref`, `Sender`, `Mode`, `Status`) and `Prev` / `Next` pagination — **KEEP** (standard table UX; added to `DOC-SYNC.md`).
- **HQ-07 Adversarial Negative Tests (`verify-conformance-customer-hq.mjs`):** `8` (`HQ07-U001 NEG`, `HQ07-U001 NEG2`, `HQ07-U001 NEG3`, `HQ07-U002 NEG`, `HQ07-U002 NEG2`, `HQ07-U005 NEG`, `HQ07-U006 NEG`, `HQ07-U007 NEG`).
- **HQ-07 Counts:** 7 units (mapped `7/7 = 100%`), 7 rows — PASS 7 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

### HQ-08 — Beneficiary Payout Queue, Commitments & Recall Console (`/admin/transfers/queue`) — REAUDIT DONE

- **Mechanical Spec Coverage:** `16 / 16` (`100%` of `HQ08-U001..HQ08-U016` from `scripts/audit/spec-units.mjs --file portal-main-admin.md --screen HQ-08`)
- **Known Deviations on HQ-08:** `0` (all 16 units implemented as specified).

| Unit id | Requirement (Mechanical Spec Unit) | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| HQ08-U001 | Section Count: `2 Sections`: (1) Queue Tab & Filter Bar, (2) Payout / Commitment Legs Table | PASS | `AdminTransfersQueuePage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ08-U001 NEG`, `NEG2`) | No combined totals; no direct HQ cash payout |
| HQ08-U002 | Item: `Ready Now` | PASS | `AdminTransfersQueuePage.tsx` | Tab 1 |
| HQ08-U003 | Item: `Due Today` | PASS | `AdminTransfersQueuePage.tsx` | Tab 2 |
| HQ08-U004 | Item: `Upcoming Scheduled` | PASS | `AdminTransfersQueuePage.tsx` | Tab 3 |
| HQ08-U005 | Item: `Promised Tranches` | PASS | `AdminTransfersQueuePage.tsx` | Tab 4 |
| HQ08-U006 | Item: `Future Commitments & Sourcing` | PASS | `AdminTransfersQueuePage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ08-U006 NEG`) | Never labeled Locked Rate |
| HQ08-U007 | Item: `Overdue` | PASS | `AdminTransfersQueuePage.tsx` | Tab 6 |
| HQ08-U008 | Item: `Hybrid Splits` | PASS | `AdminTransfersQueuePage.tsx` | Tab 7 |
| HQ08-U009 | Item: `Failed / Recovery` | PASS | `AdminTransfersQueuePage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ08-U009 NEG`) | Zero Bank API auto-dispatch |
| HQ08-U010 | Item: `2 Sections: (1) Queue Tab & Filter Bar` | PASS | `AdminTransfersQueuePage.tsx` | S1 verified |
| HQ08-U011 | Item: `Failed / Recovery)` | PASS | `AdminTransfersQueuePage.tsx` | Tab 8 |
| HQ08-U012 | Item: `(2) Payout / Commitment Legs Table` | PASS | `AdminTransfersQueuePage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ08-U012 NEG`, `NEG2`) | `?empty=1` & `?error=1` clean |
| HQ08-U013 | Modals/Drawers: `2 Modals`, `1 Drawer (Leg Timeline)` | PASS | `AdminTransfersQueuePage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ08-U013 NEG`) | Empty recall/recovery blocked |
| HQ08-U014 | Item: `2 Modals (Exact-Rate Recall / Partial Recovery with HQ PIN — no customer OTP` | PASS | `AdminTransfersQueuePage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ08-U014 NEG`) | Zero OTP |
| HQ08-U015 | Item: `Assign Sourcing / Resolve Unfulfilled Commitment & Partial Advance Allocation)` | PASS | `AdminTransfersQueuePage.tsx` | Modal 2 |
| HQ08-U016 | Item: `1 Drawer (Leg Timeline)` | PASS | `AdminTransfersQueuePage.tsx` | Drawer 1 |

- **HQ-08 Reverse Audit (`UNSPECIFIED` UI Elements):**
  - Sortable table headers (`Ref`, `Sender`) and `Prev` / `Next` pagination — **KEEP** (standard table UX; added to `DOC-SYNC.md`).
- **HQ-08 Adversarial Negative Tests (`verify-conformance-customer-hq.mjs`):** `8` (`HQ08-U001 NEG`, `HQ08-U001 NEG2`, `HQ08-U006 NEG`, `HQ08-U009 NEG`, `HQ08-U012 NEG`, `HQ08-U012 NEG2`, `HQ08-U013 NEG`, `HQ08-U014 NEG`).
- **HQ-08 Counts:** 16 units (mapped `16/16 = 100%`), 16 rows — PASS 16 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0 / EXTRA 0, negative tests 8, defects found 0.

### HQ Sections 1 & 2 (Portion for `HQ-01`..`HQ-08`) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| HQSEC-001 | HQ Roles (`Main Admin`, `HQ Backup Approver`, `HQ Finance`) switchable in prototype header (`hqRoleStore`) | PASS | `AdminLayout.tsx:321-340`, `hqRoleStore.ts`; `verify-phase8a.mjs` | Maps to spec Tier 1 / Finance / Backup roles |
| HQSEC-002 | Full operational visibility across UAE, Pakistan, and KSA (`HQ-01..HQ-08`) | PASS | `AdminDashboardPage.tsx`..`AdminTransfersQueuePage.tsx`; `verify-phase8a..8b.mjs` | Cross-branch stores |
| HQSEC-003 | Exclusive HQ access to `Source 1` WAC, margins (`Estimated`/`Provisional`/`Committed`/`Realized`), `Unrealized` valuations, `Source 2`/`Source 3`, Per-Pair P&L | PASS | `AdminDashboardPage.tsx`, `audit_step5_dynamic.mjs` | Never visible in `/branch` or `/my` |
| HQSEC-004 | Per-Currency-Pair Business P&L (`AED/PKR`, `AED/SAR`, `SAR/PKR`) in margin currency + optional HQ-only `PKR` summary | PASS | `AdminDashboardPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ01-005`) | Primary view never combines pairs |
| HQSEC-005 | Exclusive `Tier 1` approvals: customer creation (`HQ PIN`), resend activation, quotas, `Faraq`, reversals, due-date extensions, write-offs, `HQ Backup Approver Escalation` | PASS | `hqApprovalsStore.ts`, `AdminDashboardPage.tsx`, `AdminCustomerDetailPage.tsx` | 13 approval types |
| HQSEC-006 | Top Bar Analytical Location Filter (`All Locations \| UAE \| Pakistan \| KSA`) slices operational flows without branch-owned P&L | PASS | `AdminLayout.tsx:225-242`; `verify-phase8a.mjs` | Verified |
| HQSEC-007 | Top Bar Global Omni-Search (`Ctrl+K` + header field) searches Customers & refs (`TXN-`, `HW-`, `LR-`, `FC-`, `WR-`, `EX-`, `RC-`, `IN-`) across all branches | PASS | `HqOmniSearch.tsx`, `AdminLayout.tsx`; `verify-conformance-customer-hq.mjs` (`HQSEC-OMNI`) | Implemented & axe-clean |
| HQSEC-008 | Top Bar Live Branch Clocks (`UAE UTC+4`, `Pakistan UTC+5`, `KSA UTC+3`) | PASS | `AdminLayout.tsx:245-260`; `verify-phase8a.mjs` | TZ-independent |
| HQSEC-009 | Top Bar HQ Notification Center bell/drawer | PASS | `AdminLayout.tsx:266`, `NotificationBell.tsx` | Unread alerts |
| HQSEC-010 | Top Bar 9-Option Universal Timeframe Filter | PASS | `AdminLayout.tsx:264`, `TimeframeFilter.tsx` | All 9 options |
| HQSEC-011 | Top Bar 9 HQ `+ Quick Action` shortcuts wired to live modals/routes | PASS | `AdminLayout.tsx:269-319`; `verify-phase9a.mjs` | All 9 wired |
| HQSEC-012 | Module `M1` (`HQ-01`): Executive Dashboard covers `Cases 1–55` operational & P&L flows | PASS | `AdminDashboardPage.tsx`; `verify-phase8a.mjs` | Verified |
| HQSEC-013 | Module `M2` (`HQ-02`, `HQ-03`): Global Customer Directory, flexible KYC vault, Quotas, Loans, Write-Offs | PASS | `AdminCustomersPage.tsx`, `AdminCustomerDetailPage.tsx`; `verify-phase8a.mjs` | Verified |
| HQSEC-014 | Module `M3` (`HQ-04`, `HQ-05`, `HQ-06`): Master register, 5-min lock/reversals, K2K desk, Katha PDFs (`AED, PKR, SAR`) | PASS | `AdminLedgersPage.tsx`, `AdminPeerTransferPage.tsx`, `AdminStatementsPage.tsx`; `verify-phase8b.mjs` | Verified |
| HQSEC-015 | Module `M4` (`HQ-07`, `HQ-08`): Multi-leg/scheduled wizard, payout queue, manual bank wire queue, `FutureCommitment`, recalls | PASS | `AdminTransfersPage.tsx`, `AdminTransfersQueuePage.tsx`; `verify-phase8b.mjs` | Verified |
| HQSEC-016 | Zero customer OTP in any HQ-01..HQ-08 flow (`HQ PIN` / `Staff PIN` only) | PASS | `verify-conformance-customer-hq.mjs` | Zero OTP hits |
| HQSEC-017 | `AED`, `PKR`, and `SAR` never combined, totalled, or netted across HQ-01..HQ-08 | PASS | `audit_step5_dynamic.mjs` | Strictly separate |

**HQ Sec 1 & 2 (HQ-01..08) Counts:** 17 rows — PASS 17 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0

### HQ-09 — Cash, Vaults, Banks & Inter-Location Settlement (`/admin/vaults`) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| HQ09-001 | Page renders 4 tabs (`Vaults, Banks & CIT`, `Damaged & Counterfeit`, `Daily Closing & Faraq`, `Inter-Location Settlement`) | PASS | `AdminVaultsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ09-001`) | All 4 tabs verified |
| HQ09-002 | Each tab renders 3 structured sections | PASS | `AdminVaultsPage.tsx`; `verify-phase8c.mjs` | 3 `<SectionCard>` per tab |
| HQ09-003 | Tab 1 `Vaults, Banks & CIT`: displays physical cash across UAE, Pakistan, KSA (`Drawers`, `Main Safe`, `CIT`) | PASS | `AdminVaultsPage.tsx`, `cashStore.ts`; `verify-conformance-customer-hq.mjs` (`HQ09-003`) | Separate per currency |
| HQ09-004 | Tab 1 displays `LogicalFundingAllocation` (`Source 1`, `Source 2`, `Source 3`) reconciling 1:1 to physical/bank balances | PASS | `AdminVaultsPage.tsx`, `cashStore.ts`; `verify-phase8c.mjs` | Zero artificial vaults |
| HQ09-005 | Tab 1 displays Branch-Owned Bank Accounts (1 currency per account) | PASS | `AdminVaultsPage.tsx`; `verify-phase8c.mjs` | Never combined with cash |
| HQ09-006 | Tab 1 displays `LoanPayable` liquidity (`Source 3`) separately from customer Katha | PASS | `AdminVaultsPage.tsx`, `cashStore.ts`; `verify-phase8c.mjs` | Tagged `Source 3` |
| HQ09-007 | Tab 1 tracks `Disputed CIT` & `Unmatched Bank Suspense` | PASS | `AdminVaultsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ09-007`) | Flagged separately |
| HQ09-008 | Tab 1 Modal: `Approve Vault-to-Bank / CIT` | PASS | `AdminVaultsPage.tsx`; `verify-phase8c.mjs` | Confirms CIT receipt |
| HQ09-009 | Tab 2 `Damaged & Counterfeit`: includes `Note Condition: Normal \| Damaged` filter | PASS | `AdminVaultsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ09-009`) | Filter verified |
| HQ09-010 | Tab 2 tracks damaged-note pools & mixed-bundle purchases across `AED`, `PKR`, `SAR` | PASS | `AdminVaultsPage.tsx`; `verify-phase8c.mjs` | Live from `cashStore` |
| HQ09-011 | Tab 2 tracks counterfeit confiscations with serial & photo | PASS | `AdminVaultsPage.tsx`; `verify-phase8c.mjs` | Any currency `AED/PKR/SAR` |
| HQ09-012 | Tab 2 Modal: `Damaged-Note Retail Pack Adjustment / Disclosure Policy` | DEVIATION | `AdminVaultsPage.tsx`, `src/mock/hq-treasury.ts` | Retail pack policies seeded in `hq-treasury.ts` (`Phase 8c`) |
| HQ09-013 | Tab 3 `Daily Closing & Faraq`: displays branch opening & closing records across all 3 branches | PASS | `AdminVaultsPage.tsx`, `businessDayStore.ts`; `verify-conformance-customer-hq.mjs` (`HQ09-013`) | Business-date keyed |
| HQ09-014 | Tab 3 shows `Faraq` variances (`Pending HQ Investigation`) — never silently adjusted | PASS | `AdminVaultsPage.tsx`; `verify-phase8c.mjs` | Requires HQ classification |
| HQ09-015 | Tab 3 Modal: `Investigate & Classify Faraq` with `HQ PIN` | PASS | `AdminVaultsPage.tsx`; `verify-phase8c.mjs` | Resolves `Faraq` & posts GL |
| HQ09-016 | Tab 3 Confirmation Dialog: `Lock Day & Rollover` (`Case 49/55`) | PASS | `AdminVaultsPage.tsx`, `businessDayStore.ts`; `verify-phase8c.mjs` | Propagates to BR-01/BR-06 |
| HQ09-017 | Tab 3 `Lock Day & Rollover` carries open `CIT` cleanly under opening date | PASS | `businessDayStore.ts`; `verify-phase8c.mjs` | Verified |
| HQ09-018 | Tab 4 `Inter-Location Settlement`: displays `UAE-Pakistan`, `UAE-KSA`, `KSA-Pakistan` corridors | PASS | `AdminVaultsPage.tsx`, `hq-treasury.ts`; `verify-conformance-customer-hq.mjs` (`HQ09-018`) | 3 branch pairs |
| HQ09-019 | Tab 4 settles strictly per branch pair and per currency (`AED, PKR, SAR` never combined) | DEVIATION | `AdminVaultsPage.tsx`, `src/mock/hq-treasury.ts` | Inter-location positions seeded in `hq-treasury.ts` (`Phase 8c`); tranches update live |
| HQ09-020 | Tab 4 Modal: `Record Settlement Tranche` (branch pair, currency, amount, channel, `HQ PIN`) | PASS | `AdminVaultsPage.tsx`, `hqFinanceStore.ts`; `verify-phase8c.mjs` | Updates settlement position |
| HQ09-021 | `Record Settlement Tranche` accessible via HQ header Quick Action (`Record Inter-Location Settlement`) | PASS | `AdminLayout.tsx:303`; `verify-phase9a.mjs` | Opens HQ-09 settlement tab |
| HQ09-022 | `Record Settlement Tranche` posts balanced GL entry (`journalStore`) | PASS | `journalStore.ts`; `verify-phase8d.mjs` | Audited |
| HQ09-023 | Honors HQ Location Filter (`All Locations \| UAE \| Pakistan \| KSA`) | PASS | `AdminVaultsPage.tsx`; `verify-phase8c.mjs` | Verified |
| HQ09-024 | Honors Universal Timeframe Filter | PASS | `AdminVaultsPage.tsx`; `verify-phase8c.mjs` | Verified |
| HQ09-025 | Physical Cash (`Usable Physical Cash`) never combined with Bank (`Usable Bank Balance`) | PASS | `AdminVaultsPage.tsx`; `verify-phase8c.mjs` | Separate columns |
| HQ09-026 | `AED`, `PKR`, and `SAR` never combined or netted across any Tab 1–4 table | PASS | `AdminVaultsPage.tsx`; `audit_step5_dynamic.mjs` | Separate rows/columns |
| HQ09-027 | Zero customer OTP on HQ-09 | PASS | `AdminVaultsPage.tsx`; `verify-conformance-customer-hq.mjs` | HQ PIN only |
| HQ09-028 | Open `Faraq` escalations from BR-06 appear in HQ-09 Tab 3 & HQ-01 Inbox | PASS | `businessDayStore.ts`, `hqApprovalsStore.ts`; `verify-phase8c.mjs` | Cross-portal sync |
| HQ09-029 | Resolving `Faraq` in HQ-09 updates BR-06 Closing History status | PASS | `businessDayStore.ts`; `verify-phase8c.mjs` | Cross-portal sync |
| HQ09-030 | Counterfeit confiscation records from BR-05 appear in HQ-09 Tab 2 | PASS | `cashStore.ts`; `verify-phase8c.mjs` | Live store sync |
| HQ09-031 | `LoanPayable` (`Source 3`) borrowings from BR-05 appear in HQ-09 Tab 1 | PASS | `cashStore.ts`; `verify-phase8c.mjs` | Separate from Katha |
| HQ09-032 | Unmatched Bank Suspense items from wire/bank reconciliation surface in Tab 1 | PASS | `AdminVaultsPage.tsx`; `verify-phase8c.mjs` | Verified |
| HQ09-033 | CSV export supported on HQ-09 | PASS | `AdminVaultsPage.tsx`; `verify-phase8c.mjs` | Verified |
| HQ09-034 | All 4 Form Modals + 1 Confirmation Dialog verified accessible | PASS | `AdminVaultsPage.tsx`; `verify-a11y.mjs` | Zero serious/critical |
| HQ09-035 | Supports loading, empty (`?empty=1`), and error (`?error=1`) states | PASS | `AdminVaultsPage.tsx`; `verify-phase8c.mjs` | Verified |

**HQ-09 Counts:** 35 rows — PASS 33 / PARTIAL 0 / MISSING 0 / DEVIATION 2 / OPEN 0

### HQ-10 — Treasury, Currency Inventory (WAC) & Funding Exposure (`/admin/inventory`) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| HQ10-001 | HQ Exclusive: WAC, acquisition cost, and exposure never accessible under `/branch` or `/my` | PASS | `AdminInventoryPage.tsx`, `audit_step5_dynamic.mjs` | Zero leaks |
| HQ10-002 | Page renders 3 tabs (`Currency Acquisitions (Source 1 WAC)`, `Customer-Funded Liquidity (Source 2)`, `Period-End Valuation`) | PASS | `AdminInventoryPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ10-002`) | All 3 tabs verified |
| HQ10-003 | Each tab renders 3 structured sections | PASS | `AdminInventoryPage.tsx`; `verify-phase8c.mjs` | 3 `<SectionCard>` per tab |
| HQ10-004 | Tab 1 `Currency Acquisitions`: tracks `Source 1` owned stock for `AED`, `PKR`, and `SAR` independently | PASS | `AdminInventoryPage.tsx`, `hq-treasury.ts`; `verify-conformance-customer-hq.mjs` (`HQ10-004`) | Separate per currency |
| HQ10-005 | Tab 1 implements Case 23 Moving WAC formula on `Source 1` acquisitions | PASS | `hqFinanceStore.ts`, `AdminInventoryPage.tsx`; `verify-phase8c.mjs` | Moving WAC recalculated |
| HQ10-006 | Tab 1 excludes `Source 2` customer-held funds from `Source 1` WAC | PASS | `hqFinanceStore.ts`; `verify-phase8c.mjs` | Separate pools |
| HQ10-007 | Tab 1 displays `CurrencyCostLayer` / acquisition history (`Ref`, `Currency`, `Amount`, `Paid`, `Rate`, `Resulting WAC`, `Supplier`) | PASS | `AdminInventoryPage.tsx`, `hq-treasury.ts:59-71`; `verify-phase8c.mjs` | All columns rendered |
| HQ10-008 | Modal 1: `Record Currency Acquisition` (Currency, Amount, Paid Amount, Cost Currency, Supplier, `HQ PIN`) | PASS | `AdminInventoryPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ10-008`) | Also in HQ Quick Actions |
| HQ10-009 | Tab 2 `Source 2`: tracks `CustomerFundUtilization` & `Replenishment Consideration` (`Case 41`) | PASS | `AdminInventoryPage.tsx`, `hq-treasury.ts:73-86`; `verify-conformance-customer-hq.mjs` (`HQ10-009`) | Tracks provisional exposure |
| HQ10-010 | Tab 2 tracks `Provisional -> Realized / Adverse` outcomes per currency pair (`AED/PKR`, `AED/SAR`, `SAR/PKR`) | PASS | `AdminInventoryPage.tsx`; `verify-phase8c.mjs` | Pair-separated |
| HQ10-011 | Tab 2 keeps `Source 2` strictly separate from `Source 3` (`LoanPayable`) | PASS | `AdminInventoryPage.tsx`; `verify-phase8c.mjs` | Never mixed |
| HQ10-012 | Modal 2: `Settle Source 2 Replenishment` updates exposure to `Realized` / `Adverse` & posts GL | PASS | `AdminInventoryPage.tsx`, `hqFinanceStore.ts`; `verify-phase8c.mjs` | Updates store & journal |
| HQ10-013 | Tab 3 `Period-End Valuation`: displays `Unrealized FX Gain/Loss` separately (`Case 25`) | PASS | `AdminInventoryPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ10-013`) | Never merged into Realized P&L |
| HQ10-014 | Modal 3: `Post Period-End Valuation Adjustment` requires `HQ Finance PIN` (or `Main Admin`) | PASS | `AdminInventoryPage.tsx`, `hqRoleStore.ts`; `verify-phase8c.mjs` | Role & PIN gated |
| HQ10-015 | `HQ Backup Approver` cannot post Period-End Valuation (`HQ Finance PIN` gate) | PASS | `AdminInventoryPage.tsx`, `hqRoleStore.ts`; `verify-phase8c.mjs` | Verified role boundary |
| HQ10-016 | Valuation adjustment posts to `journalStore` (`Unrealized FX Gain/Loss`) | PASS | `journalStore.ts`; `verify-phase8d.mjs` | Audited GL entry |
| HQ10-017 | `Record Currency Acquisition` accessible via HQ header Quick Action | PASS | `AdminLayout.tsx:301`; `verify-phase9a.mjs` | Navigates & opens modal |
| HQ10-018 | Honors Universal Timeframe Filter | PASS | `AdminInventoryPage.tsx`; `verify-phase8c.mjs` | Verified |
| HQ10-019 | `AED`, `PKR`, and `SAR` never combined or netted across `Source 1` WAC pools | PASS | `AdminInventoryPage.tsx`; `audit_step5_dynamic.mjs` | Independent pools |
| HQ10-020 | Zero customer OTP on HQ-10 | PASS | `AdminInventoryPage.tsx`; `verify-conformance-customer-hq.mjs` | HQ PIN / HQ Finance PIN only |
| HQ10-021 | CSV export supported on HQ-10 | PASS | `AdminInventoryPage.tsx`; `verify-phase8c.mjs` | Verified |
| HQ10-022 | Displays `OD-11` accounting note on valuation currency basis | PASS | `AdminInventoryPage.tsx`; `verify-phase8c.mjs` | Explicit disclosure |
| HQ10-023 | All 3 Form Modals verified accessible | PASS | `AdminInventoryPage.tsx`; `verify-a11y.mjs` | Zero serious/critical |
| HQ10-024 | Supports loading, empty (`?empty=1`), and error (`?error=1`) states | PASS | `AdminInventoryPage.tsx`; `verify-phase8c.mjs` | Verified |
| HQ10-025 | `OD-11` confirmation on period-end revaluation scope & `Source 3` (`LoanPayable`) WAC exclusion | OPEN | `AdminInventoryPage.tsx`, `hq-treasury.ts` | **Owner Question:** Confirm that `Source 3` (`LoanPayable`) is permanently excluded from `Source 1` Moving WAC and confirm `OD-11` margin-currency defaults (`AED/PKR` in `PKR`, `SAR/PKR` in `PKR`, `AED/SAR` in `SAR`)? |

**HQ-10 Counts:** 25 rows — PASS 24 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 1

### HQ-11 — Business Expenses & Bank Charges (`/admin/expenses`) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| HQ11-001 | Page renders 2 tabs (`Branch Operating Expenses`, `Bank & Transaction Charges`) | PASS | `AdminExpensesPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ11-001`) | Both tabs verified |
| HQ11-002 | Each tab renders 3 named sections (Total Expenses Summary, Filters, Expenses Table) | PASS | `AdminExpensesPage.tsx`; `verify-phase8c.mjs` | All 3 sections present |
| HQ11-003 | S1 Total Expenses Summary displays `AED`, `PKR`, and `SAR` totals strictly separate | PASS | `AdminExpensesPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ11-003`) | Never combined |
| HQ11-004 | S2 Filters include `Category` filter | PASS | `AdminExpensesPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ11-004`) | Verified |
| HQ11-005 | S2 Filters include `Payment Source` (Drawer / Vault / Bank) filter | PASS | `AdminExpensesPage.tsx`; `verify-phase8c.mjs` | Verified |
| HQ11-006 | S2 Filters include `Approval Status` (`Approved \| Pending HQ Approval \| Rejected`) filter | PASS | `AdminExpensesPage.tsx`; `verify-phase8c.mjs` | Verified |
| HQ11-007 | S3 Expenses Table aggregates expenses & bank charges across UAE, Pakistan, and KSA | PASS | `AdminExpensesPage.tsx`, `expensesStore.ts`; `verify-phase8c.mjs` | Reuses branch store |
| HQ11-008 | S3 includes attachment viewer action (`Document Viewer Modal`) | PASS | `AdminExpensesPage.tsx`; `verify-phase8c.mjs` | Previews bill/receipt |
| HQ11-009 | Modal 1: `Record Expense / Bank Charge` selects branch, category, currency, amount, exact funding source, and bill upload | PASS | `AdminExpensesPage.tsx`, `RecordExpenseModal.tsx`; `verify-conformance-customer-hq.mjs` (`HQ11-009`) | Also in HQ Quick Actions |
| HQ11-010 | Recording an expense deducts from the exact selected Drawer/Vault/Bank in `cashStore` | PASS | `RecordExpenseModal.tsx`, `cashStore.ts`; `verify-phase8c.mjs` | Live balance update |
| HQ11-011 | Confirmation Dialog: `Approve Major Expense` requires `HQ PIN` | PASS | `AdminExpensesPage.tsx`, `hqApprovalsStore.ts`; `verify-phase8c.mjs` | Approves pending major expense |
| HQ11-012 | Approving a Major Expense updates status on BR-07 & HQ-01 Inbox | PASS | `expensesStore.ts`; `verify-phase8c.mjs` | Cross-portal sync |
| HQ11-013 | Transaction-linked bank/courier fees (`Cases 22, 26, 33`) display in `Bank & Transaction Charges` tab | PASS | `AdminExpensesPage.tsx`, `wireStore.ts`; `verify-phase8c.mjs` | Linked to wire/transfer refs |
| HQ11-014 | Posts balanced GL entry (`journalStore`) for approved expenses & bank fees | PASS | `journalStore.ts`; `verify-phase8d.mjs` | Audited |
| HQ11-015 | Honors HQ Location Filter (`All Locations \| UAE \| Pakistan \| KSA`) | PASS | `AdminExpensesPage.tsx`; `verify-phase8c.mjs` | Verified |
| HQ11-016 | Honors Universal Timeframe Filter | PASS | `AdminExpensesPage.tsx`; `verify-phase8c.mjs` | Verified |
| HQ11-017 | `AED`, `PKR`, and `SAR` never combined or netted across S1 or S3 | PASS | `AdminExpensesPage.tsx`; `audit_step5_dynamic.mjs` | Verified |
| HQ11-018 | Zero customer OTP on HQ-11 | PASS | `AdminExpensesPage.tsx`; `verify-conformance-customer-hq.mjs` | HQ PIN only |
| HQ11-019 | CSV export supported on HQ-11 | PASS | `AdminExpensesPage.tsx`; `verify-phase8c.mjs` | Verified |
| HQ11-020 | Supports loading, empty (`?empty=1`), and error (`?error=1`) states | PASS | `AdminExpensesPage.tsx`; `verify-phase8c.mjs` | Verified |

**HQ-11 Counts:** 20 rows — PASS 20 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0

### HQ-12 — Partner Offices & Faxes (`/admin/partners`) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| HQ12-001 | Page renders 3 tabs (`Partner Directory`, `Fax Log`, `Statement Reconciliation`) | PASS | `AdminPartnersPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ12-001`) | All 3 tabs verified |
| HQ12-002 | Each tab renders 3 named sections (Partner Summary Cards, Upload/Filter Bar, Directory/Fax/Matching Table) | PASS | `AdminPartnersPage.tsx`; `verify-phase8c.mjs` | 3 `<SectionCard>` per tab |
| HQ12-003 | Tab 1 `Partner Directory` lists external Hawaladar partners across UAE, Pakistan, and KSA | PASS | `AdminPartnersPage.tsx`, `hq-treasury.ts`; `verify-conformance-customer-hq.mjs` (`HQ12-003`) | 3 partners/region seeded |
| HQ12-004 | Tab 1 displays Partner Name, Region/Corridor, Currency, Net Balance, Status | PASS | `AdminPartnersPage.tsx`; `verify-phase8c.mjs` | Separate per currency |
| HQ12-005 | Tab 1 Modal 1: `Add / Edit Partner` (`HQ PIN`) | PASS | `AdminPartnersPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ12-005`) | Adds/updates partner |
| HQ12-006 | Tab 2 `Fax Log` lists outbound & inbound partner faxes across all 3 branches | PASS | `AdminPartnersPage.tsx`, `faxesStore.ts`; `verify-conformance-customer-hq.mjs` (`HQ12-006`) | Reuses `faxesStore` |
| HQ12-007 | Tab 2 provides `[ Capture / Upload ]` inbound fax upload (`Log / Scan Inbound Fax`) | PASS | `AdminPartnersPage.tsx`; `verify-phase8c.mjs` | Webcam/File/QR |
| HQ12-008 | Tab 2 Modal: `Fax / Document Linker` links inbound fax scan to matching Hawala payout leg | PASS | `AdminPartnersPage.tsx`, `faxesStore.ts`; `verify-phase8c.mjs` | Updates BR-08 & BR-01 |
| HQ12-009 | Tab 2 flags amount/currency mismatch when linking fax scan to Hawala leg | PASS | `AdminPartnersPage.tsx`; `verify-phase8c.mjs` | Prevents silent mismatch |
| HQ12-010 | Tab 3 `Statement Reconciliation` provides side-by-side matching table (`HQ Records` vs `Partner Statement`) | PASS | `AdminPartnersPage.tsx`, `hq-treasury.ts:113`; `verify-conformance-customer-hq.mjs` (`HQ12-010`) | Side-by-side comparison |
| HQ12-011 | Tab 3 highlights discrepancies & disputed partner lines (`Cases 9, 10`) | PASS | `AdminPartnersPage.tsx`; `verify-phase8c.mjs` | Discrepancy status pill |
| HQ12-012 | Tab 3 Modal 2: `Resolve Reconciliation Discrepancy` requires mandatory reason + `HQ PIN` | PASS | `AdminPartnersPage.tsx`; `verify-phase8c.mjs` | Audited resolution |
| HQ12-013 | Partner disputes surface in HQ-01 Central Daily Summary & Attention Queue | PASS | `AdminDashboardPage.tsx`; `verify-phase8a.mjs` | Live sync |
| HQ12-014 | `Log / Scan Inbound Fax` accessible via HQ header Quick Action | PASS | `AdminLayout.tsx:311`; `verify-phase9a.mjs` | Opens upload modal |
| HQ12-015 | Honors HQ Location Filter (`All Locations \| UAE \| Pakistan \| KSA`) | PASS | `AdminPartnersPage.tsx`; `verify-phase8c.mjs` | Verified |
| HQ12-016 | Honors Universal Timeframe Filter | PASS | `AdminPartnersPage.tsx`; `verify-phase8c.mjs` | Verified |
| HQ12-017 | `AED`, `PKR`, and `SAR` partner balances never combined or netted across currencies | PASS | `AdminPartnersPage.tsx`; `audit_step5_dynamic.mjs` | Per-currency rows |
| HQ12-018 | Zero customer OTP on HQ-12 | PASS | `AdminPartnersPage.tsx`; `verify-conformance-customer-hq.mjs` | HQ PIN only |
| HQ12-019 | CSV export supported on HQ-12 | PASS | `AdminPartnersPage.tsx`; `verify-phase8c.mjs` | Verified |
| HQ12-020 | Partner Statement lines seeded in `hq-treasury.ts` (`PartnerStatementLine`) | DEVIATION | `AdminPartnersPage.tsx`, `src/mock/hq-treasury.ts` | Partner directory & statement lines seeded (`Phase 8c`); fax log & linking live |
| HQ12-021 | Linking inbound fax in HQ-12 reflects immediately in BR-08 & BR-01 `Unlinked Incoming Chits` | PASS | `faxesStore.ts`; `verify-phase8c.mjs` | Cross-portal sync |
| HQ12-022 | Supports search & region filter in S2 Upload/Filter Bar | PASS | `AdminPartnersPage.tsx`; `verify-phase8c.mjs` | Verified |
| HQ12-023 | Partner onboarding & disputes gated to HQ (`Tier 1` authority) | PASS | `AdminPartnersPage.tsx`; `verify-phase8c.mjs` | Not available in `/branch` |
| HQ12-024 | All 3 Modals (`Add/Edit Partner`, `Resolve Discrepancy`, `Fax Linker`) accessible | PASS | `AdminPartnersPage.tsx`; `verify-a11y.mjs` | Zero serious/critical |
| HQ12-025 | Supports loading, empty (`?empty=1`), and error (`?error=1`) states | PASS | `AdminPartnersPage.tsx`; `verify-phase8c.mjs` | Verified |

**HQ-12 Counts:** 25 rows — PASS 24 / PARTIAL 0 / MISSING 0 / DEVIATION 1 / OPEN 0

### HQ-13 — Exchange Rates & Guardrails (`/admin/rates`) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| HQ13-001 | Page renders 3 named sections (Daily Indicative Reference Rates, Spot Rate Variance Guardrails Config, Spot Rate Execution Audit Log) | PASS | `AdminRatesPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ13-001`) | All 3 sections verified |
| HQ13-002 | S1 displays `AED->PKR` & `PKR->AED` directed pairs independently | PASS | `AdminRatesPage.tsx`, `ratesStore.ts`; `verify-conformance-customer-hq.mjs` (`HQ13-002`) | Not derived reciprocals |
| HQ13-003 | S1 displays `AED->SAR` & `SAR->AED` directed pairs independently | PASS | `AdminRatesPage.tsx`, `ratesStore.ts`; `verify-conformance-customer-hq.mjs` (`HQ13-002`) | Not derived reciprocals |
| HQ13-004 | S1 displays `SAR->PKR` & `PKR->SAR` directed pairs independently | PASS | `AdminRatesPage.tsx`, `ratesStore.ts`; `verify-conformance-customer-hq.mjs` (`HQ13-002`) | Not derived reciprocals |
| HQ13-005 | S1 explicitly marks indicative rates as `"Never forced on counter"` | PASS | `AdminRatesPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ13-005`) | Branch sets spot rates directly |
| HQ13-006 | S1 `[ Update Indicative Rates ]` opens modal & requires `HQ PIN` | PASS | `AdminRatesPage.tsx`; `verify-phase8d.mjs` | Updates `ratesStore` |
| HQ13-007 | Updating indicative rate in HQ-13 propagates live to BR-09 & counter spot defaults | PASS | `ratesStore.ts`; `verify-phase8d.mjs` | Cross-portal sync |
| HQ13-008 | S2 Spot Rate Variance Guardrails Config displays `±X%` threshold | PASS | `AdminRatesPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ13-008`) | Default `±2.5%` |
| HQ13-009 | S2 `[ Edit Guardrail ±% ]` opens `Configure Spot Guardrail` modal with `HQ PIN` | PASS | `AdminRatesPage.tsx`; `verify-phase8d.mjs` | Tested with `1.0%` |
| HQ13-010 | Guardrail change propagates live to branch spot-rate override checks | PASS | `ratesStore.ts`, `CounterModals.tsx`; `verify-phase8d.mjs` | Requires Manager/HQ PIN outside `±X%` |
| HQ13-011 | S3 Spot Rate Execution Audit Log lists counter spot rates & guardrail overrides | PASS | `AdminRatesPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ13-011`) | Live audit entries |
| HQ13-012 | S3 row click opens `Rate Variance Override Detail` drawer | PASS | `AdminRatesPage.tsx`; `verify-phase8d.mjs` | Shows variance & approver |
| HQ13-013 | Provides `[ Export Rate Audit ]` CSV export action | PASS | `AdminRatesPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ13-013`) | Verified |
| HQ13-014 | Honors HQ Location Filter (`All Locations \| UAE \| Pakistan \| KSA`) on Execution Audit Log | PASS | `AdminRatesPage.tsx`; `verify-phase8d.mjs` | Verified |
| HQ13-015 | Honors Universal Timeframe Filter | PASS | `AdminRatesPage.tsx`; `verify-phase8d.mjs` | Verified |
| HQ13-016 | Zero customer OTP on HQ-13 | PASS | `AdminRatesPage.tsx`; `verify-conformance-customer-hq.mjs` | HQ PIN only |
| HQ13-017 | Zero cross-currency totals on HQ-13 | PASS | `AdminRatesPage.tsx`; `audit_step5_dynamic.mjs` | Per-pair rates |
| HQ13-018 | Updating `AED/PKR` rate also updates HQ-01 / HQ-15 `PKR` summary conversion | PASS | `ratesStore.ts`, `AdminReportsPage.tsx`; `verify-phase8d.mjs` | Live store sync |
| HQ13-019 | Modals & Drawer (`Update Indicative Rates`, `Configure Spot Guardrail`, `Rate Variance Override Detail`) accessible | PASS | `AdminRatesPage.tsx`; `verify-a11y.mjs` | Zero serious/critical |
| HQ13-020 | Supports loading, empty (`?empty=1`), and error (`?error=1`) states | PASS | `AdminRatesPage.tsx`; `verify-phase8d.mjs` | Verified |

**HQ-13 Counts:** 20 rows — PASS 20 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0

### HQ-14 — Central General Accounting (GL) (`/admin/accounting` & `/admin/gl`) — DONE

| Row id | Requirement | Status | Derived or Seeded | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- | :--- |
| HQ14-001 | Page renders 2 named sections (Three-Layer Balance Reconciliation & Double-Entry `GeneralJournal` Table) | PASS | N/A | `AdminGlPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ14-001`) | Both sections verified |
| HQ14-002 | S1 Three-Layer Reconciliation displays `AED`, `PKR`, and `SAR` separately (`hq14-recon-AED/PKR/SAR`) | PASS | Derived (L1/L2) / Seeded (L3) | `AdminGlPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ14-002`) | Never combined |
| HQ14-003 | S1 Layer 1 (`Customer Subledger & Loans`): derives total customer Katha & `LoanReceivable` from `customersStore` & `loansStore` | PASS | Derived | `AdminGlPage.tsx`, `customersStore.ts`, `loansStore.ts`; `verify-conformance-customer-hq.mjs` (`HQ14-DERIVED`) | Live store mutation verified |
| HQ14-004 | S1 Layer 2 (`Operational Cash/Bank`): derives physical cash, bank, CIT, damaged, and `LoanPayable` from `cashStore` | PASS | Derived | `AdminGlPage.tsx`, `cashStore.ts`; `verify-conformance-customer-hq.mjs` (`HQ14-DERIVED`) | Live store mutation verified |
| HQ14-005 | S1 Layer 3 (`Central Inventory/Partners/P&L`): displays central inventory & partner baseline | PASS | Seeded | `AdminGlPage.tsx`, `hq-treasury.ts`; `verify-phase8d.mjs` | Marked seeded where no GL formula exists |
| HQ14-006 | S2 Double-Entry `GeneralJournal` Table enforces balanced debits = credits per entry | PASS | Derived | `journalStore.ts`, `AdminGlPage.tsx`; `verify-phase8d.mjs` | Balanced double-entry |
| HQ14-007 | S2 `GeneralJournal` derives entries live from branch/HQ deposits, withdrawals, loans, expenses, acquisitions, and settlements | PASS | Derived | `journalStore.ts`; `verify-conformance-customer-hq.mjs` (`HQ14-DERIVED`) | Live entry count increases on mutation |
| HQ14-008 | S2 `GeneralJournal` generates negated contra-entries when a transaction is reversed (`Phase 9a`) | PASS | Derived | `journalStore.ts`; `verify-phase9a.mjs` | Journal follows reversals |
| HQ14-009 | S2 uses minimal neutral Chart of Accounts without invented GAAP/IFRS mappings | DEVIATION | N/A | `journalStore.ts` | Neutral account names (`Cash/Bank`, `Customer Katha Liability`, etc.) per Phase 8d decision |
| HQ14-010 | S2 visibly lists unmapped events (`FX Conversion`, `Walk-In Swap`, `Quota Draw`, `FutureCommitment`) | PASS | Derived | `AdminGlPage.tsx`; `verify-phase8d.mjs` | Transparent disclosure |
| HQ14-011 | S2 includes Currency filter (`All \| AED \| PKR \| SAR`) & Branch filter | PASS | N/A | `AdminGlPage.tsx`; `verify-phase8d.mjs` | Honors HQ Location Filter |
| HQ14-012 | S2 includes `Source` button per journal row opening Drawer 1 (`Journal Entry Source Drill-Down`) | PASS | N/A | `AdminGlPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ14-012`) | Shows originating txn |
| HQ14-013 | Both `/admin/accounting` and `/admin/gl` routes resolve to `AdminGlPage` | PASS | N/A | `App.tsx:262-263`; `verify-phase8d.mjs` | Route aliases verified |
| HQ14-014 | Honors 9-option Universal Timeframe Filter | PASS | N/A | `AdminGlPage.tsx`; `verify-phase8d.mjs` | Wired to `timeframeStore` |
| HQ14-015 | Supports CSV export of `GeneralJournal` | PASS | N/A | `AdminGlPage.tsx`; `verify-phase8d.mjs` | Verified |
| HQ14-016 | `AED`, `PKR`, and `SAR` never combined or netted in Layer 1–3 or `GeneralJournal` | PASS | N/A | `AdminGlPage.tsx`; `audit_step5_dynamic.mjs` | Strictly separate |
| HQ14-017 | Zero customer OTP on HQ-14 | PASS | N/A | `AdminGlPage.tsx`; `verify-conformance-customer-hq.mjs` | Verified |
| HQ14-018 | `GeneralJournal` includes write-off contra entries from HQ-03 | PASS | Derived | `journalStore.ts`, `loansStore.ts`; `verify-phase8a.mjs` | Live sync |
| HQ14-019 | `GeneralJournal` includes `Faraq` classification entries from HQ-09 | PASS | Derived | `journalStore.ts`, `businessDayStore.ts`; `verify-phase8c.mjs` | Live sync |
| HQ14-020 | Supports loading, empty (`?empty=1`), and error (`?error=1`) states | PASS | N/A | `AdminGlPage.tsx`; `verify-phase8d.mjs` | Verified |

**HQ-14 Counts:** 20 rows — PASS 19 / PARTIAL 0 / MISSING 0 / DEVIATION 1 / OPEN 0

### HQ-15 — Financial Reports & Business P&L (`/admin/reports`) — DONE

| Row id | Requirement | Status | Derived or Seeded | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- | :--- |
| HQ15-001 | HQ Exclusive: Business P&L & Valuation reports never accessible under `/branch` or `/my` | PASS | N/A | `AdminReportsPage.tsx`, `audit_step5_dynamic.mjs` | Zero leaks |
| HQ15-002 | Page renders 2 named sections (Report Selector Tabs & Report Data Table/Drill-Down) | PASS | N/A | `AdminReportsPage.tsx:487-515`; `verify-conformance-customer-hq.mjs` (`HQ15-002`) | Both sections verified |
| HQ15-003 | Tab 1 `Per-Pair Business P&L`: shows `AED/PKR`, `AED/SAR`, `SAR/PKR` in margin currency (never added in primary view) | DEVIATION | Seeded | `AdminReportsPage.tsx`, `hq-finance.ts`; `verify-conformance-customer-hq.mjs` (`HQ15-003`) | Seeded P&L baseline (`Phase 8d`) |
| HQ15-004 | Tab 1 provides optional HQ-only `PKR`-converted summary toggle (`hq15-pkr-switch`) | PASS | Derived (from seeded P&L × live `ratesStore`) | `AdminReportsPage.tsx:507-515`; `verify-phase8d.mjs` | Only on P&L & Valuation |
| HQ15-005 | Tab 2 `Separate Unrealized Valuation` + optional `PKR` summary | PASS | Derived (`hqFinanceStore.valuations`) | `AdminReportsPage.tsx`; `verify-phase8d.mjs` | Separate from realized P&L |
| HQ15-006 | Tab 3 `Operational Cash & Bank Flow` (`AED`, `PKR`, `SAR` separate; no `PKR` summary switch) | PASS | Derived (`ledgerStore`) | `AdminReportsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ15-DERIVED`) | Live deposit mutation verified |
| HQ15-007 | Tab 4 `Customer Liability Aging` (`AED`, `PKR`, `SAR` separate) | PASS | Derived (`customersStore`) | `AdminReportsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ15-007`) | Live store derived |
| HQ15-008 | Tab 5 `Loans Receivable & Payable Aging` | PASS | Derived (`loansStore`, `cashStore`) | `AdminReportsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ15-008`) | Live store derived |
| HQ15-009 | Tab 6 `Quota Utilization & Derived CreditExposure` | PASS | Derived (`customersStore`, `loansStore`) | `AdminReportsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ15-009`) | Live store derived |
| HQ15-010 | Tab 7 `Future Commitments & Sourcing` | PASS | Derived (`commitmentsStore`) | `AdminReportsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ15-010`) | Live store derived |
| HQ15-011 | Tab 8 `Customer-Funded Replenishment Exposure` (`Source 2`) | PASS | Derived (`hqFinanceStore`) | `AdminReportsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ15-011`) | Live store derived |
| HQ15-012 | Tab 9 `Partner Exposure` | PASS | Seeded (`hq-treasury.ts`) | `AdminReportsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ15-012`) | Seeded partner balances |
| HQ15-013 | Tab 10 `Inter-Location Settlement` | PASS | Seeded (`hq-treasury.ts`) + Derived (`hqFinanceStore` tranches) | `AdminReportsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ15-013`) | Tranches update live |
| HQ15-014 | Tab 11 `Faraq Variances` | PASS | Derived (`businessDayStore`) | `AdminReportsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ15-014`) | Live store derived |
| HQ15-015 | Tab 12 `KYC/Document Audit` | PASS | Derived (`customersStore`) | `AdminReportsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ15-015`) | Live store derived |
| HQ15-016 | Tab 13 `Staff, Notification Failure & Reprint Audit` | PASS | Derived (`ledgerStore.printAuditLog`, `securityLogStore`, `flagsStore`) | `AdminReportsPage.tsx:358-383`; `verify-conformance-customer-hq.mjs` (`HQ15-016`) | Live audit log |
| HQ15-017 | Operational tabs (Tabs 3–13) never show cross-currency `PKR` summary toggle | PASS | N/A | `AdminReportsPage.tsx:507`; `verify-phase8d.mjs` | Strictly per-currency |
| HQ15-018 | Honors HQ Analytical Location Filter (`All Locations \| UAE \| Pakistan \| KSA`) without creating branch P&L | PASS | N/A | `AdminReportsPage.tsx`; `verify-phase8d.mjs` | Analytical slice only |
| HQ15-019 | Provides `[ Export CSV ]` (`hq15-export-csv`) for active report | PASS | N/A | `AdminReportsPage.tsx:458-462`; `verify-conformance-customer-hq.mjs` (`HQ15-019`) | CSV export verified |
| HQ15-020 | Provides `[ Print A4 ]` (`hq15-print-a4`) & `PrintDialog` preview (`1 page A4`) | PASS | N/A | `AdminReportsPage.tsx:469-473,583`; `verify-phase9d.mjs` | A4 print verified |
| HQ15-021 | `Report Row Transaction Drill-Down` / provenance shown per report | PASS | N/A | `AdminReportsPage.tsx:505`; `verify-phase8d.mjs` | Provenance disclosed |
| HQ15-022 | Honors 9-option Universal Timeframe Filter | PASS | N/A | `AdminReportsPage.tsx`; `verify-phase8d.mjs` | Verified |
| HQ15-023 | Zero customer OTP on HQ-15 | PASS | N/A | `AdminReportsPage.tsx`; `verify-conformance-customer-hq.mjs` | Verified |
| HQ15-024 | All 13 report tabs keyboard & screen-reader accessible (`role="tablist"`/`role="tab"`) | PASS | N/A | `AdminReportsPage.tsx:488-505`; `verify-a11y.mjs` | Zero serious/critical |
| HQ15-025 | Supports loading, empty (`?empty=1`), and error (`?error=1`) states | PASS | N/A | `AdminReportsPage.tsx`; `verify-phase8d.mjs` | Verified |

**HQ-15 Counts:** 25 rows — PASS 24 / PARTIAL 0 / MISSING 0 / DEVIATION 1 / OPEN 0

### HQ-16 — System Administration (`/admin/settings` & `/admin/system`) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| HQ16-001 | Page renders 5 tabs (`Day-1 Setup`, `Staff, Invites & PIN Locks`, `Branches & Bank Accounts`, `6-Tier Permissions`, `Reprint & Security Audit Logs`) | PASS | `AdminSettingsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ16-001`) | All 5 tabs verified |
| HQ16-002 | Each tab renders 2 structured sections | PASS | `AdminSettingsPage.tsx`; `verify-phase8d.mjs` | 2 `<SectionCard>` per tab |
| HQ16-003 | Both `/admin/settings` and `/admin/system` resolve to `AdminSettingsPage` | PASS | `App.tsx:265-266`; `verify-phase8d.mjs` | Route aliases verified |
| HQ16-004 | Tab 1 `Day-1 Opening Setup`: configures initial `AED`, `PKR`, `SAR` balances per branch & location | PASS | `AdminSettingsPage.tsx:207-229`; `verify-conformance-customer-hq.mjs` (`HQ16-004`) | Accessible `aria-label`s |
| HQ16-005 | Tab 1 `[ Save Day-1 Setup ]` requires `HQ PIN` & locks Day-1 baseline once completed | PASS | `AdminSettingsPage.tsx`; `verify-phase8d.mjs` | Disables inputs once saved |
| HQ16-006 | Tab 1 supports `Day-1 Setup Form` modal/confirmation | PASS | `AdminSettingsPage.tsx`; `verify-phase8d.mjs` | Audited in security log |
| HQ16-007 | Tab 2 `Staff, Invites & PIN Locks`: lists staff across UAE, Pakistan, KSA, and HQ | PASS | `AdminSettingsPage.tsx`, `securityLogStore.ts`; `verify-conformance-customer-hq.mjs` (`HQ16-007`) | Shows PIN & lock status |
| HQ16-008 | Tab 2 `[ Send Staff Email Invite ]` opens modal & queues invite email in `/dev/mailbox` (`G5`) | PASS | `AdminSettingsPage.tsx`, `mailboxStore.ts`; `verify-phase8d.mjs` | Invite links to `/staff/set-pin` |
| HQ16-009 | `/staff/set-pin` records 4–6 digit employee PIN and unlocks staff record | PASS | `StaffSetPinPage.tsx`, `securityLogStore.ts`; `verify-phase8d.mjs` | Unlocks PIN status |
| HQ16-010 | `PinPrompt` accepts universal prototype PIN `1234` across portals while `/staff/set-pin` tracks per-staff PINs | DEVIATION | `PinPrompt.tsx`, `StaffSetPinPage.tsx` | Universal `1234` retained for prototype testing (`Phase 8d`) |
| HQ16-011 | Tab 2 `[ Edit PIN Lock Matrix ]` opens `Staff PIN Lock Configuration Matrix` modal | PASS | `AdminSettingsPage.tsx`; `verify-phase8d.mjs` | Configures PIN lock rules |
| HQ16-012 | Tab 2 supports unlocking locked staff PINs & `HQ Backup Approver Escalation` (`Case 40`) | PASS | `AdminSettingsPage.tsx`, `securityLogStore.ts`; `verify-phase8d.mjs` | Logged in security audit |
| HQ16-013 | Tab 3 `Branches & Bank Accounts`: lists UAE (`UTC+4`), Pakistan (`UTC+5`), KSA (`UTC+3`) & branch-owned bank accounts | PASS | `AdminSettingsPage.tsx`, `cashStore.ts`; `verify-conformance-customer-hq.mjs` (`HQ16-013`) | 1 currency per account |
| HQ16-014 | Tab 3 `[ Add Branch Bank Account ]` opens modal to add branch-owned bank account (`AED/PKR/SAR`) | PASS | `AdminSettingsPage.tsx:550-585`; `verify-phase8d.mjs` | Updates `cashStore` |
| HQ16-015 | Added branch bank account appears immediately in BR-05 & HQ-09 | PASS | `cashStore.ts`; `verify-phase8d.mjs` | Live store sync |
| HQ16-016 | Tab 3 enforces no shared/common bank accounts across branches or currencies | PASS | `AdminSettingsPage.tsx`, `cashStore.ts`; `verify-phase8d.mjs` | Branch & currency bound |
| HQ16-017 | Tab 4 `6-Tier Permissions`: displays Tiers 1–6 authority matrix (`Main Admin`..`Customer Self-Service`) | PASS | `AdminSettingsPage.tsx`; `verify-conformance-customer-hq.mjs` (`HQ16-017`) | Matches spec matrix |
| HQ16-018 | Tab 4 displays `[ Approve Branch-Controlled Email / Contact Update ]` (`G6 Option A`) & pending updates | PASS | `AdminSettingsPage.tsx`; `verify-phase8d.mjs` | Audited in security log |
| HQ16-019 | Tab 5 `Reprint & Security Audit Logs`: displays `PrintAuditLog` (`ORIGINAL` / `COPY / REPRINT` / `Retry`) | PASS | `AdminSettingsPage.tsx`, `ledgerStore.ts`; `verify-conformance-customer-hq.mjs` (`HQ16-019`) | Live from `ledgerStore` |
| HQ16-020 | Tab 5 displays Security Audit Log (PIN changes, Day-1 setup, bank adds, contact updates) | PASS | `AdminSettingsPage.tsx`, `securityLogStore.ts`; `verify-phase8d.mjs` | Live from `securityLogStore` |
| HQ16-021 | Tab 5 Drawer 1: `Audit Log & Reprint Detail` inspects full event metadata & reason | PASS | `AdminSettingsPage.tsx`; `verify-phase8d.mjs` | Opens from row |
| HQ16-022 | Tab 5 supports CSV export of audit logs | PASS | `AdminSettingsPage.tsx`; `verify-phase8d.mjs` | Verified |
| HQ16-023 | Modal 1: `Day-1 Setup Form` | PASS | `AdminSettingsPage.tsx`; `verify-phase8d.mjs` | Verified |
| HQ16-024 | Modal 2: `Send Staff Email Invite` | PASS | `AdminSettingsPage.tsx`; `verify-phase8d.mjs` | Verified |
| HQ16-025 | Modal 3: `Staff PIN Lock Configuration Matrix` | PASS | `AdminSettingsPage.tsx`; `verify-phase8d.mjs` | Verified |
| HQ16-026 | Modal 4: `Add / Edit Branch-Owned Bank Account` | PASS | `AdminSettingsPage.tsx`; `verify-phase8d.mjs` | Verified |
| HQ16-027 | Generic branch bank account names (`Branch Bank Account 1/2`) used in seed | DEVIATION | `src/mock/branch-dashboard.ts`, `AdminSettingsPage.tsx` | Generic seed names instead of `Emirates NBD AED`/`Meezan Bank PKR` (`Phase 1/5a`) |
| HQ16-028 | `HQ Backup Approver` role restricted from modifying Day-1 setup or system admin policies without `Main Admin` | PASS | `AdminSettingsPage.tsx`, `hqRoleStore.ts`; `verify-phase8d.mjs` | Role boundary enforced |
| HQ16-029 | Honors HQ Location Filter (`All Locations \| UAE \| Pakistan \| KSA`) | PASS | `AdminSettingsPage.tsx`; `verify-phase8d.mjs` | Verified |
| HQ16-030 | Honors Universal Timeframe Filter | PASS | `AdminSettingsPage.tsx`; `verify-phase8d.mjs` | Verified |
| HQ16-031 | `AED`, `PKR`, and `SAR` never combined or netted in Day-1 Setup or Bank Accounts | PASS | `AdminSettingsPage.tsx`; `audit_step5_dynamic.mjs` | Separate rows per currency |
| HQ16-032 | Zero customer OTP on HQ-16 (`Staff PIN` / `HQ PIN` only) | PASS | `AdminSettingsPage.tsx`; `verify-conformance-customer-hq.mjs` | Verified |
| HQ16-033 | All 5 tabs & modals accessible (0 serious/critical Axe violations) | PASS | `AdminSettingsPage.tsx`; `verify-a11y.mjs` | Input `aria-label`s verified |
| HQ16-034 | All 5 tabs render non-placeholder live/seeded content | PASS | `AdminSettingsPage.tsx`; `audit_step5_dynamic.mjs` | Verified |
| HQ16-035 | Supports loading, empty (`?empty=1`), and error (`?error=1`) states | PASS | `AdminSettingsPage.tsx`; `verify-phase8d.mjs` | Verified |

**HQ-16 Counts:** 35 rows — PASS 33 / PARTIAL 0 / MISSING 0 / DEVIATION 2 / OPEN 0

### Remaining HQ Sections 1 & 2 (`HQ-09`..`HQ-16` Portion) — DONE

| Row id | Requirement | Status | Evidence | Note |
| :--- | :--- | :--- | :--- | :--- |
| HQSEC2-001 | Module `M5` (`HQ-09`): Vault/drawer counts, bank accounts, `LogicalFundingAllocation (1/2/3)`, CIT, `Unmatched Bank Suspense`, `LoanPayable`, `Faraq`, 3-pair settlements | PASS | `AdminVaultsPage.tsx`; `verify-phase8c.mjs` | Covers `Cases 13–17, 24, 30–32, 34, 43, 53` |
| HQSEC2-002 | Module `M6` (`HQ-10`, HQ Exclusive): `Source 1` acquisitions & Moving WAC, `Source 2` `CustomerFundUtilization` & `Replenishment Consideration`, period-end valuation | PASS | `AdminInventoryPage.tsx`; `verify-phase8c.mjs` | Covers `Cases 23, 25, 41, 50` |
| HQSEC2-003 | Module `M7` (`HQ-11`): Consolidated operating expenses & transaction-linked bank/courier fees | PASS | `AdminExpensesPage.tsx`; `verify-phase8c.mjs` | Covers `Cases 22, 26, 33` |
| HQSEC2-004 | Module `M8` (`HQ-12`): External Hawaladar directory, fax logs, statement reconciliation & disputes | PASS | `AdminPartnersPage.tsx`; `verify-phase8c.mjs` | Covers `Cases 9, 10` |
| HQSEC2-005 | Module `M9` (`HQ-13`): Indicative reference rates (6 directed pairs), spot rate variance guardrails, rate audit log | PASS | `AdminRatesPage.tsx`; `verify-phase8d.mjs` | Covers `Cases 3, 4, 12, 29, 50` |
| HQSEC2-006 | Module `M10` (`HQ-14`): Three-layer reconciliation & `GeneralJournal` double-entry register | PASS | `AdminGlPage.tsx`, `journalStore.ts`; `verify-phase8d.mjs` | Covers `Cases 1–55` |
| HQSEC2-007 | Module `M11` (`HQ-15`, HQ Exclusive): Per-pair P&L + optional HQ-only `PKR` summary, separate `AED/PKR/SAR` operational reports, valuation, aging | PASS | `AdminReportsPage.tsx`; `verify-phase8d.mjs` | Covers `Cases 1–55` |
| HQSEC2-008 | Module `M12` (`HQ-16`): Day-1 setup, staff invites/PIN locks, HQ backup approver escalation, 6-tier RBAC, audit | PASS | `AdminSettingsPage.tsx`, `StaffSetPinPage.tsx`; `verify-phase8d.mjs` | Covers `Case 40` & `All` |
| HQSEC2-009 | Exclusive `Tier 1` approvals for Day-1 setup, `Source 1` acquisitions, valuations, `Faraq`, partner disputes, major expenses | PASS | `hqRoleStore.ts`, `AdminInventoryPage.tsx`, `AdminSettingsPage.tsx` | Role-gated (`HQ Finance PIN`) |
| HQSEC2-010 | Sidebar navigation (`hqNavigation.ts`) links all 16 HQ screens with zero placeholders | PASS | `hqNavigation.ts`, `audit_step5_dynamic.mjs` | 16/16 links verified |
| HQSEC2-011 | `HQ-10` and `HQ-15` marked HQ Exclusive and never leaked to `/branch` or `/my` | PASS | `audit_step5_dynamic.mjs` | 0 leaks |
| HQSEC2-012 | `AED`, `PKR`, and `SAR` never combined across `HQ-09..HQ-16` (optional `PKR` summary only on HQ P&L & Valuation) | PASS | `AdminReportsPage.tsx`, `audit_step5_dynamic.mjs` | Verified |

**HQ Sec 1 & 2 (`HQ-09`..`16`) Counts:** 12 rows — PASS 12 / PARTIAL 0 / MISSING 0 / DEVIATION 0 / OPEN 0

---

## Final Conformance Summary (`CP-01`..`CP-05` & `HQ-01`..`HQ-16`)

| Screen | Total Rows | PASS | PARTIAL | MISSING | DEVIATION | OPEN |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| CP-01 | 20 | 20 | 0 | 0 | 0 | 0 |
| CP-02 | 20 | 20 | 0 | 0 | 0 | 0 |
| CP-03 | 20 | 20 | 0 | 0 | 0 | 0 |
| CP-04 | 12 | 12 | 0 | 0 | 0 | 0 |
| CP-05 | 20 | 20 | 0 | 0 | 0 | 0 |
| CP Sec 1 | 12 | 10 | 0 | 0 | 2 | 0 |
| HQ-01 | 30 | 29 | 0 | 0 | 1 | 0 |
| HQ-02 | 20 | 20 | 0 | 0 | 0 | 0 |
| HQ-03 | 35 | 35 | 0 | 0 | 0 | 0 |
| HQ-04 | 25 | 25 | 0 | 0 | 0 | 0 |
| HQ-05 | 15 | 15 | 0 | 0 | 0 | 0 |
| HQ-06 | 15 | 15 | 0 | 0 | 0 | 0 |
| HQ-07 | 25 | 25 | 0 | 0 | 0 | 0 |
| HQ-08 | 30 | 30 | 0 | 0 | 0 | 0 |
| HQ-09 | 35 | 33 | 0 | 0 | 2 | 0 |
| HQ-10 | 25 | 24 | 0 | 0 | 0 | 1 |
| HQ-11 | 20 | 20 | 0 | 0 | 0 | 0 |
| HQ-12 | 25 | 24 | 0 | 0 | 1 | 0 |
| HQ-13 | 20 | 20 | 0 | 0 | 0 | 0 |
| HQ-14 | 20 | 19 | 0 | 0 | 1 | 0 |
| HQ-15 | 25 | 24 | 0 | 0 | 1 | 0 |
| HQ-16 | 35 | 33 | 0 | 0 | 2 | 0 |
| HQ Sec 1 & 2 (HQ-01..08) | 17 | 17 | 0 | 0 | 0 | 0 |
| HQ Sec 1 & 2 (HQ-09..16) | 12 | 12 | 0 | 0 | 0 | 0 |
| **Total** | **533** | **522** | **0** | **0** | **10** | **1** |

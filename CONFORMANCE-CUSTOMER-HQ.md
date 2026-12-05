# Customer (`CP-01`..`CP-05`) & HQ (`HQ-01`..`HQ-16`) Conformance Matrix

Audited against `portal-customer.md` (`v2.5`) and `portal-main-admin.md` (`v2.5`).

## Part 1: MySarafi Customer Portal (`CP-01` to `CP-05`)

| Screen | Requirement | Status | Note |
| :--- | :--- | :--- | :--- |
| **CP Sec 1** | Strict isolation: customers cannot alter balances, change rates, execute transfers, or see `Source 1/2/3`, WAC, margin, profit, branch totals, or other customers' records | PASS | Enforced across all `/my` pages and verified by privacy scan. |
| **CP Sec 1** | Activation lifecycle (`Pending Activation` -> `Active` via single-use non-expiring link), `email + password` login, self-service `Forgot password`, no OTP anywhere | DEVIATION | Activation by link (`/my/activate`) and `email + password` login with Dev Mailbox (`/dev/mailbox`), no OTP. |
| **CP Sec 1** | Language toggle `[ English \| اردو \| العربية ]` & 10-minute inactivity auto-logout | DEVIATION | English only (no Urdu/Arabic toggle); 10-min inactivity timer not enforced in prototype. |
| **CP Sec 1** | 9-Option Universal Timeframe Filter & non-blocking Customer Notification Center | PASS | Implemented in `CustomerLayout.tsx` & `customerNotificationsStore.ts`. |
| **CP-01** | 4 Sections: Welcome & Notification Center (`Mark Read`, `Report / Flag Issue`), 3 Pocket Cards (`AED/PKR/SAR` separate), Active Loans / Credit Quota / Business Borrowing, Active Remittances & Future Commitments | PASS | All 4 sections implemented in `CustomerDashboardPage.tsx`; `Provisional Quote` labeled non-binding. |
| **CP-02** | 3 Sections: Currency Tabs & TimeframeFilter, Opening/Closing Summary Cards, Running Katha & Loan Repayment History Table | PASS | Implemented in `CustomerStatementsPage.tsx` with `Download Official PDF Statement`, `Download Digital Voucher`, `Report / Flag Issue`. |
| **CP-03** | 2 Sections: `HW-`/`FC-` Reference Search Bar, Visual Progress Bar & Timeline (`Hawala`, `Scheduled`, `Tranches`, `Hybrid`, `Recalls`, `Returned by Bank`, `Future Commitments`) + `Report / Flag Issue` | PASS | Implemented in `CustomerTrackingPage.tsx`; `Returned by Bank` hides internal wire ID/bank name. |
| **CP-04** | 2 Sections: Saved Recipients Grid (`Cash Pickup` / `Bank IBAN`) & Add Beneficiary (`ID doc` type/number, `Other` free-text) + Edit/Remove confirmation | PASS | Implemented in `CustomerBeneficiariesPage.tsx`; counter verification required before payout. |
| **CP-05** | 3 Sections: Verified Personal Info (masked ID, email, contact/WhatsApp), KYC Vault (`Upload Document`), Security/Sessions (`Change Password`, `Log Out All Devices`, `Request Email/Contact Update`) | PASS | Implemented in `CustomerProfilePage.tsx`. |

## Part 2: Main Admin / HQ Portal (`HQ-01` to `HQ-16`)

| Screen | Requirement | Status | Note |
| :--- | :--- | :--- | :--- |
| **HQ Sec 1** | Roles (`Main Admin`, `HQ Backup Approver`, `HQ Finance`), Location Filter (`All \| UAE \| Pakistan \| KSA`), Branch Clocks, Notification Center, 9-option TimeframeFilter, 9 HQ `+ Quick Action` shortcuts | PASS | Implemented in `AdminLayout.tsx`; all 9 Quick Actions wired to live modals. |
| **HQ Sec 1** | Global Omni-Search (`Ctrl+K` for Customer, `TRX-`, `HW-`, `FC-`, `LN-`) in persistent header | PARTIAL | Per-screen search bars exist on HQ-02/04/07/08, but global `Ctrl+K` omni-search bar is not in `AdminLayout.tsx` header. |
| **HQ-01** | 5 Sections: Per-Pair P&L (`AED/PKR`, `AED/SAR`, `SAR/PKR` + optional `PKR` summary), 4 Volume/Risk Cards, Branch Cash/Bank Matrix + Drawer, Central Daily Summary & Approvals Inbox, Master Activity Stream | DEVIATION | P&L cards use seeded figures (`src/mock/hq-finance.ts`) with live `ratesStore` PKR conversion; cash/bank matrix & approvals inbox are live. |
| **HQ-02** | 3 Sections: Search & Filter Toolbar (`Branch`, `Status`, `KYC Status`), Customer Master Table, Pagination & Export + `Add/Edit Customer` (`HQ PIN`) & `Freeze/Unfreeze` | PASS | Implemented in `AdminCustomersPage.tsx`. |
| **HQ-03** | 6 Sections: Identity & Credit Quota Config, `AED/PKR/SAR` Pocket Cards + `CreditExposure`, Active Loans/Payables, Saved Beneficiaries, Transaction History, KYC Vault + Write-Off & Extension modals | PASS | Implemented in `AdminCustomerDetailPage.tsx`. |
| **HQ-04** | 3 Sections: Advanced Filters (`Type`, `Currency`, `Staff`, `Print Status`, `Note Condition`), Master Transaction Table (5-min lock), Filtered Summary + `Timeline & Journal` drawer, `Contra-Entry Reversal`, `Reprint` | PASS | Implemented in `AdminLedgersPage.tsx`. |
| **HQ-05** | 2 Sections: Peer Transfer Form (1:1 same currency, `HQ PIN`, no OTP) & Recent Peer Transfers Table + Confirmation & Digital Voucher Preview | PASS | Implemented in `AdminPeerTransferPage.tsx`. |
| **HQ-06** | 2 Sections: Filter & Opening/Closing Summary Cards, Running Ledger Table + `Export CSV`, `Print A4`, `Email Statement` | PASS | Implemented in `AdminStatementsPage.tsx` (`Email Statement` added in Phase 9c). |
| **HQ-07** | 3 Sections: Filters, All-Branch Instructions Table, `3-Step Transfer Wizard` (with Originating Branch selector) + `Timeline & Legs` drawer & `Split Promised Tranche` | PASS | Implemented in `AdminTransfersPage.tsx`. |
| **HQ-08** | 2 Sections: 8 Queue Tabs (`Ready Now`..`Failed / Recovery`) & Legs Table + `Recall/Recovery` & `Manage Commitment` modals (no payout at HQ) | PASS | Implemented in `AdminTransfersQueuePage.tsx`. |
| **HQ-09** | 4 Tabs (`Vaults, Banks & CIT`, `Damaged & Counterfeit`, `Daily Closing & Faraq`, `Inter-Location Settlement`), 3 Sections each + 4 Modals + `Lock Day & Rollover` | DEVIATION | Cash/bank/Source 1-2-3 & Faraq/days live; Inter-Location Settlement & Damaged-Note policies seeded in `src/mock/hq-treasury.ts`. |
| **HQ-10** | 3 Tabs (`Source 1 WAC`, `Source 2 Replenishment`, `Period-End Valuation` with `HQ Finance PIN`), 3 Sections each (HQ exclusive) | PASS | Implemented in `AdminInventoryPage.tsx` with Case 23 Moving WAC & OD-11 note. |
| **HQ-11** | 2 Tabs (`Branch Operating Expenses`, `Bank & Transaction Charges`), 3 Sections + `Record Expense / Bank Charge`, `Approve Major Expense`, `Document Viewer` | PASS | Implemented in `AdminExpensesPage.tsx`. |
| **HQ-12** | 3 Tabs (`Partner Directory` 3/region, `Fax Log`, `Statement Reconciliation`), 3 Sections each + `Add/Edit Partner`, `Fax Linker`, `Resolve Discrepancy` | PASS | Implemented in `AdminPartnersPage.tsx`. |
| **HQ-13** | 3 Sections: 6 Directed Indicative Rates (`Never forced on counter`), Guardrail Config (`±X%`), Execution Audit Log + CSV Export | PASS | Implemented in `AdminRatesPage.tsx`. |
| **HQ-14** | 2 Sections: Three-Layer Balance Reconciliation (`AED/PKR/SAR` separate) & balanced double-entry `GeneralJournal` (incl. negated reversals) + `Source Drill-Down` drawer | DEVIATION | Minimal neutral Chart of Accounts (`src/stores/journalStore.ts`); unmapped events (`FX Conversion`, `Walk-In Swap`, `Quota Draw`, `FutureCommitment`) listed visibly. |
| **HQ-15** | 2 Sections: 13 Report Tabs (zero cross-currency totals; optional `PKR` summary on P&L & Valuation only), CSV Export, Print A4 | DEVIATION | Per-Pair P&L seeded; operational, loan, quota, commitment, Faraq, KYC, and print-audit reports derived live. |
| **HQ-16** | 5 Tabs (`Day-1 Setup`, `Staff, Invites & PIN Locks`, `Branches & Bank Accounts`, `6-Tier Permissions`, `Reprint & Security Audit Logs`), 2 Sections each | DEVIATION | `/staff/set-pin` records employee PINs and unlocks staff records; `PinPrompt` continues to accept universal prototype PIN `1234`. |
| **HQ Open** | `OD-11` accountant confirmation on period-end revaluation scope & `Source 3` (`LoanPayable`) WAC eligibility | OPEN | Accountant/owner to confirm whether `Source 3` (`LoanPayable`) is excluded from `Source 1` WAC and confirm `OD-11` margin-currency defaults (`AED/PKR` in `PKR`, `SAR/PKR` in `PKR`, `AED/SAR` in `SAR`). |

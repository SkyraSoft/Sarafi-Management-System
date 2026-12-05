# Branch Portal Conformance Matrix (`BR-01` to `BR-10`)

Audited against `portal-branch.md` (`v2.5`).

| Screen | Requirement | Status | Note |
| :--- | :--- | :--- | :--- |
| **Sec 1.1** | Shared codebase for UAE (`UTC+4`, `AED`), Pakistan (`UTC+5`, `PKR`), KSA (`UTC+3`, `SAR`) | PASS | Configured via `BRANCH_REGISTRY` in `src/config/branches.ts` and verified at runtime via `?branch=`. |
| **Sec 1.1** | Currencies `AED, PKR, SAR` never combined, totalled, or netted | PASS | All branch KPIs, statements, cash, and reports render per currency. |
| **Sec 1.1** | Branch-owned bank accounts (1 currency per account; no shared accounts) | DEVIATION | Generic account names (`Branch Bank Account 1/2`) used instead of real bank names (`Emirates NBD AED`, `Meezan Bank PKR`, etc.) per earlier prototype decision. |
| **Sec 1.1** | Restricted data blocked (zero WAC, acquisition costs, margins, or P&L) | PASS | Enforced across all branch UI, exports, and prints; verified by privacy scan. |
| **Sec 1.2** | Persistent header: locked branch badge, local clock, Notification Center, 9-option TimeframeFilter | PASS | Implemented in `BranchLayout.tsx`; `?dev=1` enables prototype branch switcher. |
| **Sec 1.2** | 7 Branch `+ Quick Action` shortcuts (`Add Customer` blocked for Counter Teller) | DEVIATION | All 7 Quick Actions present in `QuickActionMenu.tsx`; they open global counter/customer modals in-place rather than navigating to target routes first. |
| **Sec 1.2** | 6-tier approval boundaries (Teller vs Manager PIN vs HQ escalation) | PASS | Enforced via `roleStore` + `PinPrompt` (`1234`) + `hqApprovalsStore`. |
| **BR-01** | 5 sections: 6 Flow Cards (no profit), 4 Queue Cards, Cash/Bank Positions, Start-of-Day, Live Feed | PASS | All 5 sections implemented in `DashboardPage.tsx`. |
| **BR-01** | S1: 6 clickable operational flow cards (`Local Incoming/Outgoing AED/PKR/SAR`) | PARTIAL | Clickable drawers work; card totals use scaled illustrative mock values (`getBranchFlowCards`) rather than summing live `ledgerStore` movements. |
| **BR-01** | S3: Separate `Usable Physical Cash` and `Usable Bank Balance` | PASS | Wired to `cashStore`; never combined. |
| **BR-01** | S4: Start-of-Day Summary (`Collect Today`, `Pay Today`, `Customer Fulfilment`, `Follow-Ups`, `Urgent Alerts` incl. `Source 2 Replenishment Needed`) | PASS | Generated once per opened business day; off-day items labelled `Due (carried from off day)`. |
| **BR-01** | S5: Live Activity Feed, 5-min edit lock, `Timeline`, `Copy / Reprint` | PASS | Simulated live feed every 20s + `PrintAuditLog`. |
| **BR-02** | 3 sections: Search & Filters (`Active \| Pending Activation \| Frozen \| Defaulted \| Overdue Alert`), Customer Summary, Beneficiaries & KYC Vault | PASS | Implemented in `CustomersPage.tsx`. |
| **BR-02** | Customer creation by Branch Manager (`Manager PIN`) or HQ (`HQ PIN`); Tellers blocked | PASS | Enforced in `CustomersPage.tsx` and `QuickActionMenu.tsx`. |
| **BR-02** | Required fields: Email, Full Name, Contact/WhatsApp (one optional once one provided), ID doc (`Other` requires description) | PASS | Validated in `CustomersModals.tsx`. |
| **BR-02** | Activation lifecycle (`Pending Activation` -> `Active`), single-use non-expiring link, `Resend activation link` (`Manager PIN`), counter independence | PASS | Implemented in `customersStore.ts` and `CustomersPage.tsx`; `Pending Activation` customers transact at counter. |
| **BR-02** | Branch-controlled Email / Contact / WhatsApp update (`G6 Option A`) | PASS | Handled in `CustomersModals.tsx` with `Manager PIN` + HQ recovery escalation. |
| **BR-03** | 3 sections across 3 tabs: Local Transaction Register (`Note Condition` filter & 5-min lock), Active Loans & Dues, Katha Statement PDF & Print Retry Queue | PASS | Implemented in `LedgersPage.tsx` and `ActiveLoansSection.tsx`. |
| **BR-03** | Hard guard: Katha deposits never auto-clear `LoanReceivable` | PASS | Loan repayment requires `Record Loan Repayment` modal linked to loan ref. |
| **BR-03** | M1 Cash Deposit (`Own`/`3rd-Party`, `Native`/`Immediate Conversion` 6 pairs, `Normal`/`Damaged`/`Mixed Bundle`, `Staff PIN`, optional print) | PASS | Implemented in `CounterModals.tsx`. |
| **BR-03** | M2 Cash Withdrawal (`Same-Currency`/`Cross-FX`, `Logical Funding Source (Source 1 \| Source 2 \| Source 3)`, Availability Guard, `Staff PIN`) | PASS | `#wd-source` selector verified for all 3 sources. |
| **BR-03** | M3 Walk-In Swap (mandatory fraud traceability + ID photo + 6 pairs + `Staff PIN`) | PASS | Implemented in `CounterModals.tsx`. |
| **BR-03** | M4 Katha-to-Katha Peer Transfer (1:1 same currency, `Staff PIN`, Digital Voucher, no OTP) | PASS | Implemented in `CounterModals.tsx`. |
| **BR-03** | M5 Create Loan Receivable (AED/PKR/SAR, interest-free, fixed due date, `ORIGINAL` Loan Agreement) | DEVIATION | Prototype uses `Manager PIN` at branch for immediate disbursement instead of `Staff PIN` + HQ PIN. |
| **BR-03** | M6 Record Loan Repayment (partial/early, cross-branch internal clearing, separate FX conversion `OD-07`) | PASS | Implemented in `LoansModals.tsx`. |
| **BR-03** | M7 Reallocate / Reverse Loan Repayment (audited contra-correction) | PASS | Implemented in `LoansModals.tsx` + `loansStore.ts`. |
| **BR-03** | M8 Request Due-Date Extension (preserves `OriginalDueDate`, escalates to HQ) | PASS | Implemented in `LoansModals.tsx`. |
| **BR-03** | M9 VIP Overdraft / Quota Draw | DEVIATION | Delegated default: `Draw within approved quota` completes immediately with `Manager PIN` (`Available -> Used`); `VIP Overdraft` submits as `Pending HQ approval`. |
| **BR-03** | M10 Local Reversal Request / Print Retry Queue (`Case 40` Manager PIN reissue) | PASS | Implemented in `LoansModals.tsx` and `LedgersPage.tsx`. |
| **BR-04** | 3 sections across 5 tabs (`Create Hawala`, `Payout Queue`, `Future Commitments & Sourcing`, `Manual Bank Wire Queue`, `Recalls & Partial Recovery`) | PASS | Implemented in `TransfersPage.tsx` and `TransfersPhase4bTabs.tsx`. |
| **BR-04** | 3-Step Hawala Wizard (`Immediate`/`Scheduled`, source reservation, `Staff PIN`, no OTP) | DEVIATION | Wizard also allows `Cash at Counter` funding in addition to `Sender's Katha pocket`. |
| **BR-04** | 6 Modals (`Split Promised Tranche`, `Hybrid Split Payout`, `Manual Bank Wire Ref/Match/Bounce`, `New Commitment`, `Manage Commitment`, `Recall/Recovery`) | PASS | Implemented in `TransfersModals.tsx` and `TransfersPhase4bModals.tsx`. |
| **BR-05** | 3 sections: Physical Cash + `LogicalFundingAllocation (Source 1 Owned \| Source 2 Customer-Held \| Source 3 Borrowed)`, Branch-Owned Bank Accounts, Recent Movements | PASS | Implemented in `VaultPage.tsx`, reconciling 1:1 with `cashStore`. |
| **BR-05** | 6 Modals (`Drawer-to-Safe Sweep`, `Vault-to-Bank / CIT`, `Damaged Note Purchase`, `Counterfeit Confiscation`, `Record Loan Payable`, `Repay Loan Payable`) | PASS | Implemented in `VaultModals.tsx`. |
| **BR-06** | 3 sections: Day-Start Opening Sign-Off (`Manager PIN`), Evening Denomination Count & Bank Recon (`Faraq` `Pending HQ Investigation`, open `CIT` carried), Closing History & A4 Pack | PASS | Implemented in `ClosingPage.tsx` and `ClosingPackDialog.tsx`; opening date governs business day across local midnight. |
| **BR-07** | 3 sections: Expense Summary (`AED/PKR/SAR` separate), Filters, Expense & Bank Fee Table + `Record Expense / Bank Fee` modal | PASS | Implemented in `ExpensesPage.tsx` and `RecordExpenseModal.tsx`. |
| **BR-08** | 2 sections: Outbound Hawala chits & Inbound partner fax scans (`[ Capture / Upload ]`) + `Link Inbound Fax` modal | PASS | Implemented in `FaxesPage.tsx`. |
| **BR-09** | 2 sections: Read-only 6 directed pairs (`AED->PKR`, `PKR->AED`, `AED->SAR`, `SAR->AED`, `SAR->PKR`, `PKR->SAR`), branch guardrail limits (`±X%`), zero WAC/acquisition cost | PASS | Implemented in `RatesPage.tsx`; wired to live `ratesStore`. |
| **BR-10** | 2 sections: Operational cash/bank flows, vault/bank, teller activity, payout/commitments, loans, expenses, closing/`Faraq` logs; zero business P&L | PASS | Implemented in `ReportsPage.tsx`. |
| **Sec 3** | Shared-laptop Staff PIN locking (`G5`), Mandatory vs Optional prints (`G3` + `COPY / REPRINT`), No Customer OTP (`G2`), `[ Capture / Upload ]` (Webcam/File/QR), English only | DEVIATION | English-only UI; `/staff/set-pin` records custom employee PINs and unlocks staff lock state in `securityLogStore`, while `PinPrompt` continues to accept universal prototype PIN `1234`. |
| **Sec 1.1** | Policy threshold configuration & minimum liquidity reserve buffer (`OD-03`) | OPEN | Owner to confirm whether any branch-level minimum liquidity reserve buffer (`OD-03`) or configurable K2K/damaged-note thresholds are required beyond HQ guardrails. |

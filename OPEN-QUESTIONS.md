# Owner Confirmation & Open Decisions Register (`OPEN-QUESTIONS.md`)

Consolidated from [CONFORMANCE-BRANCH.md](file:///C:/xampp/htdocs/Sarafi%20Management%20System/sarafi-prototype/CONFORMANCE-BRANCH.md), [CONFORMANCE-CUSTOMER-HQ.md](file:///C:/xampp/htdocs/Sarafi%20Management%20System/sarafi-prototype/CONFORMANCE-CUSTOMER-HQ.md), `deep-research-report.md` §11.1 (`OD-01`–`OD-13` & Stage 3.2), `system-and-portal-architecture.md` §22.B, and prototype delegated defaults (`src/mock/expenses.ts`, `src/stores/*`).

---

## 1. Money & Accounting

| # | Screen / Row / Doc Ref | One-Sentence Question for Owner / Adviser | Proposed Default (Used in Prototype) |
| :---: | :--- | :--- | :--- |
| 1 | `OD-03` (`HQ-10` / `BR-05`) | Confirm whether the business wants a specific configurable minimum liquidity reserve floor or ad-hoc availability before deploying `Source 2` customer-held funds (`Case 41`)? | Ad-hoc availability (`0` artificial reserve floor) with `Availability Guard` blocking overdraws. |
| 2 | `OD-04` (`HQ-14`) | *(Accountant)* Confirm exact Central GL balance-sheet sub-accounts for `Source 2` `CustomerFundUtilization` and `Replenishment Consideration`? | Minimal neutral COA (`Source 2 Utilization`, `Replenishment Exposure`). |
| 3 | `OD-05` (`HQ-10` / `HQ-15`) | *(Accountant)* Confirm final GL recognition trigger for `Source 2` margin (`Provisional` until actual replenishment cost is known)? | Remains `Provisional` until `Settle Source 2 Replenishment` is posted. |
| 4 | `OD-06` (`HQ-14` / `BR-03`) | *(Shariah Adviser)* Confirm formal product definitions and boundaries separating `LoanReceivable`, `Katha`, `CreditQuota`, and `FX`? | Strictly isolated subledgers (`Katha` deposits never auto-offset `LoanReceivable`). |
| 5 | `OD-08` (`BR-04` / `HQ-08`) | *(Shariah Adviser)* Ordinary future-delivery commitments never lock future FX rates; confirm whether any special deferred FX rate-lock product is ever required? | No deferred FX rate-lock (`Provisional Quote` only). |
| 6 | `OD-09` (`BR-04` / `HQ-08`) | *(Owner & Shariah)* Confirm whether advance payments are permitted on `FutureCommitment` (`Case 48`) and confirm `Refundable Advance Liability` classification? | Advances permitted and tracked as `Refundable Advance Liability` (refunded on cancel). |
| 7 | `OD-11` (`HQ10-U013` / `HQ-15`) | *(Owner & Accountant)* Confirm `Source 3` (`LoanPayable`) is permanently excluded from `Source 1` Moving WAC, confirm period-end revaluation scope (`Case 25`), and confirm margin-currency defaults (`AED/PKR` in `PKR`, `SAR/PKR` in `PKR`, `AED/SAR` in `SAR`) + `PKR` summary basis? | `Source 3` excluded from `Source 1` WAC; margin currencies `PKR`/`PKR`/`SAR`; `PKR` summary uses HQ indicative rate on report date *(please confirm)*. |
| 8 | `HQ-14` (`HQ14-U007`) | *(Accountant)* Confirm formal Chart of Accounts mapping for currently unmapped events (`FX Conversion`, `Walk-In Swap`, `Quota Draw`, `FutureCommitment`)? | Neutral COA with explicit unmapped-event disclosure *(please confirm)*. |
| 9 | `HQ-13` / `BR-09` | Please confirm the default branch spot-rate variance guardrail of `±1.5%` around HQ indicative rates? | `±1.5%` (`ratesStore` configurable in `HQ-13`). |
| 10 | `BR-04` (`BR04-U002`) | Please confirm allowing both `Cash at Counter` and `Katha` funding sources in the Hawala transfer wizard? | Both `Cash at Counter` and `Katha` accepted. |
| 11 | `BR-04` (`BR04-U023`) | Please confirm bounced IBFT/bank wire handling (`Case 33`): allow either `Re-send` (new bank ref) or `Bounce-Return Reversal` (restore source & refund)? | Both `Re-send` and `Bounce-Return Reversal` supported. |
| 12 | `BR-06` / `HQ-09` | Please confirm that cash/bank `Faraq` variances never auto-adjust ledger or cash balances and always require HQ classification? | Never auto-adjusted; logged as `Pending HQ Investigation`. |
| 13 | `HQ-03` (`HQ03-U021`) | Please confirm bad-debt write-off semantics (`Written Off` status + GL contra-entry reducing `LoanReceivable` without altering customer `Katha`)? | `Written Off` status + GL contra-entry (`journalStore`). |

## 2. Approvals & Thresholds

| # | Screen / Row / Doc Ref | One-Sentence Question for Owner / Adviser | Proposed Default (Used in Prototype) |
| :---: | :--- | :--- | :--- |
| 14 | `OD-10` (`BR-02` / `HQ-03`) | Confirm active quota types (`Customer Credit` confirmed; confirm if `Branch Allocation` or `Partner Quota` is needed), approvers, and reset rules? | `Customer Credit` active; HQ configures limits (`HQ PIN`). |
| 15 | `BR-03` (`BR03-U064`) | Please confirm quota draw authorization: draws within approved quota require `Manager PIN`, while VIP overdrafts above quota escalate to `HQ Approval`? | Within quota = `Manager PIN`; overdraft = `HQ Approval` *(please confirm)*. |
| 16 | `BR-03` (`BR03-U051`) | Please confirm loan disbursement authorization: `Create Loan Receivable` executes in-place with `Staff PIN + Manager PIN` (no separate `Draft -> Approved` step)? | `Staff PIN + Manager PIN` in-place *(please confirm)*. |
| 17 | `BR-07` / `HQ-11` (`expenses.ts`) | Please confirm `MAJOR_EXPENSE_THRESHOLD` values (`AED 2,500.00`, `PKR 150,000.00`, `SAR 2,500.00`) and the 7 expense categories (`Utilities`, `Rent`, `Transport`, `Maintenance`, `Office Supplies`, `Bank Fee`, `Other`)? | Thresholds `2500 / 150000 / 2500` and 7 categories (`src/mock/expenses.ts`) *(please confirm)*. |
| 18 | `OD-12` (`HQ-01` / `HQ-08`) | Confirm formal escalation steps when the business cannot fulfil a `LoanPayable` or `FutureCommitment` on time? | Flagged in HQ-01 Central Summary & HQ-08 for manual HQ resolution. |

## 3. Customers, Auth & KYC

| # | Screen / Row / Doc Ref | One-Sentence Question for Owner / Adviser | Proposed Default (Used in Prototype) |
| :---: | :--- | :--- | :--- |
| 19 | `OD-13` (`CPSEC-U004`) | *(Confirmed by owner for link/creation; confirm password/lockout)* Confirm minimum password length (`8` characters), failed-login lockout policy (`none` in prototype), and password-reset link validity (`non-expiring single-use` in prototype)? | Min `8` chars, no failed-login lockout, non-expiring single-use reset/activation links *(please confirm)*. |
| 20 | `HQ-02` (`HQ02-U004`) | Please confirm what operations a `Frozen` customer status must block (counter deposits/withdrawals, Hawalas, and/or MySarafi login)? | Currently visual badge only (no blocking effect in prototype) *(please confirm)*. |

## 4. Printing & Documents

| # | Screen / Row / Doc Ref | One-Sentence Question for Owner / Adviser | Proposed Default (Used in Prototype) |
| :---: | :--- | :--- | :--- |
| 21 | `SEC-U075` / `BR-03` | Please confirm that `Loan Agreement ORIGINAL`, `A4 Daily Closing Pack`, `Vault Handoff Slip`, `Cash-in-Transit Slip`, `Cash Expense Voucher`, `Damaged/Counterfeit Confiscation Receipt`, and `Partner Hawala Chit` are mandatory prints (no Skip), while customer counter receipts remain optional? | All 7 internal/partner/loan documents mandatory `ORIGINAL`; customer receipts optional *(please confirm)*. |

## 5. Schedule & Notifications

| # | Screen / Row / Doc Ref | One-Sentence Question for Owner / Adviser | Proposed Default (Used in Prototype) |
| :---: | :--- | :--- | :--- |
| 22 | `Stage 3.2 #3` (`BR-01` / `BR-03`) | Confirm whether a date-only due item becomes `Overdue` at local branch close-of-day or a specific hour (no invented grace period)? | Calendar-date comparison in branch-local timezone (`00:00` local). |
| 23 | `Stage 3.2 #4` (`BR-01` / `CP-01`) | Confirm exact advance reminder intervals (e.g., `1 day before` + `due day`) and multi-day overdue escalation steps? | `Due Today` & `Overdue` alerts in Start-of-Day Summary and Notification Center. |
| 24 | `Stage 3.2 #5` (`CPSEC-U014`) | Confirm whether `WhatsApp`, `SMS`, and/or `Email` are enabled alongside in-app notifications (subject to provider, cost, and customer preference)? | Email + in-app simulated; WhatsApp/SMS configurable post-v1. |
| 25 | `BR-01` / `BR-06` (`M2`/`M3`) | *(Confirmed by owner — please re-confirm for production)* Confirm off-day carryover label `Due (carried from off day)` and business-day-past-midnight rule (day belongs to opening calendar date until Daily Closing)? | Preserved per owner confirmation (`businessDayStore.ts`). |

## 6. Other / Operational Controls

| # | Screen / Row / Doc Ref | One-Sentence Question for Owner / Adviser | Proposed Default (Used in Prototype) |
| :---: | :--- | :--- | :--- |
| 26 | `BR-03` / `BR-06` | Please confirm whether counter transactions should remain allowed while no business day is currently open (e.g., before Day-Start Opening Sign-Off)? | Allowed in prototype with `Day-Start Opening Sign-Off pending` banner on BR-01 *(please confirm)*. |

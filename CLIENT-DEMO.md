# Client Demo Script (20-Minute Business Owner Walkthrough)

## Overview of the Three Portals
- **Landing Page (`/`):** Entry point with credentials/roles for all three portals, plus Dev Mailbox (`/dev/mailbox`) and Demo Guide (`/dev/demo-guide`).
- **Shared Branch Portal (`/branch`):** One codebase configured at runtime for **UAE (`UTC+4`, `AED`)**, **Pakistan (`UTC+5`, `PKR`)**, or **KSA (`UTC+3`, `SAR`)**. Shows operational `Source 1 Owned` / `Source 2 Customer-Held` / `Source 3 Borrowed` labels, never WAC, margin, profit, or customer OTP. Mock PIN: `1234`.
- **MySarafi Customer Portal (`/my`):** Strict customer self-service (no balance/rate mutations, no `Source 1/2/3`, no WAC/margin/profit, no other customers' records). Demo login: `abdullah.mansoor@example.test` / `Password123!`.
- **Main Admin / HQ Portal (`/admin`):** Full network oversight across all branches, unified HQ Approvals Inbox, Source 1 Moving WAC (`HQ-10`), GL (`HQ-14`), and Per-Pair Business P&L (`HQ-15`). Mock PIN: `1234` (Valuation requires `HQ Finance` role + PIN `1234`).

---

## 20-Minute Walkthrough (12 Flows in Recommended Order)

1. **Flow 1 — Day-Start Opening (2 min) | `/branch/dashboard?daystart=pending`**
   - Click **Complete Day-Start Opening** -> verify physical location counts & bank balances -> enter Manager PIN `1234`.
   - *Business Rule:* A branch business day starts at Day-Start Opening Sign-Off and ends at Daily Closing; the Start-of-Day Summary is generated once per business day.
2. **Flow 2 — Customer Creation, Activation & Counter Independence (2 min) | `/branch/customers?branch=UAE`**
   - Click **+ Add Customer** (Manager PIN `1234`), enter Name, Email, Contact/WhatsApp, and ID doc -> new customer is `Pending Activation`.
   - Open `/dev/mailbox` to view the single-use non-expiring activation link, or transact immediately at the counter (`Pending Activation` never blocks counter service).
3. **Flow 3 — Cash Deposit, Conversion & 5-Min Edit Lock (2 min) | `/branch/ledgers?branch=UAE`**
   - Click **Cash Deposit** -> test `3rd-Party` ID capture, `Immediate Conversion` within HQ guardrails, `Staff PIN` `1234` -> verify optional `ORIGINAL` print and `COPY / REPRINT` watermark on reprint.
4. **Flow 4 — Hawala Creation, Scheduled & Hybrid Split Payout (2 min) | `/branch/transfers?branch=UAE`**
   - Launch **Create Hawala (3-Step Wizard)** -> reserve source funds -> generate 6-digit pickup code (no customer OTP).
   - Switch to Pakistan (`?branch=Pakistan`) -> Payout Queue -> **Hybrid Split Payout** (Cash + IBFT bank ref) and **Manual Bank Wire Queue** (including bounce-return reversal).
5. **Flow 5 — Loans, Cross-Currency Repayment & Quota Draw (2 min) | `/branch/ledgers?branch=UAE`**
   - Open **Create Loan Receivable** -> **Record Loan Repayment** in a different currency via mandatory separate FX step (`OD-07`, Katha-Loan isolation).
   - Open **VIP Overdraft / Quota Draw**: demonstrate immediate Manager-PIN draw within Available quota vs HQ-escalated VIP Overdraft.
6. **Flow 6 — Vault, Damaged Notes & Source 3 Loan Payable (2 min) | `/branch/vault?branch=UAE`**
   - Show separate `Usable Physical Cash` vs `Usable Bank Balance` and 1:1 `LogicalFundingAllocation`.
   - Run **Drawer-to-Safe Sweep** (Dual Staff + Manager PIN) or **Damaged Note Purchase** (`Normal | Damaged` filter).
7. **Flow 7 — Daily Closing, Faraq & CIT Carry-Forward (1.5 min) | `/branch/closing?branch=UAE`**
   - Enter evening denominations -> log any `Faraq` (`Pending HQ Investigation`) -> print A4 Closing Pack (`ORIGINAL`).
8. **Flow 8 — Flow 12: HQ Lock Day & Rollover (1.5 min) | `/admin/vaults`**
   - On `HQ-09 -> Daily Closing & Faraq`, classify `Faraq` (HQ PIN `1234`) and click **Lock Day & Rollover** -> return to `BR-06` to confirm the next day can open.
9. **Flow 9 — Flow 10: HQ Approves Loan Extension & Major Expense (1.5 min) | `/admin/customers/C-UAE-101` & `/admin/expenses`**
   - Grant a Loan Due-Date Extension (`OriginalDueDate` preserved) and approve a `Pending HQ approval` major expense (`HQ-11`) -> verify branch `BR-07` shows `HQ Approved` with cash deducted.
10. **Flow 10 — Flow 11: HQ Edits Indicative Rate & Branch Uses It (1 min) | `/admin/rates`**
    - Update `AED->PKR` on `HQ-13` (HQ PIN `1234`) -> switch to `BR-09` and `BR-03` Deposit Conversion to see the live reference range update immediately.
11. **Flow 11 — HQ-10 Moving WAC & HQ-14/15 Financial Oversight (1.5 min) | `/admin/inventory`, `/admin/gl`, `/admin/reports`**
    - Record a `Source 1` currency acquisition (`HQ-10`), inspect balanced double-entry `GeneralJournal` (`HQ-14`), and review per-pair P&L (`HQ-15`, `AED/PKR`, `AED/SAR`, `SAR/PKR` never combined).
12. **Flow 12 — Flow 9: MySarafi Customer Self-Service (1 min) | `/my/login`**
    - Sign in as `abdullah.mansoor@example.test` / `Password123!` -> view `CP-01` pockets, `CP-02` official statement, `CP-03` live tracking, `CP-04` beneficiaries, and `CP-05` KYC vault.

---

## Known Prototype Limitations
1. **In-memory state only:** All Zustand stores reset on full browser reload (`F5`) or **Reset demo data**; no backend database or `localStorage` persistence.
2. **Simulated hardware & external services:** Webcam/QR document capture, printer jams, bank wires, and customer/staff emails (`/dev/mailbox`) are simulated locally.
3. **Seeded financial baseline:** `HQ-09` inter-location clearing positions, `HQ-10` initial WAC pools, `HQ-12` partner statement lines, and `HQ-15` per-pair P&L cards are illustrative seeded figures; live transactions mutate `BR-01` S1 flow cards, cash, ledgers, loans, quotas, GL journal, and approvals in-session.
4. **English only & universal prototype PIN:** English UI only; `/staff/set-pin` records employee PINs in `securityLogStore`, while `PinPrompt` accepts universal prototype PIN `1234`.

---

## Open Owner Questions (From `OPEN-QUESTIONS.md`)
See [`OPEN-QUESTIONS.md`](./OPEN-QUESTIONS.md) for the full 26-item decision register grouped across 6 topics:
- **Money & Accounting (13 items):** `Source 3` (`LoanPayable`) WAC/revaluation exclusion & `OD-11` margin-currency defaults (`HQ10-U013`), branch-level P&L scope & FX revaluation policy (`OD-03`, `OD-04`), Faraq tolerance & GL account mapping (`OD-05`), `Source 3` interest/markup & Shariah compliance (`OD-06`, `OD-08`), expense category taxonomy & major-expense thresholds (`OD-09`), customer exchange/transfer limits (`OD-10`), `FX Conversion`/`Walk-In Swap`/`Quota Draw`/`FutureCommitment` journal posting, `HQ-14` seeded vs derived balance-sheet/P&L formulas, and `HQ-15` per-currency / PKR-equivalent reporting scope.
- **Approvals & Thresholds (5 items):** `OD-12` daily/per-tx approval thresholds & SLA escalation, `Source 3` draw/repay PIN gate, bulk FX rate push vs per-pair approval, `HQ-12` customer limit override governance, and `HQ-16` audit export approval.
- **Customers, Auth & KYC (2 items):** `OD-13` KYC tier thresholds & expiry enforcement, and password/activation-link auth vs OTP (`OD-01`).
- **Printing & Documents (1 item):** Receipt/statement bilingual/template sign-off (`BR-02`, `CP-04`).
- **Schedule & Notifications (4 items):** Friday closure & cutoff schedule (`OD-02`), `19:55` / `23:50` warnings, EOD Lock Day enforcement vs warning-only, and WhatsApp/SMS notification provider & triggers.
- **Other / Operational Controls (1 item):** `HQ-09` / `HQ-16` retention & multi-HQ dual-control sign-off.

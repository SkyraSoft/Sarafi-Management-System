# Document Sync List (`DOC-SYNC.md`)

All intentional prototype `DEVIATION`s from [CONFORMANCE-BRANCH.md](file:///C:/xampp/htdocs/Sarafi%20Management%20System/sarafi-prototype/CONFORMANCE-BRANCH.md) (`2` items) and [CONFORMANCE-CUSTOMER-HQ.md](file:///C:/xampp/htdocs/Sarafi%20Management%20System/sarafi-prototype/CONFORMANCE-CUSTOMER-HQ.md) (`10` items) for a future documentation-update pass. (Do NOT edit `MD files/` now.)

| # | Row id | Target File / Section / Case | Proposed One-Line Wording Update |
| :---: | :--- | :--- | :--- |
| 1 | `SEC-006` | `portal-branch.md` §1.1 (Branch-Owned Banks) | Note that prototype/initial setups may use generic per-currency account labels (`Branch Bank Account 1/2`) until real bank names (`Emirates NBD AED`, `Meezan Bank PKR`, etc.) are configured in `HQ-16`. |
| 2 | `SEC-009` | `portal-branch.md` §1.2 (7 `+ Quick Action` Shortcuts) | Clarify that Branch `+ Quick Action` shortcuts open global counter/customer modals in-place without forcing navigation away from the current screen. |
| 3 | `CPSEC-009` | `portal-customer.md` §1.2 (Language Toggle) | Mark the `[ English \| اردو \| العربية ]` language toggle as deferred post-v1 (English-only UI in prototype). |
| 4 | `CPSEC-010` | `portal-customer.md` §1.2 (Session Timeout) | Note that the 10-minute inactivity auto-logout timer is a production-auth requirement not enforced in the in-memory prototype. |
| 5 | `HQ01-004` | `portal-main-admin.md` §3 `HQ-01` (Per-Pair Business P&L) | Clarify that `HQ-01` per-pair P&L cards display seeded baseline figures with live `ratesStore` `PKR` conversion until full transaction-level cost-layer attribution is wired. |
| 6 | `HQ09-012` | `portal-main-admin.md` §3 `HQ-09` (Damaged-Note Retail Policy) | Note that damaged-note retail pack adjustment/disclosure policies are seeded configuration records (`hq-treasury.ts`) rather than dynamic rules. |
| 7 | `HQ09-019` | `portal-main-admin.md` §3 `HQ-09` (Inter-Location Settlement) | Note that inter-location settlement starting positions are seeded (`hq-treasury.ts`) and updated live as settlement tranches are recorded. |
| 8 | `HQ12-020` | `portal-main-admin.md` §3 `HQ-12` (Partner Statement Reconciliation) | Note that partner office directory (3 per region) and partner statement lines are seeded (`hq-treasury.ts`), while fax logs and discrepancy resolutions update live. |
| 9 | `HQ14-009` | `portal-main-admin.md` §3 `HQ-14` (`GeneralJournal`) & `deep-research-report.md` §9 | Document the minimal neutral Chart of Accounts and explicit listing of unmapped events (`FX Conversion`, `Walk-In Swap`, `Quota Draw`, `FutureCommitment`) pending accountant COA sign-off. |
| 10 | `HQ15-003` | `portal-main-admin.md` §3 `HQ-15` (Per-Pair Business P&L) | Clarify that `HQ-15` Tab 1 Per-Pair Business P&L uses seeded baseline figures (with live `ratesStore` `PKR` conversion), while Tabs 2–8, 11–13 derive live from operational stores. |
| 11 | `HQ16-010` | `portal-main-admin.md` §3 `HQ-16` & `portal-branch.md` §3 (`G5` Staff PINs) | Document that `/staff/set-pin` records per-employee PINs and unlocks staff records while prototype `PinPrompt` accepts universal test PIN `1234`. |
| 12 | `HQ16-027` | `portal-main-admin.md` §3 `HQ-16` (Branches & Bank Accounts) | Note that seeded bank accounts use generic per-currency names (`Branch Bank Account 1/2`) until real branch bank accounts are added in `HQ-16`. |
| 13 | `BR01-KEEP-1` | `portal-branch.md` §2 `BR-01` (S5 Activity Feed) | Document the `Print audit (N)` badge/drawer and sortable `Time`/`Reference` headers in the Branch Live Activity Feed (`UNSPECIFIED: KEEP`). |
| 14 | `BR02-KEEP-1` | `portal-branch.md` §2 `BR-02` (S1 Customer Directory) | Document sortable column headers (`Customer ID`, `Full Name`, `Contact Number`, `Email`) and `Prev`/`Next` pagination in Customer Search (`UNSPECIFIED: KEEP`). |
| 15 | `BR03-KEEP-1` | `portal-branch.md` §2 `BR-03` (S1 Local Register) | Document sortable column headers (`Reference`, `Date / Time`, `Type`, `Note Condition`) and `Prev`/`Next` pagination in Local Transaction Register (`UNSPECIFIED: KEEP`). |
| 16 | `BR04-KEEP-1` | `portal-branch.md` §2 `BR-04` (Outgoing Hawalas) | Document sortable column headers (`Ref`, `Created`, `Sender`, `Receiving Branch`, `Mode`) and `Prev`/`Next` pagination in Outgoing Hawalas (`UNSPECIFIED: KEEP`). |
| 17 | `BR05-KEEP-1` | `portal-branch.md` §2 `BR-05` (Movements & Payables) | Document sortable column headers (`Time`, `Ref`, `Type`, `Source`, `Staff`, `Status`, `Lender`, `Currency`, `Due Date`) and `Prev`/`Next` pagination (`UNSPECIFIED: KEEP`). |
| 18 | `BR06-KEEP-1` | `portal-branch.md` §2 `BR-06` (Closing & History) | Document `Timeline` button in S1, `Match System` helper in S2, and sortable headers/`Prev`/`Next` pagination in S3 Closing History (`UNSPECIFIED: KEEP`). |
| 19 | `BR07-KEEP-1` | `portal-branch.md` §2 `BR-07` (Expense Register) | Document `Reverse` contra-reversal action on posted expenses and `Prev`/`Next` pagination (`UNSPECIFIED: KEEP`). |
| 20 | `BR08-KEEP-1` | `portal-branch.md` §2 `BR-08` (Chits & Faxes) | Document `Mark Transmitted` status button in S1 and `Prev`/`Next` pagination (`UNSPECIFIED: KEEP`). |
| 21 | `BR09-KEEP-1` | `portal-branch.md` §2 `BR-09` (Reference Rates) | Document S2 Spot Guardrail Rate Checker pair selector and `Prev`/`Next` pagination (`UNSPECIFIED: KEEP`). |
| 22 | `BR10-KEEP-1` | `portal-branch.md` §2 `BR-10` (Branch Reports) | Document `Export CSV`, `Print A4`, sortable column headers, and `Prev`/`Next` pagination (`UNSPECIFIED: KEEP`). |
| 23 | `CP02-KEEP-1` | `portal-customer.md` §2 `CP-02` (Statements Table) | Document sortable column headers (`Date`, `Ref`, `Branch`, `Narration`) and `Prev`/`Next` pagination (`UNSPECIFIED: KEEP`). |

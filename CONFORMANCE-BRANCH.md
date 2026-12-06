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

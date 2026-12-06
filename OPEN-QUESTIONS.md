# Consolidated Open Owner Questions (`OPEN-QUESTIONS.md`)

All `OPEN` rows across [CONFORMANCE-BRANCH.md](file:///C:/xampp/htdocs/Sarafi%20Management%20System/sarafi-prototype/CONFORMANCE-BRANCH.md) (`0` OPEN rows) and [CONFORMANCE-CUSTOMER-HQ.md](file:///C:/xampp/htdocs/Sarafi%20Management%20System/sarafi-prototype/CONFORMANCE-CUSTOMER-HQ.md) (`1` OPEN row), grouped by topic.

## Money and Accounting

1. **HQ-10 (`HQ10-025`, `OD-11`) — Period-End Revaluation Scope & `Source 3` (`LoanPayable`) WAC Eligibility**
   - **Spec sentence:** *"Updates `CurrencyCostLayer` & Moving WAC for `Source 1` owned stock only (`AED, PKR and SAR` tracked independently) ... Posts separate `Unrealized FX Gain/Loss` (`Case 25`)."* (`portal-main-admin.md` §3 `HQ-10`; `deep-research-report.md` §11.1 `OD-11`).
   - **Question:** Should `Source 3` (`LoanPayable`, borrowed funds) be permanently excluded from `Source 1` Moving WAC and period-end FX revaluation, and do you confirm the `OD-11` margin-currency defaults (`AED/PKR` in `PKR`, `SAR/PKR` in `PKR`, `AED/SAR` in `SAR`)?
   - **Proposed default:** Exclude `Source 3` (`LoanPayable`) from `Source 1` Moving WAC and period-end revaluation (treat `LoanPayable` strictly as a principal liability at face value), and keep `AED/PKR -> PKR`, `SAR/PKR -> PKR`, `AED/SAR -> SAR` as the margin-currency defaults.

## Approvals

*No open owner questions.*

## Customers and KYC

*No open owner questions.*

## Printing

*No open owner questions.*

## Schedule and Notifications

*No open owner questions.*

## Other

*No open owner questions.*

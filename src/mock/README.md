# Mock Data Isolation

All mock data lives here and must stay isolated so a real API can replace it later.

## Files

- `notifications.ts` — `MOCK_BRANCH_NOTIFICATIONS` and `MOCK_DESIGN_SYSTEM_NOTIFICATIONS` (`MockNotificationItem[]`)
- `session.ts` — `MOCK_EMPLOYEE_SESSION` (`MockEmployeeSession`)
- `transactions.ts` — `MOCK_SAMPLE_TRANSACTIONS` (`MockSampleTransaction[]`)
- `timeline.ts` — `MOCK_SAMPLE_TIMELINE` (`TimelineEvent[]`)
- `branch-dashboard.ts` — Per-branch (`UAE`, `Pakistan`, `KSA`) flow cards across all 9 timeframes, 4 queue cards, physical & bank currency positions, and Start-of-Day summary + urgent alerts
- `activity-feed.ts` — Per-branch live activity feed items, live arrival generator, and failed customer notifications
- `customers.ts` — 14 typed mock customers per branch (`UAE`, `Pakistan`, `KSA`) with pockets, credit quotas, loans, beneficiaries, and KYC documents
- `rates.ts` — Directed reference rates for all 6 currency pairs, `SPOT_GUARDRAIL_PCT` (1.5%), and `decimal.js` conversion/guardrail helpers
- `ledgers.ts` — 25 seeded transactions per branch (`UAE`, `Pakistan`, `KSA`) and initial Print Retry Queue items
- `loans.ts` — 8 seeded loans & due items per branch (`UAE`, `Pakistan`, `KSA`) and initial HQ extension request
- `hawalas.ts` — Shared cross-branch Hawala mock records (inbound Ready Now, Due Today, Upcoming, Promised Tranches, Pakistan Hybrid in Progress, and outgoing Paid)
- `wires.ts` — Seeded manual bank wire queue items per branch (`UAE`, `Pakistan`, `KSA`) across all 6 wire statuses
- `recalls.ts` — Seeded hawala recall and partial recovery cases per branch (`UAE`, `Pakistan`, `KSA`)
- `commitments.ts` — Seeded Future Currency Commitment records per branch (`UAE`, `Pakistan`, `KSA`) covering all 8 lifecycle statuses
- `expenses.ts` — Seeded branch operating expenses & bank fees per branch (`UAE`, `Pakistan`, `KSA`), routine vs major HQ escalation thresholds
- `faxes.ts` — Seeded outbound hawala chit transmission metadata and inbound fax/chit scans per branch (`UAE`, `Pakistan`, `KSA`)

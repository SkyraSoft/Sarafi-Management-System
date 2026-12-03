import type { MockNotificationItem } from "@/components/sarafi";

export const MOCK_BRANCH_NOTIFICATIONS: MockNotificationItem[] = [
  {
    id: "n-1",
    title: "Day-Start Opening Confirmed",
    detail: "Vault & drawer balances verified for today's business day.",
    timeLabel: "09:05",
    status: "Completed",
    unread: true,
  },
  {
    id: "n-2",
    title: "Scheduled Payout Due Today",
    detail: "HW-10045-L2 ready in Payout Queue for beneficiary verification.",
    timeLabel: "09:20",
    status: "Due Today",
    unread: true,
  },
  {
    id: "n-3",
    title: "Loan Receivable Reminder",
    detail: "LN-REC-4201 instalment scheduled (no late fees).",
    timeLabel: "Yesterday",
    status: "Upcoming",
    unread: false,
  },
];

export const MOCK_DESIGN_SYSTEM_NOTIFICATIONS: MockNotificationItem[] = [
  {
    id: "ds-1",
    title: "Sample Alert",
    detail: "Notification bell preview item.",
    timeLabel: "2m ago",
    status: "Due Today",
    unread: true,
  },
];

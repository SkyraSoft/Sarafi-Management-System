import type { TimelineEvent } from "@/components/sarafi";
import type { BranchId } from "@/config/branches";
import { createMoney, type Money } from "@/lib/money";

export interface ActivityFeedItem {
  id: string;
  time: string;
  reference: string;
  customer: string;
  type: string;
  amount: Money;
  /** Seconds elapsed since creation (items < 300s show mm:ss edit countdown). */
  initialAgeSeconds: number;
  timeline: TimelineEvent[];
}

export interface FailedNotificationItem {
  id: string;
  customerName: string;
  channel: "Email" | "SMS" | "WhatsApp";
  reference: string;
  reason: string;
  timestamp: string;
}

function makeTimeline(
  ref: string,
  actor: string,
  time: string,
  detail: string,
): TimelineEvent[] {
  return [
    {
      id: `${ref}-1`,
      timestamp: `Today ${time}`,
      actor,
      title: "Transaction committed",
      detail,
      status: "Completed",
    },
    {
      id: `${ref}-2`,
      timestamp: `Today ${time}`,
      actor: "Staff PIN",
      title: "Authorized at counter",
      detail: "Responsible staff PIN verified.",
      status: "Active",
    },
  ];
}

const BRANCH_INITIAL_FEED: Record<BranchId, ActivityFeedItem[]> = {
  UAE: [
    {
      id: "af-uae-1",
      time: "14:22",
      reference: "TX-10412",
      customer: "Al-Mansoor Trading LLC",
      type: "Cash Deposit",
      amount: createMoney("45000.00", "AED"),
      initialAgeSeconds: 75,
      timeline: makeTimeline("TX-10412", "Teller A (UAE)", "14:22", "Deposited AED 45,000.00 into Drawer 1."),
    },
    {
      id: "af-uae-2",
      time: "14:19",
      reference: "TX-10411",
      customer: "Tariq Mahmood",
      type: "Walk-In Swap",
      amount: createMoney("12000.00", "AED"),
      initialAgeSeconds: 210,
      timeline: makeTimeline("TX-10411", "Teller B (UAE)", "14:19", "Walk-in swap AED -> PKR completed."),
    },
    {
      id: "af-uae-3",
      time: "13:50",
      reference: "TX-10410",
      customer: "Salman Enterprises",
      type: "Cash Withdrawal",
      amount: createMoney("20000.00", "AED"),
      initialAgeSeconds: 1800,
      timeline: makeTimeline("TX-10410", "Teller A (UAE)", "13:50", "Same-currency AED withdrawal."),
    },
    {
      id: "af-uae-4",
      time: "12:35",
      reference: "HW-10048",
      customer: "Noor Al-Fajr Est.",
      type: "Hawala Created",
      amount: createMoney("15000.00", "SAR"),
      initialAgeSeconds: 5400,
      timeline: makeTimeline("HW-10048", "Teller A (UAE)", "12:35", "Corridor UAE -> KSA created."),
    },
    {
      id: "af-uae-5",
      time: "11:15",
      reference: "TX-10408",
      customer: "Haji Abdullah",
      type: "Loan Repayment",
      amount: createMoney("600.00", "AED"),
      initialAgeSeconds: 9600,
      timeline: makeTimeline("TX-10408", "Teller B (UAE)", "11:15", "Linked to LN-REC-4201."),
    },
  ],
  Pakistan: [
    {
      id: "af-pak-1",
      time: "15:18",
      reference: "TX-20912",
      customer: "Imran Qureshi",
      type: "Hybrid Payout",
      amount: createMoney("1500000.00", "PKR"),
      initialAgeSeconds: 60,
      timeline: makeTimeline("TX-20912", "Teller A (PAK)", "15:18", "PKR 300k cash + PKR 1.2M IBFT queued."),
    },
    {
      id: "af-pak-2",
      time: "15:15",
      reference: "TX-20911",
      customer: "Bilal Ahmed",
      type: "3rd-Party Deposit",
      amount: createMoney("500000.00", "PKR"),
      initialAgeSeconds: 225,
      timeline: makeTimeline("TX-20911", "Teller B (PAK)", "15:15", "Third-party CNIC captured."),
    },
    {
      id: "af-pak-3",
      time: "14:40",
      reference: "TX-20910",
      customer: "Karachi Imports",
      type: "Cash Withdrawal",
      amount: createMoney("850000.00", "PKR"),
      initialAgeSeconds: 2100,
      timeline: makeTimeline("TX-20910", "Teller A (PAK)", "14:40", "Drawer 1 cash payout."),
    },
    {
      id: "af-pak-4",
      time: "13:05",
      reference: "TX-20908",
      customer: "Sanaullah Khan",
      type: "Walk-In Swap",
      amount: createMoney("15000.00", "AED"),
      initialAgeSeconds: 7200,
      timeline: makeTimeline("TX-20908", "Teller B (PAK)", "13:05", "AED -> PKR counter exchange."),
    },
  ],
  KSA: [
    {
      id: "af-ksa-1",
      time: "13:12",
      reference: "TX-30512",
      customer: "Riyadh Horizon Est.",
      type: "Cash Deposit",
      amount: createMoney("60000.00", "SAR"),
      initialAgeSeconds: 80,
      timeline: makeTimeline("TX-30512", "Teller A (KSA)", "13:12", "Native SAR deposit to Drawer 1."),
    },
    {
      id: "af-ksa-2",
      time: "13:09",
      reference: "TX-30511",
      customer: "Faisal Al-Harbi",
      type: "Katha-to-Katha",
      amount: createMoney("18000.00", "SAR"),
      initialAgeSeconds: 240,
      timeline: makeTimeline("TX-30511", "Teller A (KSA)", "13:09", "1:1 SAR peer transfer."),
    },
    {
      id: "af-ksa-3",
      time: "12:20",
      reference: "TX-30510",
      customer: "Al-Qassim Trading",
      type: "Walk-In Swap",
      amount: createMoney("10000.00", "SAR"),
      initialAgeSeconds: 3200,
      timeline: makeTimeline("TX-30510", "Teller B (KSA)", "12:20", "SAR -> AED counter exchange."),
    },
  ],
};

export function getBranchActivityFeed(branchId: BranchId): ActivityFeedItem[] {
  return BRANCH_INITIAL_FEED[branchId];
}

export function getNextLiveActivityItem(
  branchId: BranchId,
  sequence: number,
): ActivityFeedItem {
  const currency = branchId === "UAE" ? "AED" : branchId === "Pakistan" ? "PKR" : "SAR";
  const amount =
    currency === "PKR"
      ? `${(150000 + sequence * 25000).toFixed(2)}`
      : `${(2500 + sequence * 750).toFixed(2)}`;
  const ref = `LIVE-${branchId.slice(0, 3).toUpperCase()}-${100 + sequence}`;
  const now = new Date();
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  return {
    id: `live-${branchId}-${sequence}-${Date.now()}`,
    time,
    reference: ref,
    customer: `Walk-In Customer #${sequence}`,
    type: "Counter Deposit",
    amount: createMoney(amount, currency),
    initialAgeSeconds: 0,
    timeline: makeTimeline(ref, `Teller (${branchId})`, time, `Simulated live arrival (${ref}).`),
  };
}

const BRANCH_FAILED_NOTIFICATIONS: Record<BranchId, FailedNotificationItem[]> = {
  UAE: [
    {
      id: "fn-uae-1",
      customerName: "Haji Abdullah",
      channel: "Email",
      reference: "LN-REC-4201",
      reason: "Mailbox temporarily unavailable (non-blocking)",
      timestamp: "09:12",
    },
    {
      id: "fn-uae-2",
      customerName: "Tariq Mahmood",
      channel: "SMS",
      reference: "TX-10411",
      reason: "Carrier delivery timeout",
      timestamp: "14:20",
    },
  ],
  Pakistan: [
    {
      id: "fn-pak-1",
      customerName: "Imran Qureshi",
      channel: "WhatsApp",
      reference: "HW-10045-L2",
      reason: "Recipient unreachable",
      timestamp: "10:05",
    },
  ],
  KSA: [
    {
      id: "fn-ksa-1",
      customerName: "Faisal Al-Harbi",
      channel: "Email",
      reference: "TX-30511",
      reason: "SMTP relay deferred",
      timestamp: "13:10",
    },
  ],
};

export function getBranchFailedNotifications(
  branchId: BranchId,
): FailedNotificationItem[] {
  return BRANCH_FAILED_NOTIFICATIONS[branchId];
}

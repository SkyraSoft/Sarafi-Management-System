import type { TimelineEvent } from "@/components/sarafi";
import type { BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { createMoney, type Money } from "@/lib/money";

export type CommitmentStatus =
  | "Customer Request"
  | "Provisional Quote"
  | "Confirmed Commitment (Sourcing In Progress)"
  | "Available for Delivery (ReservedForFutureCommitment)"
  | "Partially Delivered"
  | "Fully Delivered"
  | "Delayed"
  | "Cancelled & Refunded";

export const COMMITMENT_STATUSES: CommitmentStatus[] = [
  "Customer Request",
  "Provisional Quote",
  "Confirmed Commitment (Sourcing In Progress)",
  "Available for Delivery (ReservedForFutureCommitment)",
  "Partially Delivered",
  "Fully Delivered",
  "Delayed",
  "Cancelled & Refunded",
];

export const COMMITMENT_NEXT_STEP: Record<CommitmentStatus, string> = {
  "Customer Request": "Issue Provisional Quote or confirm sourcing (Manager PIN)",
  "Provisional Quote": "Confirm commitment to start sourcing (Manager PIN)",
  "Confirmed Commitment (Sourcing In Progress)":
    "Confirm sourcing receipt when physical cash arrives",
  "Available for Delivery (ReservedForFutureCommitment)":
    "Deliver currency to customer at live spot rate",
  "Partially Delivered":
    "Deliver remaining reserved balance or cancel remainder",
  "Fully Delivered": "Completed — no further action",
  Delayed: "Confirm sourcing receipt when arrived or cancel & refund",
  "Cancelled & Refunded": "Closed — advance refunded & reservation released",
};

export interface CommitmentAdvance {
  amount: Money;
  allocated: Money;
  refunded: Money;
}

export interface FutureCommitmentRecord {
  id: string;
  ref: string;
  customerId: string;
  customerName: string;
  branch: BranchId;
  requestedAmount: Money;
  paymentCurrency: CurrencyCode;
  provisionalRate: string;
  status: CommitmentStatus;
  advance?: CommitmentAdvance;
  deliveredAmount: Money;
  expectedSourcingDate?: string;
  delayedReason?: string;
  reservedForFutureCommitment: Money;
  notes?: string;
  createdAt: string;
  timeline: TimelineEvent[];
}

function tl(
  id: string,
  timestamp: string,
  actor: string,
  title: string,
  detail: string,
  status: TimelineEvent["status"] = "Completed",
): TimelineEvent {
  return { id, timestamp, actor, title, detail, status };
}

export function buildInitialCommitments(): FutureCommitmentRecord[] {
  return [
    // ================= PAKISTAN (7 items covering all statuses) =================
    {
      id: "fc-pak-1",
      ref: "FC-PAK-4401",
      customerId: "C-PAK-101",
      customerName: "Imran Qureshi",
      branch: "Pakistan",
      requestedAmount: createMoney("10000.00", "AED"),
      paymentCurrency: "PKR",
      provisionalRate: "77.00",
      status: "Confirmed Commitment (Sourcing In Progress)",
      deliveredAmount: createMoney("0.00", "AED"),
      expectedSourcingDate: "2026-12-10",
      reservedForFutureCommitment: createMoney("0.00", "AED"),
      createdAt: "1 Dec 2026",
      timeline: [
        tl("fc4401-1", "1 Dec 2026", "Branch Manager (Pakistan)", "Confirmed Commitment (Manager PIN)", "Requested AED 10,000.00 · Provisional rate 77.00 (not locked).", "Pending"),
      ],
    },
    {
      id: "fc-pak-2",
      ref: "FC-PAK-4402",
      customerId: "C-PAK-102",
      customerName: "Karachi Imports Ltd.",
      branch: "Pakistan",
      requestedAmount: createMoney("8000.00", "AED"),
      paymentCurrency: "PKR",
      provisionalRate: "77.00",
      status: "Available for Delivery (ReservedForFutureCommitment)",
      advance: {
        amount: createMoney("150000.00", "PKR"),
        allocated: createMoney("0.00", "PKR"),
        refunded: createMoney("0.00", "PKR"),
      },
      deliveredAmount: createMoney("0.00", "AED"),
      expectedSourcingDate: "Today",
      reservedForFutureCommitment: createMoney("8000.00", "AED"),
      createdAt: "2 days ago",
      timeline: [
        tl("fc4402-1", "2 days ago", "Branch Manager (Pakistan)", "Sourcing receipt confirmed", "AED 8,000.00 placed in ReservedForFutureCommitment."),
      ],
    },
    {
      id: "fc-pak-3",
      ref: "FC-PAK-4403",
      customerId: "C-PAK-103",
      customerName: "Bilal Ahmed",
      branch: "Pakistan",
      requestedAmount: createMoney("10000.00", "AED"),
      paymentCurrency: "PKR",
      provisionalRate: "77.00",
      status: "Partially Delivered",
      advance: {
        amount: createMoney("200000.00", "PKR"),
        allocated: createMoney("80000.00", "PKR"),
        refunded: createMoney("0.00", "PKR"),
      },
      deliveredAmount: createMoney("4000.00", "AED"),
      expectedSourcingDate: "2026-12-12",
      reservedForFutureCommitment: createMoney("2000.00", "AED"),
      createdAt: "3 days ago",
      timeline: [
        tl("fc4403-1", "Yesterday", "Counter Teller (Pakistan)", "Delivered AED 4,000.00", "Allocated PKR 80,000.00 from advance; PKR 120,000.00 advance remaining."),
      ],
    },
    {
      id: "fc-pak-4",
      ref: "FC-PAK-4404",
      customerId: "C-PAK-101",
      customerName: "Imran Qureshi",
      branch: "Pakistan",
      requestedAmount: createMoney("15000.00", "SAR"),
      paymentCurrency: "PKR",
      provisionalRate: "76.30",
      status: "Delayed",
      advance: {
        amount: createMoney("100000.00", "PKR"),
        allocated: createMoney("0.00", "PKR"),
        refunded: createMoney("0.00", "PKR"),
      },
      deliveredAmount: createMoney("0.00", "SAR"),
      expectedSourcingDate: "2026-12-14",
      delayedReason: "Supplier CIT shipment delayed by 48 hours",
      reservedForFutureCommitment: createMoney("0.00", "SAR"),
      createdAt: "2 days ago",
      timeline: [
        tl("fc4404-1", "Today 09:10", "Branch Manager (Pakistan)", "Marked Delayed", "Supplier CIT shipment delayed by 48 hours", "Delayed"),
      ],
    },
    {
      id: "fc-pak-5",
      ref: "FC-PAK-4405",
      customerId: "C-PAK-102",
      customerName: "Karachi Imports Ltd.",
      branch: "Pakistan",
      requestedAmount: createMoney("5000.00", "AED"),
      paymentCurrency: "PKR",
      provisionalRate: "77.00",
      status: "Provisional Quote",
      deliveredAmount: createMoney("0.00", "AED"),
      expectedSourcingDate: "2026-12-15",
      reservedForFutureCommitment: createMoney("0.00", "AED"),
      createdAt: "Today 10:00",
      timeline: [
        tl("fc4405-1", "Today 10:00", "Counter Teller (Pakistan)", "Provisional Quote created", "Rate 77.00 (not locked).", "Pending"),
      ],
    },
    {
      id: "fc-pak-6",
      ref: "FC-PAK-4406",
      customerId: "C-PAK-103",
      customerName: "Bilal Ahmed",
      branch: "Pakistan",
      requestedAmount: createMoney("6000.00", "AED"),
      paymentCurrency: "PKR",
      provisionalRate: "77.00",
      status: "Cancelled & Refunded",
      advance: {
        amount: createMoney("100000.00", "PKR"),
        allocated: createMoney("0.00", "PKR"),
        refunded: createMoney("100000.00", "PKR"),
      },
      deliveredAmount: createMoney("0.00", "AED"),
      reservedForFutureCommitment: createMoney("0.00", "AED"),
      createdAt: "4 days ago",
      timeline: [
        tl("fc4406-1", "3 days ago", "Branch Manager (Pakistan)", "Cancelled & Refunded", "Refunded PKR 100,000.00 advance via contra entry."),
      ],
    },
    {
      id: "fc-pak-7",
      ref: "FC-PAK-4407",
      customerId: "C-PAK-101",
      customerName: "Imran Qureshi",
      branch: "Pakistan",
      requestedAmount: createMoney("3000.00", "SAR"),
      paymentCurrency: "PKR",
      provisionalRate: "76.30",
      status: "Fully Delivered",
      deliveredAmount: createMoney("3000.00", "SAR"),
      reservedForFutureCommitment: createMoney("0.00", "SAR"),
      createdAt: "5 days ago",
      timeline: [
        tl("fc4407-1", "4 days ago", "Counter Teller (Pakistan)", "Fully Delivered", "Delivered SAR 3,000.00."),
      ],
    },

    // ================= UAE (6 items) =================
    {
      id: "fc-uae-1",
      ref: "FC-UAE-4101",
      customerId: "C-UAE-101",
      customerName: "Haji Abdullah Al-Mansoor",
      branch: "UAE",
      requestedAmount: createMoney("500000.00", "PKR"),
      paymentCurrency: "AED",
      provisionalRate: "0.0130",
      status: "Provisional Quote",
      deliveredAmount: createMoney("0.00", "PKR"),
      expectedSourcingDate: "2026-12-12",
      reservedForFutureCommitment: createMoney("0.00", "PKR"),
      createdAt: "Today 09:20",
      timeline: [
        tl("fc4101-1", "Today 09:20", "Counter Teller (UAE)", "Provisional Quote issued", "PKR 500,000.00 requested.", "Pending"),
      ],
    },
    {
      id: "fc-uae-2",
      ref: "FC-UAE-4102",
      customerId: "C-UAE-102",
      customerName: "Salman Enterprises LLC",
      branch: "UAE",
      requestedAmount: createMoney("20000.00", "SAR"),
      paymentCurrency: "AED",
      provisionalRate: "0.9790",
      status: "Confirmed Commitment (Sourcing In Progress)",
      deliveredAmount: createMoney("0.00", "SAR"),
      expectedSourcingDate: "2026-12-11",
      reservedForFutureCommitment: createMoney("0.00", "SAR"),
      createdAt: "Yesterday 14:00",
      timeline: [
        tl("fc4102-1", "Yesterday 14:00", "Branch Manager (UAE)", "Confirmed Commitment", "Sourcing SAR 20,000.00.", "Pending"),
      ],
    },
    {
      id: "fc-uae-3",
      ref: "FC-UAE-4103",
      customerId: "C-UAE-103",
      customerName: "Faisal Al-Qasimi",
      branch: "UAE",
      requestedAmount: createMoney("12000.00", "SAR"),
      paymentCurrency: "AED",
      provisionalRate: "0.9790",
      status: "Available for Delivery (ReservedForFutureCommitment)",
      deliveredAmount: createMoney("0.00", "SAR"),
      expectedSourcingDate: "Today",
      reservedForFutureCommitment: createMoney("12000.00", "SAR"),
      createdAt: "2 days ago",
      timeline: [
        tl("fc4103-1", "Today 08:30", "Branch Manager (UAE)", "Sourcing receipt confirmed", "SAR 12,000.00 reserved."),
      ],
    },
    {
      id: "fc-uae-4",
      ref: "FC-UAE-4104",
      customerId: "C-UAE-101",
      customerName: "Haji Abdullah Al-Mansoor",
      branch: "UAE",
      requestedAmount: createMoney("1000000.00", "PKR"),
      paymentCurrency: "AED",
      provisionalRate: "0.0130",
      status: "Partially Delivered",
      advance: {
        amount: createMoney("5000.00", "AED"),
        allocated: createMoney("2000.00", "AED"),
        refunded: createMoney("0.00", "AED"),
      },
      deliveredAmount: createMoney("400000.00", "PKR"),
      expectedSourcingDate: "2026-12-14",
      reservedForFutureCommitment: createMoney("300000.00", "PKR"),
      createdAt: "3 days ago",
      timeline: [
        tl("fc4104-1", "Yesterday", "Counter Teller (UAE)", "Delivered PKR 400,000.00", "Allocated AED 2,000.00 of advance."),
      ],
    },
    {
      id: "fc-uae-5",
      ref: "FC-UAE-4105",
      customerId: "C-UAE-104",
      customerName: "Noor Al-Fajr Est.",
      branch: "UAE",
      requestedAmount: createMoney("30000.00", "SAR"),
      paymentCurrency: "AED",
      provisionalRate: "0.9790",
      status: "Delayed",
      delayedReason: "Awaiting KSA branch cash dispatch",
      deliveredAmount: createMoney("0.00", "SAR"),
      expectedSourcingDate: "2026-12-15",
      reservedForFutureCommitment: createMoney("0.00", "SAR"),
      createdAt: "2 days ago",
      timeline: [
        tl("fc4105-1", "Today 09:00", "Branch Manager (UAE)", "Marked Delayed", "Awaiting KSA branch cash dispatch", "Delayed"),
      ],
    },
    {
      id: "fc-uae-6",
      ref: "FC-UAE-4106",
      customerId: "C-UAE-102",
      customerName: "Salman Enterprises LLC",
      branch: "UAE",
      requestedAmount: createMoney("400000.00", "PKR"),
      paymentCurrency: "AED",
      provisionalRate: "0.0130",
      status: "Cancelled & Refunded",
      advance: {
        amount: createMoney("1500.00", "AED"),
        allocated: createMoney("0.00", "AED"),
        refunded: createMoney("1500.00", "AED"),
      },
      deliveredAmount: createMoney("0.00", "PKR"),
      reservedForFutureCommitment: createMoney("0.00", "PKR"),
      createdAt: "4 days ago",
      timeline: [
        tl("fc4106-1", "3 days ago", "Branch Manager (UAE)", "Cancelled & Refunded", "Refunded AED 1,500.00 advance."),
      ],
    },

    // ================= KSA (6 items) =================
    {
      id: "fc-ksa-1",
      ref: "FC-KSA-4201",
      customerId: "C-KSA-101",
      customerName: "Abdulrahman Al-Saud",
      branch: "KSA",
      requestedAmount: createMoney("15000.00", "AED"),
      paymentCurrency: "SAR",
      provisionalRate: "1.0210",
      status: "Customer Request",
      deliveredAmount: createMoney("0.00", "AED"),
      expectedSourcingDate: "2026-12-13",
      reservedForFutureCommitment: createMoney("0.00", "AED"),
      createdAt: "Today 10:10",
      timeline: [
        tl("fc4201-1", "Today 10:10", "Counter Teller (KSA)", "Customer Request logged", "AED 15,000.00 requested.", "Pending"),
      ],
    },
    {
      id: "fc-ksa-2",
      ref: "FC-KSA-4202",
      customerId: "C-KSA-102",
      customerName: "Riyadh Horizon Trading",
      branch: "KSA",
      requestedAmount: createMoney("600000.00", "PKR"),
      paymentCurrency: "SAR",
      provisionalRate: "0.0131",
      status: "Confirmed Commitment (Sourcing In Progress)",
      deliveredAmount: createMoney("0.00", "PKR"),
      expectedSourcingDate: "2026-12-12",
      reservedForFutureCommitment: createMoney("0.00", "PKR"),
      createdAt: "Yesterday 15:00",
      timeline: [
        tl("fc4202-1", "Yesterday 15:00", "Branch Manager (KSA)", "Confirmed Commitment", "Sourcing PKR 600,000.00.", "Pending"),
      ],
    },
    {
      id: "fc-ksa-3",
      ref: "FC-KSA-4203",
      customerId: "C-KSA-101",
      customerName: "Abdulrahman Al-Saud",
      branch: "KSA",
      requestedAmount: createMoney("10000.00", "AED"),
      paymentCurrency: "SAR",
      provisionalRate: "1.0210",
      status: "Available for Delivery (ReservedForFutureCommitment)",
      deliveredAmount: createMoney("0.00", "AED"),
      expectedSourcingDate: "Today",
      reservedForFutureCommitment: createMoney("10000.00", "AED"),
      createdAt: "2 days ago",
      timeline: [
        tl("fc4203-1", "Today 09:00", "Branch Manager (KSA)", "Sourcing receipt confirmed", "AED 10,000.00 reserved."),
      ],
    },
    {
      id: "fc-ksa-4",
      ref: "FC-KSA-4204",
      customerId: "C-KSA-102",
      customerName: "Riyadh Horizon Trading",
      branch: "KSA",
      requestedAmount: createMoney("12000.00", "AED"),
      paymentCurrency: "SAR",
      provisionalRate: "1.0210",
      status: "Partially Delivered",
      advance: {
        amount: createMoney("4000.00", "SAR"),
        allocated: createMoney("1500.00", "SAR"),
        refunded: createMoney("0.00", "SAR"),
      },
      deliveredAmount: createMoney("5000.00", "AED"),
      expectedSourcingDate: "2026-12-14",
      reservedForFutureCommitment: createMoney("4000.00", "AED"),
      createdAt: "3 days ago",
      timeline: [
        tl("fc4204-1", "Yesterday", "Counter Teller (KSA)", "Delivered AED 5,000.00", "Allocated SAR 1,500.00 of advance."),
      ],
    },
    {
      id: "fc-ksa-5",
      ref: "FC-KSA-4205",
      customerId: "C-KSA-103",
      customerName: "Jeddah Maritime Co.",
      branch: "KSA",
      requestedAmount: createMoney("500000.00", "PKR"),
      paymentCurrency: "SAR",
      provisionalRate: "0.0131",
      status: "Delayed",
      delayedReason: "Correspondent courier rescheduled",
      deliveredAmount: createMoney("0.00", "PKR"),
      expectedSourcingDate: "2026-12-16",
      reservedForFutureCommitment: createMoney("0.00", "PKR"),
      createdAt: "2 days ago",
      timeline: [
        tl("fc4205-1", "Today 08:45", "Branch Manager (KSA)", "Marked Delayed", "Correspondent courier rescheduled", "Delayed"),
      ],
    },
    {
      id: "fc-ksa-6",
      ref: "FC-KSA-4206",
      customerId: "C-KSA-101",
      customerName: "Abdulrahman Al-Saud",
      branch: "KSA",
      requestedAmount: createMoney("8000.00", "AED"),
      paymentCurrency: "SAR",
      provisionalRate: "1.0210",
      status: "Cancelled & Refunded",
      advance: {
        amount: createMoney("2500.00", "SAR"),
        allocated: createMoney("0.00", "SAR"),
        refunded: createMoney("2500.00", "SAR"),
      },
      deliveredAmount: createMoney("0.00", "AED"),
      reservedForFutureCommitment: createMoney("0.00", "AED"),
      createdAt: "5 days ago",
      timeline: [
        tl("fc4206-1", "4 days ago", "Branch Manager (KSA)", "Cancelled & Refunded", "Refunded SAR 2,500.00 advance."),
      ],
    },
  ];
}

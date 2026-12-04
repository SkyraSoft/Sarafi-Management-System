import type { TimelineEvent } from "@/components/sarafi";
import type { BranchId } from "@/config/branches";
import { createMoney, type Money } from "@/lib/money";
import type { HawalaFundingSource } from "./hawalas";

export type RecallStatus =
  | "Requested"
  | "Pending HQ approval"
  | "Approved"
  | "Cancelled & Refunded"
  | "Partially Settled / Remainder Refunded"
  | "Rejected"
  | "Closed";

export interface RecallRecord {
  id: string;
  ref: string;
  hawalaRef: string;
  branch: BranchId;
  originBranch: BranchId;
  receivingBranch: BranchId;
  senderCustomerId: string;
  fundingSource: HawalaFundingSource;
  reason: string;
  requestedBy: string;
  recallType: "full" | "partial";
  amountAtStake: Money;
  exactSourceRefund: Money;
  rateUsed?: string;
  status: RecallStatus;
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

export function buildInitialRecalls(): RecallRecord[] {
  return [
    // ================= UAE (4 items) =================
    {
      id: "rc-uae-1",
      ref: "RC-UAE-401",
      hawalaRef: "HW-UAE-201",
      branch: "UAE",
      originBranch: "UAE",
      receivingBranch: "Pakistan",
      senderCustomerId: "C-UAE-101",
      fundingSource: "Sender's Katha pocket",
      reason: "Sender requested recall prior to beneficiary collection",
      requestedBy: "Counter Teller (UAE)",
      recallType: "full",
      amountAtStake: createMoney("770000.00", "PKR"),
      exactSourceRefund: createMoney("10000.00", "AED"),
      rateUsed: "77.00",
      status: "Pending HQ approval",
      createdAt: "Today 09:30",
      timeline: [
        tl("rc401-1", "Today 09:30", "Counter Teller (UAE)", "Cross-branch recall requested", "Escalated to Pending HQ approval.", "Pending"),
      ],
    },
    {
      id: "rc-uae-2",
      ref: "RC-UAE-402",
      hawalaRef: "HW-UAE-206",
      branch: "UAE",
      originBranch: "UAE",
      receivingBranch: "Pakistan",
      senderCustomerId: "C-UAE-102",
      fundingSource: "Sender's Katha pocket",
      reason: "Beneficiary collected partial; remaining tranche cancelled",
      requestedBy: "Branch Manager (UAE)",
      recallType: "partial",
      amountAtStake: createMoney("308000.00", "PKR"),
      exactSourceRefund: createMoney("4000.00", "AED"),
      rateUsed: "77.00",
      status: "Partially Settled / Remainder Refunded",
      createdAt: "Yesterday 16:00",
      timeline: [
        tl("rc402-1", "Yesterday 16:00", "Branch Manager (UAE)", "Partial recovery approved", "AED 4,000.00 returned at 77.00."),
      ],
    },
    {
      id: "rc-uae-3",
      ref: "RC-UAE-403",
      hawalaRef: "HW-UAE-195",
      branch: "UAE",
      originBranch: "UAE",
      receivingBranch: "KSA",
      senderCustomerId: "C-UAE-103",
      fundingSource: "Cash at Counter",
      reason: "Duplicate instruction flagged by sender",
      requestedBy: "Branch Manager (UAE)",
      recallType: "full",
      amountAtStake: createMoney("5105.00", "SAR"),
      exactSourceRefund: createMoney("5000.00", "AED"),
      rateUsed: "1.0210",
      status: "Cancelled & Refunded",
      createdAt: "2 days ago",
      timeline: [
        tl("rc403-1", "2 days ago", "HQ Admin", "HQ decision (simulated) — Approved", "Cash refund recorded."),
      ],
    },
    {
      id: "rc-uae-4",
      ref: "RC-UAE-404",
      hawalaRef: "HW-UAE-190",
      branch: "UAE",
      originBranch: "UAE",
      receivingBranch: "Pakistan",
      senderCustomerId: "C-UAE-101",
      fundingSource: "Sender's Katha pocket",
      reason: "Beneficiary had already collected in full",
      requestedBy: "Counter Teller (UAE)",
      recallType: "full",
      amountAtStake: createMoney("154000.00", "PKR"),
      exactSourceRefund: createMoney("2000.00", "AED"),
      rateUsed: "77.00",
      status: "Rejected",
      createdAt: "3 days ago",
      timeline: [
        tl("rc404-1", "3 days ago", "HQ Admin", "Rejected — already paid", "Payout completed prior to freeze.", "Rejected"),
      ],
    },

    // ================= PAKISTAN (4 items) =================
    {
      id: "rc-pak-1",
      ref: "RC-PAK-501",
      hawalaRef: "HW-PAK-301",
      branch: "Pakistan",
      originBranch: "Pakistan",
      receivingBranch: "UAE",
      senderCustomerId: "C-PAK-101",
      fundingSource: "Sender's Katha pocket",
      reason: "Sender changed destination to KSA",
      requestedBy: "Branch Manager (Pakistan)",
      recallType: "full",
      amountAtStake: createMoney("12987.01", "AED"),
      exactSourceRefund: createMoney("1000000.00", "PKR"),
      rateUsed: "0.012987",
      status: "Pending HQ approval",
      createdAt: "Today 10:20",
      timeline: [
        tl("rc501-1", "Today 10:20", "Branch Manager (Pakistan)", "Cross-branch recall requested", "Awaiting HQ approval.", "Pending"),
      ],
    },
    {
      id: "rc-pak-2",
      ref: "RC-PAK-502",
      hawalaRef: "HW-PAK-304",
      branch: "Pakistan",
      originBranch: "Pakistan",
      receivingBranch: "KSA",
      senderCustomerId: "C-PAK-102",
      fundingSource: "Sender's Katha pocket",
      reason: "Partial uncollected remainder recovered",
      requestedBy: "Branch Manager (Pakistan)",
      recallType: "partial",
      amountAtStake: createMoney("3930.00", "SAR"),
      exactSourceRefund: createMoney("300000.00", "PKR"),
      rateUsed: "0.0131",
      status: "Partially Settled / Remainder Refunded",
      createdAt: "Yesterday 15:10",
      timeline: [
        tl("rc502-1", "Yesterday 15:10", "HQ Admin", "Partial recovery completed", "PKR 300,000.00 restored."),
      ],
    },
    {
      id: "rc-pak-3",
      ref: "RC-PAK-503",
      hawalaRef: "HW-PAK-299",
      branch: "Pakistan",
      originBranch: "Pakistan",
      receivingBranch: "UAE",
      senderCustomerId: "C-PAK-103",
      fundingSource: "Cash at Counter",
      reason: "Sender cancelled travel",
      requestedBy: "Counter Teller (Pakistan)",
      recallType: "full",
      amountAtStake: createMoney("6493.51", "AED"),
      exactSourceRefund: createMoney("500000.00", "PKR"),
      rateUsed: "0.012987",
      status: "Closed",
      createdAt: "3 days ago",
      timeline: [
        tl("rc503-1", "3 days ago", "Branch Manager (Pakistan)", "Closed after cash refund", "Contra entry posted."),
      ],
    },
    {
      id: "rc-pak-4",
      ref: "RC-PAK-504",
      hawalaRef: "HW-PAK-298",
      branch: "Pakistan",
      originBranch: "Pakistan",
      receivingBranch: "UAE",
      senderCustomerId: "C-PAK-101",
      fundingSource: "Sender's Katha pocket",
      reason: "Hold lifted after beneficiary ID verified",
      requestedBy: "Counter Teller (Pakistan)",
      recallType: "full",
      amountAtStake: createMoney("3896.10", "AED"),
      exactSourceRefund: createMoney("300000.00", "PKR"),
      rateUsed: "0.012987",
      status: "Requested",
      createdAt: "Today 08:45",
      timeline: [
        tl("rc504-1", "Today 08:45", "Counter Teller (Pakistan)", "Recall logged", "Pending receiving branch freeze check.", "Pending"),
      ],
    },

    // ================= KSA (4 items) =================
    {
      id: "rc-ksa-1",
      ref: "RC-KSA-601",
      hawalaRef: "HW-KSA-401",
      branch: "KSA",
      originBranch: "KSA",
      receivingBranch: "Pakistan",
      senderCustomerId: "C-KSA-101",
      fundingSource: "Sender's Katha pocket",
      reason: "Beneficiary unable to visit counter",
      requestedBy: "Branch Manager (KSA)",
      recallType: "full",
      amountAtStake: createMoney("763000.00", "PKR"),
      exactSourceRefund: createMoney("10000.00", "SAR"),
      rateUsed: "76.30",
      status: "Pending HQ approval",
      createdAt: "Today 11:00",
      timeline: [
        tl("rc601-1", "Today 11:00", "Branch Manager (KSA)", "Cross-branch recall submitted", "Pending HQ approval.", "Pending"),
      ],
    },
    {
      id: "rc-ksa-2",
      ref: "RC-KSA-602",
      hawalaRef: "HW-KSA-398",
      branch: "KSA",
      originBranch: "KSA",
      receivingBranch: "UAE",
      senderCustomerId: "C-KSA-102",
      fundingSource: "Sender's Katha pocket",
      reason: "Partial recovery of unpaid tranche",
      requestedBy: "Branch Manager (KSA)",
      recallType: "partial",
      amountAtStake: createMoney("4895.00", "AED"),
      exactSourceRefund: createMoney("5000.00", "SAR"),
      rateUsed: "0.9790",
      status: "Partially Settled / Remainder Refunded",
      createdAt: "Yesterday 14:15",
      timeline: [
        tl("rc602-1", "Yesterday 14:15", "HQ Admin", "Partial recovery settled", "SAR 5,000.00 returned to Available."),
      ],
    },
    {
      id: "rc-ksa-3",
      ref: "RC-KSA-603",
      hawalaRef: "HW-KSA-395",
      branch: "KSA",
      originBranch: "KSA",
      receivingBranch: "Pakistan",
      senderCustomerId: "C-KSA-101",
      fundingSource: "Cash at Counter",
      reason: "Sender cancelled remittance",
      requestedBy: "Branch Manager (KSA)",
      recallType: "full",
      amountAtStake: createMoney("381500.00", "PKR"),
      exactSourceRefund: createMoney("5000.00", "SAR"),
      rateUsed: "76.30",
      status: "Approved",
      createdAt: "2 days ago",
      timeline: [
        tl("rc603-1", "2 days ago", "HQ Admin", "Approved for refund", "Ready for cash payout."),
      ],
    },
    {
      id: "rc-ksa-4",
      ref: "RC-KSA-604",
      hawalaRef: "HW-KSA-390",
      branch: "KSA",
      originBranch: "KSA",
      receivingBranch: "Pakistan",
      senderCustomerId: "C-KSA-102",
      fundingSource: "Sender's Katha pocket",
      reason: "Closed after full settlement",
      requestedBy: "Counter Teller (KSA)",
      recallType: "full",
      amountAtStake: createMoney("228900.00", "PKR"),
      exactSourceRefund: createMoney("3000.00", "SAR"),
      rateUsed: "76.30",
      status: "Closed",
      createdAt: "4 days ago",
      timeline: [
        tl("rc604-1", "4 days ago", "Branch Manager (KSA)", "Closed", "Completed."),
      ],
    },
  ];
}

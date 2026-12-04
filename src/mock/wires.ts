import type { TimelineEvent } from "@/components/sarafi";
import type { BranchId } from "@/config/branches";
import { createMoney, type Money } from "@/lib/money";

export type WireStatus =
  | "Pending Wire Dispatch"
  | "Dispatched"
  | "Statement Matched"
  | "Returned by Bank — Action Required"
  | "Re-sent"
  | "Refunded to Customer";

export const WIRE_STATUSES: WireStatus[] = [
  "Pending Wire Dispatch",
  "Dispatched",
  "Statement Matched",
  "Returned by Bank — Action Required",
  "Re-sent",
  "Refunded to Customer",
];

export interface WireDispatchItem {
  id: string;
  hawalaRef: string | null;
  branch: BranchId;
  beneficiary: string;
  iban: string;
  amount: Money;
  status: WireStatus;
  manualBankRef?: string;
  bankAccountId?: string;
  bankName?: string;
  bankFee?: Money;
  dispatchedAt?: string;
  statementMatchedAt?: string;
  bounceReason?: string;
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

export function buildInitialWires(): WireDispatchItem[] {
  return [
    // ================= PAKISTAN (6 items covering all 6 statuses) =================
    {
      id: "WR-1001",
      hawalaRef: "HW-UAE-209",
      branch: "Pakistan",
      beneficiary: "Tariq Mehmood",
      iban: "PK36MEZN0002810104556789",
      amount: createMoney("1200000.00", "PKR"),
      status: "Pending Wire Dispatch",
      createdAt: "Today 10:15",
      timeline: [
        tl(
          "wr1001-1",
          "Today 10:15",
          "Counter Teller (Pakistan)",
          "Queued for manual IBFT wire",
          "Hybrid cash slice paid; bank slice PKR 1,200,000.00 awaiting dispatch.",
          "Pending",
        ),
      ],
    },
    {
      id: "WR-1002",
      hawalaRef: "HW-UAE-210",
      branch: "Pakistan",
      beneficiary: "Sajid Hussain",
      iban: "PK44HABB0001920088112233",
      amount: createMoney("850000.00", "PKR"),
      status: "Dispatched",
      manualBankRef: "IBFT-MZN-99412",
      bankAccountId: "b-1",
      bankName: "Branch Bank Account 1",
      bankFee: createMoney("150.00", "PKR"),
      dispatchedAt: "Today 11:05",
      createdAt: "Today 09:40",
      timeline: [
        tl("wr1002-1", "Today 09:40", "Counter Teller (Pakistan)", "Queued for IBFT", "PKR 850,000.00"),
        tl(
          "wr1002-2",
          "Today 11:05",
          "Branch Manager (Pakistan)",
          "Dispatched manually",
          "Bank: Branch Bank Account 1 · Ref: IBFT-MZN-99412 · Bank fee: PKR 150.00 (branch cost)",
        ),
      ],
    },
    {
      id: "WR-1003",
      hawalaRef: "HW-KSA-305",
      branch: "Pakistan",
      beneficiary: "Nadia Farooq",
      iban: "PK71UNIL0109000221144556",
      amount: createMoney("420000.00", "PKR"),
      status: "Statement Matched",
      manualBankRef: "IBFT-HBL-77103",
      bankAccountId: "b-2",
      bankName: "Branch Bank Account 2",
      bankFee: createMoney("0.00", "PKR"),
      dispatchedAt: "Yesterday 14:20",
      statementMatchedAt: "Yesterday 17:10",
      createdAt: "Yesterday 13:50",
      timeline: [
        tl("wr1003-1", "Yesterday 14:20", "Branch Manager (Pakistan)", "Dispatched manually", "Ref: IBFT-HBL-77103"),
        tl("wr1003-2", "Yesterday 17:10", "Branch Manager (Pakistan)", "Statement matched", "Confirmed on bank statement."),
      ],
    },
    {
      id: "WR-1004",
      hawalaRef: "HW-UAE-204",
      branch: "Pakistan",
      beneficiary: "Bilal Qureshi",
      iban: "PK12BAHL0004411223344551",
      amount: createMoney("600000.00", "PKR"),
      status: "Returned by Bank — Action Required",
      manualBankRef: "IBFT-MZN-88301",
      bankAccountId: "b-1",
      bankName: "Branch Bank Account 1",
      bankFee: createMoney("300.00", "PKR"),
      dispatchedAt: "Yesterday 15:00",
      bounceReason: "Invalid beneficiary IBAN",
      createdAt: "Yesterday 14:30",
      timeline: [
        tl("wr1004-1", "Yesterday 15:00", "Branch Manager (Pakistan)", "Dispatched manually", "Ref: IBFT-MZN-88301"),
        tl(
          "wr1004-2",
          "Today 09:15",
          "Branch Manager (Pakistan)",
          "Returned by bank",
          "Reason: Invalid beneficiary IBAN",
          "Returned by Bank — Action Required",
        ),
      ],
    },
    {
      id: "WR-1005",
      hawalaRef: null,
      branch: "Pakistan",
      beneficiary: "Lahore Textile Supply Co.",
      iban: "PK88ALFH0003100998877665",
      amount: createMoney("350000.00", "PKR"),
      status: "Re-sent",
      manualBankRef: "IBFT-MZN-80019",
      bankAccountId: "b-1",
      bankName: "Branch Bank Account 1",
      bankFee: createMoney("100.00", "PKR"),
      dispatchedAt: "2 days ago",
      bounceReason: "Account dormant — re-sent to updated IBAN",
      createdAt: "2 days ago",
      timeline: [
        tl("wr1005-1", "2 days ago", "Branch Manager (Pakistan)", "Bounced and re-sent", "Replacement wire queued."),
      ],
    },
    {
      id: "WR-1006",
      hawalaRef: null,
      branch: "Pakistan",
      beneficiary: "Zainab Enterprises",
      iban: "PK22MCIB0001122334455667",
      amount: createMoney("180000.00", "PKR"),
      status: "Refunded to Customer",
      manualBankRef: "IBFT-HBL-65201",
      bankAccountId: "b-2",
      bankName: "Branch Bank Account 2",
      bankFee: createMoney("0.00", "PKR"),
      dispatchedAt: "3 days ago",
      bounceReason: "Beneficiary account closed — refunded to customer",
      createdAt: "3 days ago",
      timeline: [
        tl("wr1006-1", "3 days ago", "Branch Manager (Pakistan)", "Refunded to customer", "Contra entry posted."),
      ],
    },

    // ================= UAE (6 items covering all 6 statuses) =================
    {
      id: "WR-2001",
      hawalaRef: "HW-PAK-302",
      branch: "UAE",
      beneficiary: "Rashid Al Maktoum Trading",
      iban: "AE070331234567890123456",
      amount: createMoney("18500.00", "AED"),
      status: "Pending Wire Dispatch",
      createdAt: "Today 09:55",
      timeline: [
        tl("wr2001-1", "Today 09:55", "Counter Teller (UAE)", "Queued for manual AED wire", "AED 18,500.00", "Pending"),
      ],
    },
    {
      id: "WR-2002",
      hawalaRef: null,
      branch: "UAE",
      beneficiary: "Al-Futtaim Logistics",
      iban: "AE410260001015544332211",
      amount: createMoney("42000.00", "AED"),
      status: "Dispatched",
      manualBankRef: "ENBD-WT-55821",
      bankAccountId: "b-1",
      bankName: "Branch Bank Account 1",
      bankFee: createMoney("25.00", "AED"),
      dispatchedAt: "Today 11:20",
      createdAt: "Today 10:30",
      timeline: [
        tl("wr2002-1", "Today 11:20", "Branch Manager (UAE)", "Dispatched manually", "Ref: ENBD-WT-55821 · Fee: AED 25.00"),
      ],
    },
    {
      id: "WR-2003",
      hawalaRef: "HW-KSA-308",
      branch: "UAE",
      beneficiary: "Mariam Al Suwaidi",
      iban: "AE890440000011223344556",
      amount: createMoney("12000.00", "AED"),
      status: "Statement Matched",
      manualBankRef: "ADCB-WT-33109",
      bankAccountId: "b-2",
      bankName: "Branch Bank Account 2",
      bankFee: createMoney("0.00", "AED"),
      dispatchedAt: "Yesterday 16:00",
      statementMatchedAt: "Yesterday 18:30",
      createdAt: "Yesterday 15:15",
      timeline: [
        tl("wr2003-1", "Yesterday 18:30", "Branch Manager (UAE)", "Statement matched", "Ref: ADCB-WT-33109"),
      ],
    },
    {
      id: "WR-2004",
      hawalaRef: null,
      branch: "UAE",
      beneficiary: "Deira Gold & Bullion",
      iban: "AE190330001234500009988",
      amount: createMoney("25000.00", "AED"),
      status: "Returned by Bank — Action Required",
      manualBankRef: "ENBD-WT-44120",
      bankAccountId: "b-1",
      bankName: "Branch Bank Account 1",
      bankFee: createMoney("35.00", "AED"),
      dispatchedAt: "Yesterday 12:10",
      bounceReason: "Beneficiary name mismatch on IBAN",
      createdAt: "Yesterday 11:40",
      timeline: [
        tl("wr2004-1", "Today 08:50", "Branch Manager (UAE)", "Returned by bank", "Beneficiary name mismatch", "Returned by Bank — Action Required"),
      ],
    },
    {
      id: "WR-2005",
      hawalaRef: "HW-PAK-309",
      branch: "UAE",
      beneficiary: "Khalid Al Dhaheri",
      iban: "AE650260009988776655443",
      amount: createMoney("9500.00", "AED"),
      status: "Re-sent",
      manualBankRef: "ENBD-WT-41002",
      bankAccountId: "b-1",
      bankName: "Branch Bank Account 1",
      bankFee: createMoney("15.00", "AED"),
      dispatchedAt: "2 days ago",
      bounceReason: "Corrected IBAN provided by sender",
      createdAt: "2 days ago",
      timeline: [tl("wr2005-1", "2 days ago", "Branch Manager (UAE)", "Re-sent with new IBAN", "Replacement queued.")],
    },
    {
      id: "WR-2006",
      hawalaRef: null,
      branch: "UAE",
      beneficiary: "Jebel Ali Freight LLC",
      iban: "AE330440007766554433221",
      amount: createMoney("14200.00", "AED"),
      status: "Refunded to Customer",
      manualBankRef: "ADCB-WT-29011",
      bankAccountId: "b-2",
      bankName: "Branch Bank Account 2",
      bankFee: createMoney("0.00", "AED"),
      dispatchedAt: "3 days ago",
      bounceReason: "Sender requested refund after bank rejection",
      createdAt: "3 days ago",
      timeline: [tl("wr2006-1", "3 days ago", "Branch Manager (UAE)", "Refunded to customer", "Contra entry posted.")],
    },

    // ================= KSA (6 items covering all 6 statuses) =================
    {
      id: "WR-3001",
      hawalaRef: "HW-UAE-211",
      branch: "KSA",
      beneficiary: "Faisal Al Qahtani",
      iban: "SA0380000000608010167519",
      amount: createMoney("24000.00", "SAR"),
      status: "Pending Wire Dispatch",
      createdAt: "Today 10:05",
      timeline: [
        tl("wr3001-1", "Today 10:05", "Counter Teller (KSA)", "Queued for manual SAR wire", "SAR 24,000.00", "Pending"),
      ],
    },
    {
      id: "WR-3002",
      hawalaRef: null,
      branch: "KSA",
      beneficiary: "Riyadh Dates & Trading",
      iban: "SA4410000011223344556677",
      amount: createMoney("38500.00", "SAR"),
      status: "Dispatched",
      manualBankRef: "SARIE-RJ-71204",
      bankAccountId: "b-1",
      bankName: "Branch Bank Account 1",
      bankFee: createMoney("10.00", "SAR"),
      dispatchedAt: "Today 11:30",
      createdAt: "Today 10:45",
      timeline: [
        tl("wr3002-1", "Today 11:30", "Branch Manager (KSA)", "Dispatched manually", "Ref: SARIE-RJ-71204 · Fee: SAR 10.00"),
      ],
    },
    {
      id: "WR-3003",
      hawalaRef: "HW-PAK-312",
      branch: "KSA",
      beneficiary: "Noura Al Otaibi",
      iban: "SA9120000000554433221100",
      amount: createMoney("15000.00", "SAR"),
      status: "Statement Matched",
      manualBankRef: "SARIE-SNB-60812",
      bankAccountId: "b-2",
      bankName: "Branch Bank Account 2",
      bankFee: createMoney("0.00", "SAR"),
      dispatchedAt: "Yesterday 15:10",
      statementMatchedAt: "Yesterday 17:45",
      createdAt: "Yesterday 14:40",
      timeline: [
        tl("wr3003-1", "Yesterday 17:45", "Branch Manager (KSA)", "Statement matched", "Ref: SARIE-SNB-60812"),
      ],
    },
    {
      id: "WR-3004",
      hawalaRef: null,
      branch: "KSA",
      beneficiary: "Jeddah Medical Supplies",
      iban: "SA5580000000998877665544",
      amount: createMoney("19500.00", "SAR"),
      status: "Returned by Bank — Action Required",
      manualBankRef: "SARIE-RJ-55019",
      bankAccountId: "b-1",
      bankName: "Branch Bank Account 1",
      bankFee: createMoney("15.00", "SAR"),
      dispatchedAt: "Yesterday 13:00",
      bounceReason: "Invalid IBAN check digit",
      createdAt: "Yesterday 12:30",
      timeline: [
        tl("wr3004-1", "Today 09:05", "Branch Manager (KSA)", "Returned by bank", "Invalid IBAN check digit", "Returned by Bank — Action Required"),
      ],
    },
    {
      id: "WR-3005",
      hawalaRef: "HW-UAE-212",
      branch: "KSA",
      beneficiary: "Sultan Al Harbi",
      iban: "SA7710000000334455667788",
      amount: createMoney("11000.00", "SAR"),
      status: "Re-sent",
      manualBankRef: "SARIE-RJ-49901",
      bankAccountId: "b-1",
      bankName: "Branch Bank Account 1",
      bankFee: createMoney("7.50", "SAR"),
      dispatchedAt: "2 days ago",
      bounceReason: "Re-sent to updated beneficiary IBAN",
      createdAt: "2 days ago",
      timeline: [tl("wr3005-1", "2 days ago", "Branch Manager (KSA)", "Re-sent", "Replacement queued.")],
    },
    {
      id: "WR-3006",
      hawalaRef: null,
      branch: "KSA",
      beneficiary: "Dammam Steel Co.",
      iban: "SA1220000000665544332211",
      amount: createMoney("22000.00", "SAR"),
      status: "Refunded to Customer",
      manualBankRef: "SARIE-SNB-41100",
      bankAccountId: "b-2",
      bankName: "Branch Bank Account 2",
      bankFee: createMoney("0.00", "SAR"),
      dispatchedAt: "3 days ago",
      bounceReason: "Beneficiary bank rejected wire — refunded",
      createdAt: "3 days ago",
      timeline: [tl("wr3006-1", "3 days ago", "Branch Manager (KSA)", "Refunded to customer", "Contra entry posted.")],
    },
  ];
}

import type { BranchId } from "@/config/branches";
import { createMoney, type Money } from "@/lib/money";
import { getBranchTodayIso, offsetDateIso } from "./loans";

export type ChitTransmissionStatus = "Pending transmission" | "Transmitted";

export interface OutboundChitMeta {
  hawalaRef: string;
  transmissionStatus: ChitTransmissionStatus;
  transmittedAt?: string;
  transmittedBy?: string;
  channel?: "Fax" | "Encrypted Courier";
}

export type InboundScanStatus = "Unlinked" | "Linked";

export interface InboundFaxScan {
  id: string;
  branchId: BranchId;
  receivedAt: string;
  senderBranch: BranchId;
  statedRef: string;
  statedAmount: Money;
  fileName: string;
  status: InboundScanStatus;
  linkedHawalaRef?: string;
  linkedAt?: string;
  linkedBy?: string;
}

export function buildInitialOutboundChitMeta(): Record<string, OutboundChitMeta> {
  const uaeToday = getBranchTodayIso("UAE");
  const pakToday = getBranchTodayIso("Pakistan");
  const ksaToday = getBranchTodayIso("KSA");

  return {
    "HWL-201": {
      hawalaRef: "HWL-201",
      transmissionStatus: "Transmitted",
      transmittedAt: `${uaeToday} 09:30`,
      transmittedBy: "Counter Teller",
      channel: "Fax",
    },
    "HWL-202": {
      hawalaRef: "HWL-202",
      transmissionStatus: "Transmitted",
      transmittedAt: `${ksaToday} 10:15`,
      transmittedBy: "Branch Manager",
      channel: "Encrypted Courier",
    },
    "HWL-301": {
      hawalaRef: "HWL-301",
      transmissionStatus: "Transmitted",
      transmittedAt: `${pakToday} 08:45`,
      transmittedBy: "Counter Teller",
      channel: "Fax",
    },
    "HWL-401": {
      hawalaRef: "HWL-401",
      transmissionStatus: "Transmitted",
      transmittedAt: `${uaeToday} 11:05`,
      transmittedBy: "Counter Teller",
      channel: "Fax",
    },
  };
}

function seedBranchScans(branchId: BranchId): InboundFaxScan[] {
  const today = getBranchTodayIso(branchId);
  const d1 = offsetDateIso(branchId, -1);
  const d2 = offsetDateIso(branchId, -2);

  if (branchId === "UAE") {
    return [
      {
        id: "FAX-UAE-001",
        branchId: "UAE",
        receivedAt: `${today} 09:20`,
        senderBranch: "Pakistan",
        statedRef: "HWL-301",
        statedAmount: createMoney("12000.00", "AED"),
        fileName: "chit-pak-301.pdf",
        status: "Unlinked",
      },
      {
        id: "FAX-UAE-002",
        branchId: "UAE",
        receivedAt: `${today} 10:40`,
        senderBranch: "KSA",
        statedRef: "HWL-302",
        statedAmount: createMoney("9800.00", "AED"),
        fileName: "chit-ksa-302.jpg",
        status: "Unlinked",
      },
      {
        id: "FAX-UAE-003",
        branchId: "UAE",
        receivedAt: `${d1} 14:15`,
        senderBranch: "Pakistan",
        statedRef: "HWL-303",
        statedAmount: createMoney("12800.00", "AED"),
        fileName: "chit-pak-303.pdf",
        status: "Linked",
        linkedHawalaRef: "HWL-303",
        linkedAt: `${d1} 14:30`,
        linkedBy: "Counter Teller",
      },
      {
        id: "FAX-UAE-004",
        branchId: "UAE",
        receivedAt: `${d1} 16:05`,
        senderBranch: "KSA",
        statedRef: "HWL-304",
        statedAmount: createMoney("4890.00", "AED"),
        fileName: "chit-ksa-304.pdf",
        status: "Linked",
        linkedHawalaRef: "HWL-304",
        linkedAt: `${d1} 16:12`,
        linkedBy: "Branch Manager",
      },
      {
        id: "FAX-UAE-005",
        branchId: "UAE",
        receivedAt: `${d2} 11:50`,
        senderBranch: "Pakistan",
        statedRef: "HWL-305",
        statedAmount: createMoney("6400.00", "AED"),
        fileName: "chit-pak-305.jpg",
        status: "Linked",
        linkedHawalaRef: "HWL-305",
        linkedAt: `${d2} 12:00`,
        linkedBy: "Counter Teller",
      },
    ];
  }

  if (branchId === "Pakistan") {
    return [
      {
        id: "FAX-PAK-001",
        branchId: "Pakistan",
        receivedAt: `${today} 09:10`,
        senderBranch: "UAE",
        statedRef: "HWL-201",
        statedAmount: createMoney("770000.00", "PKR"),
        fileName: "chit-uae-201.pdf",
        status: "Unlinked",
      },
      {
        id: "FAX-PAK-002",
        branchId: "Pakistan",
        receivedAt: `${today} 10:25`,
        senderBranch: "KSA",
        statedRef: "HWL-202",
        statedAmount: createMoney("755000.00", "PKR"),
        fileName: "chit-ksa-202.jpg",
        status: "Unlinked",
      },
      {
        id: "FAX-PAK-003",
        branchId: "Pakistan",
        receivedAt: `${d1} 13:45`,
        senderBranch: "UAE",
        statedRef: "HWL-203",
        statedAmount: createMoney("400000.00", "PKR"),
        fileName: "chit-uae-203.pdf",
        status: "Linked",
        linkedHawalaRef: "HWL-203",
        linkedAt: `${d1} 13:55`,
        linkedBy: "Counter Teller",
      },
      {
        id: "FAX-PAK-004",
        branchId: "Pakistan",
        receivedAt: `${d1} 15:20`,
        senderBranch: "UAE",
        statedRef: "HWL-204",
        statedAmount: createMoney("385000.00", "PKR"),
        fileName: "chit-uae-204.pdf",
        status: "Linked",
        linkedHawalaRef: "HWL-204",
        linkedAt: `${d1} 15:30`,
        linkedBy: "Branch Manager",
      },
      {
        id: "FAX-PAK-005",
        branchId: "Pakistan",
        receivedAt: `${d2} 12:10`,
        senderBranch: "KSA",
        statedRef: "HWL-205",
        statedAmount: createMoney("301600.00", "PKR"),
        fileName: "chit-ksa-205.jpg",
        status: "Linked",
        linkedHawalaRef: "HWL-205",
        linkedAt: `${d2} 12:25`,
        linkedBy: "Counter Teller",
      },
    ];
  }

  return [
    {
      id: "FAX-KSA-001",
      branchId: "KSA",
      receivedAt: `${today} 09:35`,
      senderBranch: "UAE",
      statedRef: "HWL-401",
      statedAmount: createMoney("15315.00", "SAR"),
      fileName: "chit-uae-401.pdf",
      status: "Unlinked",
    },
    {
      id: "FAX-KSA-002",
      branchId: "KSA",
      receivedAt: `${today} 11:15`,
      senderBranch: "Pakistan",
      statedRef: "HWL-402",
      statedAmount: createMoney("8050.00", "SAR"),
      fileName: "chit-pak-402.jpg",
      status: "Unlinked",
    },
    {
      id: "FAX-KSA-003",
      branchId: "KSA",
      receivedAt: `${d1} 14:40`,
      senderBranch: "UAE",
      statedRef: "HWL-403",
      statedAmount: createMoney("10210.00", "SAR"),
      fileName: "chit-uae-403.pdf",
      status: "Linked",
      linkedHawalaRef: "HWL-403",
      linkedAt: `${d1} 14:50`,
      linkedBy: "Counter Teller",
    },
    {
      id: "FAX-KSA-004",
      branchId: "KSA",
      receivedAt: `${d1} 16:30`,
      senderBranch: "UAE",
      statedRef: "HWL-404",
      statedAmount: createMoney("6000.00", "SAR"),
      fileName: "chit-uae-404.pdf",
      status: "Linked",
      linkedHawalaRef: "HWL-404",
      linkedAt: `${d1} 16:40`,
      linkedBy: "Branch Manager",
    },
    {
      id: "FAX-KSA-005",
      branchId: "KSA",
      receivedAt: `${d2} 10:55`,
      senderBranch: "Pakistan",
      statedRef: "HWL-405",
      statedAmount: createMoney("7860.00", "SAR"),
      fileName: "chit-pak-405.jpg",
      status: "Linked",
      linkedHawalaRef: "HWL-405",
      linkedAt: `${d2} 11:05`,
      linkedBy: "Counter Teller",
    },
  ];
}

export function buildInitialInboundScans(): InboundFaxScan[] {
  return [
    ...seedBranchScans("UAE"),
    ...seedBranchScans("Pakistan"),
    ...seedBranchScans("KSA"),
  ];
}

import type { BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { createMoney, type Money } from "@/lib/money";

export type BranchPair = "UAE-Pakistan" | "UAE-KSA" | "KSA-Pakistan";

export interface InterLocationPosition {
  id: string;
  pair: BranchPair;
  fromBranch: BranchId;
  toBranch: BranchId;
  currency: CurrencyCode;
  outstandingAmount: Money;
  basisNote: string;
}

export interface SettlementTrancheRecord {
  id: string;
  ref: string;
  pair: BranchPair;
  fromBranch: BranchId;
  toBranch: BranchId;
  currency: CurrencyCode;
  amount: Money;
  method: "Internal Bank Wire" | "Physical Treasury CIT";
  bankRef?: string;
  status: "Pending Inter-Location Settlement" | "Settled";
  recordedBy: string;
  recordedAt: string;
}

export interface DamagedRetailPolicyRecord {
  id: string;
  ref: string;
  branch: BranchId;
  currency: CurrencyCode;
  faceAmount: Money;
  carryingAmount: Money;
  policyMode:
    | "Bank Redemption"
    | "Retail Pack Blending (Disclose)"
    | "Retail Pack Blending (Blend without retail disclosure)";
  notes: string;
  approvedBy: string;
  approvedAt: string;
}

export interface Source1WacPool {
  currency: CurrencyCode;
  quantity: Money;
  totalCostBasis: Money;
  costCurrency: CurrencyCode;
  movingWac: string;
  wacUnitLabel: string;
  wacFormulaMode: "qty_over_cost" | "cost_over_qty";
  lastUpdated: string;
}

export interface CurrencyAcquisitionRecord {
  id: string;
  ref: string;
  currency: CurrencyCode;
  acquiredAmount: Money;
  paidAmount: Money;
  costCurrency: CurrencyCode;
  executionRate: string;
  resultingWac: string;
  supplier: string;
  recordedBy: string;
  recordedAt: string;
}

export interface Source2ExposureRecord {
  id: string;
  ref: string;
  pair: "AED/PKR" | "AED/SAR" | "SAR/PKR";
  marginCurrency: CurrencyCode;
  utilizedAmount: Money;
  replenishmentConsideration: Money;
  status: "Provisional" | "Realized" | "Adverse";
  replenishmentCost?: Money;
  economicOutcome?: Money;
  settledBy?: string;
  settledAt?: string;
}

export interface UnrealizedValuationRecord {
  id: string;
  ref: string;
  currency: CurrencyCode;
  pairLabel: string;
  marginCurrency: CurrencyCode;
  poolQuantity: Money;
  carryingWac: string;
  closingRate: string;
  unrealizedAdjustment: Money;
  od11Note: string;
  postedBy: string;
  postedAt: string;
}

export interface PartnerOfficeRecord {
  id: string;
  code: string;
  name: string;
  region: BranchId;
  city: string;
  settlementCurrency: CurrencyCode;
  contactEmail: string;
  status: "Active" | "On Hold";
}

export interface PartnerStatementLine {
  id: string;
  partnerId: string;
  partnerName: string;
  region: BranchId;
  statementRef: string;
  date: string;
  linkedInternalRef: string;
  partnerAmount: Money;
  internalAmount: Money | null;
  status: "Matched" | "Pending Match" | "Discrepancy";
  discrepancyNote?: string;
  resolutionReason?: string;
  resolvedBy?: string;
}

export const INITIAL_INTER_LOCATION_POSITIONS: InterLocationPosition[] = [
  {
    id: "ils-pos-1",
    pair: "UAE-Pakistan",
    fromBranch: "UAE",
    toBranch: "Pakistan",
    currency: "AED",
    outstandingAmount: createMoney("100000.00", "AED"),
    basisNote: "UAE owes Pakistan for inbound AED-funded hawala payouts (Case 53 seeded).",
  },
  {
    id: "ils-pos-2",
    pair: "UAE-KSA",
    fromBranch: "UAE",
    toBranch: "KSA",
    currency: "SAR",
    outstandingAmount: createMoney("40000.00", "SAR"),
    basisNote: "UAE owes KSA for inbound SAR payouts (Case 53 seeded).",
  },
  {
    id: "ils-pos-3",
    pair: "KSA-Pakistan",
    fromBranch: "KSA",
    toBranch: "Pakistan",
    currency: "PKR",
    outstandingAmount: createMoney("1500000.00", "PKR"),
    basisNote: "KSA owes Pakistan for inbound PKR payouts (Case 53 seeded).",
  },
];

export const INITIAL_SETTLEMENT_TRANCHES: SettlementTrancheRecord[] = [
  {
    id: "set-tr-101",
    ref: "SET-UAEPK-101",
    pair: "UAE-Pakistan",
    fromBranch: "UAE",
    toBranch: "Pakistan",
    currency: "AED",
    amount: createMoney("25000.00", "AED"),
    method: "Internal Bank Wire",
    bankRef: "ENBD-8821",
    status: "Settled",
    recordedBy: "Main Admin (HQ)",
    recordedAt: "2026-12-03 16:10",
  },
];

export const INITIAL_DAMAGED_POLICIES: DamagedRetailPolicyRecord[] = [
  {
    id: "dmg-pol-1",
    ref: "DMG-POL-01",
    branch: "UAE",
    currency: "AED",
    faceAmount: createMoney("2000.00", "AED"),
    carryingAmount: createMoney("1960.00", "AED"),
    policyMode: "Retail Pack Blending (Disclose)",
    notes: "Case 32 policy: 100-note retail pack blending with HQ audit retention of Normal vs Damaged.",
    approvedBy: "Main Admin (HQ)",
    approvedAt: "2026-12-03 14:20",
  },
];

export const INITIAL_SOURCE1_POOLS: Record<CurrencyCode, Source1WacPool> = {
  PKR: {
    currency: "PKR",
    quantity: createMoney("5000000.00", "PKR"),
    totalCostBasis: createMoney("64935.06", "AED"),
    costCurrency: "AED",
    movingWac: "77.0000",
    wacUnitLabel: "PKR per AED",
    wacFormulaMode: "qty_over_cost",
    lastUpdated: "2026-12-04 09:00",
  },
  AED: {
    currency: "AED",
    quantity: createMoney("250000.00", "AED"),
    totalCostBasis: createMoney("19250000.00", "PKR"),
    costCurrency: "PKR",
    movingWac: "77.0000",
    wacUnitLabel: "PKR per AED",
    wacFormulaMode: "cost_over_qty",
    lastUpdated: "2026-12-04 09:00",
  },
  SAR: {
    currency: "SAR",
    quantity: createMoney("120000.00", "SAR"),
    totalCostBasis: createMoney("8880000.00", "PKR"),
    costCurrency: "PKR",
    movingWac: "74.0000",
    wacUnitLabel: "PKR per SAR",
    wacFormulaMode: "cost_over_qty",
    lastUpdated: "2026-12-04 09:00",
  },
};

export const INITIAL_ACQUISITIONS: CurrencyAcquisitionRecord[] = [
  {
    id: "acq-001",
    ref: "ACQ-PKR-1001",
    currency: "PKR",
    acquiredAmount: createMoney("5000000.00", "PKR"),
    paidAmount: createMoney("64935.06", "AED"),
    costCurrency: "AED",
    executionRate: "77.0000",
    resultingWac: "77.0000",
    supplier: "Gulf Treasury Desk",
    recordedBy: "Main Admin (HQ)",
    recordedAt: "2026-12-03 11:00",
  },
];

export const INITIAL_SOURCE2_EXPOSURES: Source2ExposureRecord[] = [
  {
    id: "s2-exp-1",
    ref: "S2-EXP-201",
    pair: "AED/PKR",
    marginCurrency: "PKR",
    utilizedAmount: createMoney("500.00", "AED"),
    replenishmentConsideration: createMoney("38500.00", "PKR"),
    status: "Provisional",
  },
  {
    id: "s2-exp-2",
    ref: "S2-EXP-202",
    pair: "AED/SAR",
    marginCurrency: "SAR",
    utilizedAmount: createMoney("1000.00", "AED"),
    replenishmentConsideration: createMoney("3670.00", "SAR"),
    status: "Provisional",
  },
  {
    id: "s2-exp-3",
    ref: "S2-EXP-203",
    pair: "SAR/PKR",
    marginCurrency: "PKR",
    utilizedAmount: createMoney("2000.00", "SAR"),
    replenishmentConsideration: createMoney("148000.00", "PKR"),
    status: "Provisional",
  },
];

export const INITIAL_VALUATIONS: UnrealizedValuationRecord[] = [
  {
    id: "val-001",
    ref: "VAL-2026-11-PKR",
    currency: "PKR",
    pairLabel: "AED/PKR",
    marginCurrency: "PKR",
    poolQuantity: createMoney("5000000.00", "PKR"),
    carryingWac: "77.0000",
    closingRate: "77.1000",
    unrealizedAdjustment: createMoney("6485.08", "PKR"),
    od11Note: "Proposed default, OD-11 open",
    postedBy: "HQ Finance (HQ)",
    postedAt: "2026-11-30 18:00",
  },
];

export const INITIAL_PARTNERS: PartnerOfficeRecord[] = [
  {
    id: "prt-uae-1",
    code: "PRT-UAE-01",
    name: "Al Noor Exchange LLC",
    region: "UAE",
    city: "Dubai",
    settlementCurrency: "AED",
    contactEmail: "desk@alnoor-example.invalid",
    status: "Active",
  },
  {
    id: "prt-uae-2",
    code: "PRT-UAE-02",
    name: "Crescent Corridor Partners",
    region: "UAE",
    city: "Abu Dhabi",
    settlementCurrency: "AED",
    contactEmail: "ops@crescent-example.invalid",
    status: "Active",
  },
  {
    id: "prt-uae-3",
    code: "PRT-UAE-03",
    name: "Gulf Horizon Clearing",
    region: "UAE",
    city: "Sharjah",
    settlementCurrency: "AED",
    contactEmail: "clearing@gulfhorizon-example.invalid",
    status: "Active",
  },
  {
    id: "prt-pak-1",
    code: "PRT-PAK-01",
    name: "Indus Valley Sarafi",
    region: "Pakistan",
    city: "Lahore",
    settlementCurrency: "PKR",
    contactEmail: "recon@indusvalley-example.invalid",
    status: "Active",
  },
  {
    id: "prt-pak-2",
    code: "PRT-PAK-02",
    name: "Lahore Express Clearing",
    region: "Pakistan",
    city: "Lahore",
    settlementCurrency: "PKR",
    contactEmail: "desk@lahoreexpress-example.invalid",
    status: "Active",
  },
  {
    id: "prt-pak-3",
    code: "PRT-PAK-03",
    name: "Karachi Pearl Settlement",
    region: "Pakistan",
    city: "Karachi",
    settlementCurrency: "PKR",
    contactEmail: "settlement@karachipearl-example.invalid",
    status: "Active",
  },
  {
    id: "prt-ksa-1",
    code: "PRT-KSA-01",
    name: "Riyadh Oasis Partners",
    region: "KSA",
    city: "Riyadh",
    settlementCurrency: "SAR",
    contactEmail: "riyadh@oasis-example.invalid",
    status: "Active",
  },
  {
    id: "prt-ksa-2",
    code: "PRT-KSA-02",
    name: "Jeddah Crescent Exchange",
    region: "KSA",
    city: "Jeddah",
    settlementCurrency: "SAR",
    contactEmail: "jeddah@crescent-example.invalid",
    status: "Active",
  },
  {
    id: "prt-ksa-3",
    code: "PRT-KSA-03",
    name: "Dammam Corridor Desk",
    region: "KSA",
    city: "Dammam",
    settlementCurrency: "SAR",
    contactEmail: "dammam@corridor-example.invalid",
    status: "On Hold",
  },
];

export const INITIAL_PARTNER_STATEMENTS: PartnerStatementLine[] = [
  {
    id: "psl-1",
    partnerId: "prt-pak-1",
    partnerName: "Indus Valley Sarafi",
    region: "Pakistan",
    statementRef: "STMT-IVS-901",
    date: "2026-12-04",
    linkedInternalRef: "HWL-UAE-2026-0001",
    partnerAmount: createMoney("154000.00", "PKR"),
    internalAmount: createMoney("154000.00", "PKR"),
    status: "Pending Match",
  },
  {
    id: "psl-2",
    partnerId: "prt-uae-1",
    partnerName: "Al Noor Exchange LLC",
    region: "UAE",
    statementRef: "STMT-ANE-412",
    date: "2026-12-04",
    linkedInternalRef: "SET-UAEPK-101",
    partnerAmount: createMoney("25000.00", "AED"),
    internalAmount: createMoney("25000.00", "AED"),
    status: "Matched",
  },
  {
    id: "psl-3",
    partnerId: "prt-ksa-1",
    partnerName: "Riyadh Oasis Partners",
    region: "KSA",
    statementRef: "STMT-ROP-778",
    date: "2026-12-04",
    linkedInternalRef: "HWL-KSA-2026-0004",
    partnerAmount: createMoney("14800.00", "SAR"),
    internalAmount: createMoney("14500.00", "SAR"),
    status: "Discrepancy",
    discrepancyNote: "Partner statement shows SAR 14,800.00 vs internal leg SAR 14,500.00 (SAR 300.00 difference).",
  },
];

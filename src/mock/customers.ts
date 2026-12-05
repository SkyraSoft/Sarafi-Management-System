import type { BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { createMoney, type Money } from "@/lib/money";

export type CustomerStatus =
  | "Active"
  | "Pending Activation"
  | "Frozen"
  | "Defaulted"
  | "Overdue Alert";

export type IdentityDocType =
  | "CNIC"
  | "National ID"
  | "Emirates ID"
  | "Iqama"
  | "Passport"
  | "Other";

export interface CurrencyPocket {
  available: Money;
  reserved: Money;
}

export interface OverdraftExposureLine {
  id: string;
  currency: CurrencyCode;
  amount: Money;
  reason: string;
  approvedBy: string;
  approvedAt: string;
}

export interface CreditQuotaLine {
  currency: CurrencyCode;
  approved: Money;
  used: Money;
  reserved: Money;
  available: Money;
}

export interface CustomerLoanItem {
  id: string;
  loanRef: string;
  currency: CurrencyCode;
  originalPrincipal: Money;
  remainingPrincipal: Money;
  originalDueDate: string;
  revisedDueDate?: string;
  partialRepaymentsCount: number;
  status: "Active" | "Due Today" | "Overdue";
}

export interface CustomerBeneficiary {
  id: string;
  name: string;
  type: "Cash Pickup" | "Bank IBAN";
  cityOrMaskedIban: string;
  addedDate: string;
  pendingCounterVerification?: boolean;
}

export interface KycDocumentRecord {
  id: string;
  docType: IdentityDocType;
  otherDescription?: string;
  maskedNumber: string;
  uploadedDate: string;
  reviewStatus: "Approved" | "Under Review" | "Rejected";
}

export interface KycRecoveryRequest {
  id: string;
  fieldChanging: "Registered Email" | "Contact Number" | "WhatsApp Number";
  newValue: string;
  submittedDate: string;
  status:
    | "Submitted to HQ for approval"
    | "Customer requested — visit branch required"
    | "Approved"
    | "Rejected";
}

export interface MockCustomer {
  id: string;
  branchId: BranchId;
  fullName: string;
  email: string;
  contactNumber: string;
  whatsappNumber: string;
  idType: IdentityDocType;
  idOtherDescription?: string;
  idNumber: string;
  statuses: CustomerStatus[];
  activationEmailSentOn: string;
  pockets: Record<CurrencyCode, CurrencyPocket>;
  creditQuota?: CreditQuotaLine[];
  overdrafts?: OverdraftExposureLine[];
  loans: CustomerLoanItem[];
  beneficiaries: CustomerBeneficiary[];
  kycDocuments: KycDocumentRecord[];
  recoveryRequests: KycRecoveryRequest[];
}

export function maskIdNumber(raw: string): string {
  const clean = raw.trim();
  if (clean.length <= 4) return clean;
  return `•••• ${clean.slice(-4)}`;
}

export function maskIban(raw: string): string {
  const clean = raw.replace(/\s+/g, "");
  if (clean.length <= 6) return clean;
  return `${clean.slice(0, 4)} •••• ${clean.slice(-4)}`;
}

function zeroPockets(): Record<CurrencyCode, CurrencyPocket> {
  return {
    AED: { available: createMoney("0.00", "AED"), reserved: createMoney("0.00", "AED") },
    PKR: { available: createMoney("0.00", "PKR"), reserved: createMoney("0.00", "PKR") },
    SAR: { available: createMoney("0.00", "SAR"), reserved: createMoney("0.00", "SAR") },
  };
}

function pockets(
  aedAvail = "0.00",
  aedRes = "0.00",
  pkrAvail = "0.00",
  pkrRes = "0.00",
  sarAvail = "0.00",
  sarRes = "0.00",
): Record<CurrencyCode, CurrencyPocket> {
  return {
    AED: { available: createMoney(aedAvail, "AED"), reserved: createMoney(aedRes, "AED") },
    PKR: { available: createMoney(pkrAvail, "PKR"), reserved: createMoney(pkrRes, "PKR") },
    SAR: { available: createMoney(sarAvail, "SAR"), reserved: createMoney(sarRes, "SAR") },
  };
}

interface CustomerSeed {
  num: number;
  fullName: string;
  email: string;
  contactNumber: string;
  whatsappNumber: string;
  idType: IdentityDocType;
  idOtherDescription?: string;
  idNumber: string;
  statuses: CustomerStatus[];
  activationEmailSentOn: string;
  pockets: Record<CurrencyCode, CurrencyPocket>;
  creditQuota?: CreditQuotaLine[];
  overdrafts?: OverdraftExposureLine[];
  loans?: CustomerLoanItem[];
  beneficiaries?: CustomerBeneficiary[];
  kycDocuments: KycDocumentRecord[];
}

function buildBranchCustomers(branchId: BranchId, prefix: string, seeds: CustomerSeed[]): MockCustomer[] {
  return seeds.map((s) => ({
    id: `C-${prefix}-${String(s.num).padStart(3, "0")}`,
    branchId,
    fullName: s.fullName,
    email: s.email,
    contactNumber: s.contactNumber,
    whatsappNumber: s.whatsappNumber,
    idType: s.idType,
    idOtherDescription: s.idOtherDescription,
    idNumber: s.idNumber,
    statuses: s.statuses,
    activationEmailSentOn: s.activationEmailSentOn,
    pockets: s.pockets,
    creditQuota: s.creditQuota,
    loans: s.loans ?? [],
    beneficiaries: s.beneficiaries ?? [],
    kycDocuments: s.kycDocuments,
    recoveryRequests: [],
  }));
}

const UAE_SEEDS: CustomerSeed[] = [
  {
    num: 101,
    fullName: "Haji Abdullah Al-Mansoor",
    email: "abdullah.mansoor@example.test",
    contactNumber: "+971501112201",
    whatsappNumber: "+971501112201",
    idType: "Emirates ID",
    idNumber: "784-1980-1122334-1",
    statuses: ["Active", "Overdue Alert"],
    activationEmailSentOn: "2026-10-12",
    pockets: pockets("100000.00", "15000.00", "450000.00", "0.00", "25000.00", "0.00"),
    creditQuota: [
      {
        currency: "AED",
        approved: createMoney("50000.00", "AED"),
        used: createMoney("12000.00", "AED"),
        reserved: createMoney("3000.00", "AED"),
        available: createMoney("35000.00", "AED"),
      },
    ],
    loans: [
      {
        id: "ln-uae-1",
        loanRef: "LN-REC-4201",
        currency: "AED",
        originalPrincipal: createMoney("1800.00", "AED"),
        remainingPrincipal: createMoney("600.00", "AED"),
        originalDueDate: "2026-11-28",
        revisedDueDate: "2026-12-03",
        partialRepaymentsCount: 2,
        status: "Due Today",
      },
      {
        id: "ln-uae-2",
        loanRef: "LN-REC-4155",
        currency: "AED",
        originalPrincipal: createMoney("5000.00", "AED"),
        remainingPrincipal: createMoney("4200.00", "AED"),
        originalDueDate: "2026-12-01",
        partialRepaymentsCount: 1,
        status: "Overdue",
      },
    ],
    beneficiaries: [
      {
        id: "ben-u1",
        name: "Usman Tariq",
        type: "Cash Pickup",
        cityOrMaskedIban: "Lahore",
        addedDate: "2026-10-15",
      },
      {
        id: "ben-u2",
        name: "Nadia Mansoor",
        type: "Bank IBAN",
        cityOrMaskedIban: maskIban("PK36MEZN0002810104556789"),
        addedDate: "2026-11-02",
      },
    ],
    kycDocuments: [
      {
        id: "kyc-u1",
        docType: "Emirates ID",
        maskedNumber: maskIdNumber("784-1980-1122334-1"),
        uploadedDate: "2026-10-12",
        reviewStatus: "Approved",
      },
      {
        id: "kyc-u2",
        docType: "Passport",
        maskedNumber: maskIdNumber("P9023481"),
        uploadedDate: "2026-11-29",
        reviewStatus: "Under Review",
      },
    ],
  },
  {
    num: 102,
    fullName: "Salman Enterprises LLC",
    email: "accounts@salman-ent.test",
    contactNumber: "+971522223302",
    whatsappNumber: "+971522223302",
    idType: "Passport",
    idNumber: "A4412987",
    statuses: ["Active"],
    activationEmailSentOn: "2026-09-20",
    pockets: pockets("65000.00", "40000.00", "0.00", "0.00", "18000.00", "0.00"),
    creditQuota: [
      {
        currency: "AED",
        approved: createMoney("100000.00", "AED"),
        used: createMoney("0.00", "AED"),
        reserved: createMoney("10000.00", "AED"),
        available: createMoney("90000.00", "AED"),
      },
      {
        currency: "SAR",
        approved: createMoney("40000.00", "SAR"),
        used: createMoney("5000.00", "SAR"),
        reserved: createMoney("0.00", "SAR"),
        available: createMoney("35000.00", "SAR"),
      },
    ],
    loans: [
      {
        id: "ln-uae-3",
        loanRef: "LN-REC-4210",
        currency: "PKR",
        originalPrincipal: createMoney("300000.00", "PKR"),
        remainingPrincipal: createMoney("180000.00", "PKR"),
        originalDueDate: "2026-12-10",
        partialRepaymentsCount: 1,
        status: "Active",
      },
    ],
    beneficiaries: [
      {
        id: "ben-u3",
        name: "Faisal Al-Harbi",
        type: "Bank IBAN",
        cityOrMaskedIban: maskIban("SA4420000001234567890123"),
        addedDate: "2026-10-01",
      },
    ],
    kycDocuments: [
      {
        id: "kyc-u3",
        docType: "Passport",
        maskedNumber: maskIdNumber("A4412987"),
        uploadedDate: "2026-09-20",
        reviewStatus: "Approved",
      },
    ],
  },
  {
    num: 103,
    fullName: "Tariq Mahmood",
    email: "tariq.m@example.test",
    contactNumber: "",
    whatsappNumber: "+971553334403",
    idType: "CNIC",
    idNumber: "35202-7788991-3",
    statuses: ["Pending Activation"],
    activationEmailSentOn: "2026-12-02",
    pockets: pockets("12000.00", "0.00", "180000.00", "0.00", "0.00", "0.00"),
    beneficiaries: [
      {
        id: "ben-u4",
        name: "Kamran Mahmood",
        type: "Cash Pickup",
        cityOrMaskedIban: "Karachi",
        addedDate: "2026-12-02",
      },
    ],
    kycDocuments: [
      {
        id: "kyc-u4",
        docType: "CNIC",
        maskedNumber: maskIdNumber("35202-7788991-3"),
        uploadedDate: "2026-12-02",
        reviewStatus: "Under Review",
      },
    ],
  },
  {
    num: 104,
    fullName: "Noor Al-Fajr Est.",
    email: "finance@nooralfajr.test",
    contactNumber: "+971564445504",
    whatsappNumber: "",
    idType: "Iqama",
    idNumber: "2490112233",
    statuses: ["Active"],
    activationEmailSentOn: "2026-11-05",
    pockets: pockets("8000.00", "0.00", "0.00", "0.00", "42000.00", "22000.00"),
    loans: [
      {
        id: "ln-uae-4",
        loanRef: "LN-REC-4222",
        currency: "SAR",
        originalPrincipal: createMoney("12000.00", "SAR"),
        remainingPrincipal: createMoney("12000.00", "SAR"),
        originalDueDate: "2026-12-18",
        partialRepaymentsCount: 0,
        status: "Active",
      },
    ],
    kycDocuments: [
      {
        id: "kyc-u5",
        docType: "Iqama",
        maskedNumber: maskIdNumber("2490112233"),
        uploadedDate: "2026-11-05",
        reviewStatus: "Approved",
      },
    ],
  },
  {
    num: 105,
    fullName: "Rashid Al-Qasimi",
    email: "rashid.q@example.test",
    contactNumber: "+971505556605",
    whatsappNumber: "+971505556605",
    idType: "Emirates ID",
    idNumber: "784-1985-9988776-5",
    statuses: ["Pending Activation"],
    activationEmailSentOn: "2026-12-01",
    pockets: pockets("5400.00", "0.00", "0.00", "0.00", "0.00", "0.00"),
    kycDocuments: [
      {
        id: "kyc-u6",
        docType: "Emirates ID",
        maskedNumber: maskIdNumber("784-1985-9988776-5"),
        uploadedDate: "2026-12-01",
        reviewStatus: "Approved",
      },
    ],
  },
  {
    num: 106,
    fullName: "Zainab Al-Suwaidi",
    email: "zainab.s@example.test",
    contactNumber: "+971506667706",
    whatsappNumber: "+971506667706",
    idType: "National ID",
    idNumber: "NID-9901234",
    statuses: ["Frozen"],
    activationEmailSentOn: "2026-08-19",
    pockets: pockets("15000.00", "15000.00", "0.00", "0.00", "0.00", "0.00"),
    kycDocuments: [
      {
        id: "kyc-u7",
        docType: "National ID",
        maskedNumber: maskIdNumber("NID-9901234"),
        uploadedDate: "2026-08-19",
        reviewStatus: "Under Review",
      },
    ],
  },
  {
    num: 107,
    fullName: "Farhan Siddiqui",
    email: "farhan.sid@example.test",
    contactNumber: "+971527778807",
    whatsappNumber: "+971527778807",
    idType: "Other",
    idOtherDescription: "GCC Seafarer Verification Card",
    idNumber: "SEA-774411",
    statuses: ["Defaulted"],
    activationEmailSentOn: "2026-07-04",
    pockets: zeroPockets(),
    kycDocuments: [
      {
        id: "kyc-u8",
        docType: "Other",
        otherDescription: "GCC Seafarer Verification Card",
        maskedNumber: maskIdNumber("SEA-774411"),
        uploadedDate: "2026-07-04",
        reviewStatus: "Approved",
      },
    ],
  },
  {
    num: 108,
    fullName: "Mariam Al-Mazrouei",
    email: "mariam.m@example.test",
    contactNumber: "+971508889908",
    whatsappNumber: "+971508889908",
    idType: "Emirates ID",
    idNumber: "784-1991-3344556-8",
    statuses: ["Active"],
    activationEmailSentOn: "2026-10-25",
    pockets: pockets("32500.00", "0.00", "120000.00", "0.00", "0.00", "0.00"),
    kycDocuments: [
      {
        id: "kyc-u9",
        docType: "Emirates ID",
        maskedNumber: maskIdNumber("784-1991-3344556-8"),
        uploadedDate: "2026-10-25",
        reviewStatus: "Approved",
      },
    ],
  },
  {
    num: 109,
    fullName: "Omar Al-Hashimi",
    email: "omar.h@example.test",
    contactNumber: "+971559990009",
    whatsappNumber: "+971559990009",
    idType: "Passport",
    idNumber: "B8832109",
    statuses: ["Active"],
    activationEmailSentOn: "2026-11-11",
    pockets: pockets("0.00", "0.00", "650000.00", "0.00", "9000.00", "0.00"),
    kycDocuments: [
      {
        id: "kyc-u10",
        docType: "Passport",
        maskedNumber: maskIdNumber("B8832109"),
        uploadedDate: "2026-11-11",
        reviewStatus: "Approved",
      },
    ],
  },
  {
    num: 110,
    fullName: "Bilal Raza",
    email: "bilal.raza@example.test",
    contactNumber: "+971561010110",
    whatsappNumber: "+971561010110",
    idType: "CNIC",
    idNumber: "42101-1122334-9",
    statuses: ["Active"],
    activationEmailSentOn: "2026-11-14",
    pockets: pockets("4200.00", "0.00", "210000.00", "50000.00", "0.00", "0.00"),
    kycDocuments: [
      {
        id: "kyc-u11",
        docType: "CNIC",
        maskedNumber: maskIdNumber("42101-1122334-9"),
        uploadedDate: "2026-11-14",
        reviewStatus: "Approved",
      },
    ],
  },
  {
    num: 111,
    fullName: "Amina Al-Ketbi",
    email: "amina.k@example.test",
    contactNumber: "+971501112211",
    whatsappNumber: "+971501112211",
    idType: "Emirates ID",
    idNumber: "784-1988-5566778-2",
    statuses: ["Active"],
    activationEmailSentOn: "2026-11-18",
    pockets: pockets("19500.00", "0.00", "0.00", "0.00", "0.00", "0.00"),
    kycDocuments: [
      {
        id: "kyc-u12",
        docType: "Emirates ID",
        maskedNumber: maskIdNumber("784-1988-5566778-2"),
        uploadedDate: "2026-11-18",
        reviewStatus: "Approved",
      },
    ],
  },
  {
    num: 112,
    fullName: "Khalid Al-Dhaheri",
    email: "khalid.d@example.test",
    contactNumber: "+971521212112",
    whatsappNumber: "+971521212112",
    idType: "Emirates ID",
    idNumber: "784-1979-6677889-4",
    statuses: ["Active"],
    activationEmailSentOn: "2026-11-20",
    pockets: pockets("44000.00", "5000.00", "0.00", "0.00", "12500.00", "0.00"),
    kycDocuments: [
      {
        id: "kyc-u13",
        docType: "Emirates ID",
        maskedNumber: maskIdNumber("784-1979-6677889-4"),
        uploadedDate: "2026-11-20",
        reviewStatus: "Approved",
      },
    ],
  },
  {
    num: 113,
    fullName: "Waqas Ahmed",
    email: "waqas.a@example.test",
    contactNumber: "+971551313113",
    whatsappNumber: "+971551313113",
    idType: "Passport",
    idNumber: "C5544332",
    statuses: ["Pending Activation"],
    activationEmailSentOn: "2026-12-03",
    pockets: pockets("0.00", "0.00", "95000.00", "0.00", "0.00", "0.00"),
    kycDocuments: [
      {
        id: "kyc-u14",
        docType: "Passport",
        maskedNumber: maskIdNumber("C5544332"),
        uploadedDate: "2026-12-03",
        reviewStatus: "Under Review",
      },
    ],
  },
  {
    num: 114,
    fullName: "Saif Al-Nuaimi",
    email: "saif.n@example.test",
    contactNumber: "+971501414114",
    whatsappNumber: "+971501414114",
    idType: "Emirates ID",
    idNumber: "784-1994-1212121-7",
    statuses: ["Active"],
    activationEmailSentOn: "2026-11-25",
    pockets: pockets("27000.00", "0.00", "0.00", "0.00", "0.00", "0.00"),
    kycDocuments: [
      {
        id: "kyc-u15",
        docType: "Emirates ID",
        maskedNumber: maskIdNumber("784-1994-1212121-7"),
        uploadedDate: "2026-11-25",
        reviewStatus: "Approved",
      },
    ],
  },
];

function cloneSeedsWithBranchPrefix(
  branchId: BranchId,
  prefix: string,
  baseSeeds: CustomerSeed[],
  primaryOverride: {
    city1: string;
    city2: string;
    firstNames: string[];
  },
): MockCustomer[] {
  return buildBranchCustomers(
    branchId,
    prefix,
    baseSeeds.map((s, idx) => ({
      ...s,
      fullName: primaryOverride.firstNames[idx] ?? s.fullName,
      email: `${prefix.toLowerCase()}.${s.email}`,
      beneficiaries: s.beneficiaries?.map((b, bIdx) => ({
        ...b,
        id: `${prefix}-${b.id}`,
        cityOrMaskedIban:
          b.type === "Cash Pickup"
            ? bIdx === 0
              ? primaryOverride.city1
              : primaryOverride.city2
            : b.cityOrMaskedIban,
      })),
      loans: s.loans?.map((l) => ({
        ...l,
        id: `${prefix}-${l.id}`,
        loanRef: `${prefix}-${l.loanRef}`,
      })),
      kycDocuments: s.kycDocuments.map((k) => ({
        ...k,
        id: `${prefix}-${k.id}`,
      })),
    })),
  );
}

export const INITIAL_CUSTOMERS_BY_BRANCH: Record<BranchId, MockCustomer[]> = {
  UAE: buildBranchCustomers("UAE", "UAE", UAE_SEEDS),
  Pakistan: cloneSeedsWithBranchPrefix("Pakistan", "PAK", UAE_SEEDS, {
    city1: "Islamabad",
    city2: "Multan",
    firstNames: [
      "Imran Qureshi",
      "Karachi Imports Ltd.",
      "Bilal Ahmed",
      "Lahore Trade Desk",
      "Sanaullah Khan",
      "Ayesha Siddiqa",
      "Hamza Malik",
      "Faisal Raza",
      "Zeeshan Haider",
      "Noman Butt",
      "Hira Tariq",
      "Asif Mehmood",
      "Usama Chaudhry",
      "Junaid Akhtar",
    ],
  }),
  KSA: cloneSeedsWithBranchPrefix("KSA", "KSA", UAE_SEEDS, {
    city1: "Jeddah",
    city2: "Dammam",
    firstNames: [
      "Riyadh Horizon Est.",
      "Al-Qassim Trading Co.",
      "Faisal Al-Harbi",
      "Turki Al-Qahtani",
      "Nasser Al-Otaibi",
      "Maha Al-Dosari",
      "Bandar Al-Zahrani",
      "Saud Al-Shammari",
      "Majed Al-Ghamdi",
      "Waleed Al-Mutairi",
      "Reem Al-Subaie",
      "Fahad Al-Anazi",
      "Yasser Al-Juhani",
      "Khalaf Al-Harthi",
    ],
  }),
};

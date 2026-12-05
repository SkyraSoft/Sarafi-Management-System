import { create } from "zustand";
import type { BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { addMoney, createMoney, subMoney } from "@/lib/money";
import {
  INITIAL_CUSTOMERS_BY_BRANCH,
  maskIban,
  maskIdNumber,
  type CustomerBeneficiary,
  type IdentityDocType,
  type KycDocumentRecord,
  type KycRecoveryRequest,
  type MockCustomer,
} from "@/mock/customers";
import { useCustomerAuthStore } from "./customerAuthStore";

export interface AddCustomerInput {
  fullName: string;
  email: string;
  contactNumber: string;
  whatsappNumber: string;
  idType: IdentityDocType;
  idOtherDescription?: string;
  idNumber: string;
}

export interface AddBeneficiaryInput {
  name: string;
  type: "Cash Pickup" | "Bank IBAN";
  cityOrIban: string;
  pendingCounterVerification?: boolean;
}

export interface AddKycDocumentInput {
  docType: IdentityDocType;
  otherDescription?: string;
  idNumber: string;
}

export interface AddRecoveryRequestInput {
  fieldChanging: "Registered Email" | "Contact Number" | "WhatsApp Number";
  newValue: string;
  status?: KycRecoveryRequest["status"];
}

interface CustomersState {
  customersByBranch: Record<BranchId, MockCustomer[]>;
  addCustomer: (branchId: BranchId, input: AddCustomerInput) => MockCustomer;
  updateCustomer: (
    branchId: BranchId,
    customerId: string,
    input: Omit<AddCustomerInput, "email">,
  ) => void;
  addBeneficiary: (
    branchId: BranchId,
    customerId: string,
    input: AddBeneficiaryInput,
  ) => void;
  updateBeneficiary: (
    branchId: BranchId,
    customerId: string,
    beneficiaryId: string,
    input: Omit<AddBeneficiaryInput, "pendingCounterVerification">,
  ) => void;
  removeBeneficiary: (
    branchId: BranchId,
    customerId: string,
    beneficiaryId: string,
  ) => void;
  verifyBeneficiaryAtCounter: (
    branchId: BranchId,
    customerId: string,
    beneficiaryId: string,
  ) => void;
  resolveKycDocument: (
    branchId: BranchId,
    customerId: string,
    docId: string,
    approved: boolean,
  ) => void;
  resolveRecoveryRequest: (
    branchId: BranchId,
    customerId: string,
    reqId: string,
    approved: boolean,
  ) => void;
  toggleFreezeCustomer: (
    branchId: BranchId,
    customerId: string,
    freeze: boolean,
  ) => void;
  markCustomerDefaulted: (branchId: BranchId, customerId: string) => void;
  configureCreditQuota: (
    branchId: BranchId,
    customerId: string,
    currency: CurrencyCode,
    approvedLimitStr: string,
  ) => void;
  addKycDocument: (
    branchId: BranchId,
    customerId: string,
    input: AddKycDocumentInput,
  ) => void;
  addRecoveryRequest: (
    branchId: BranchId,
    customerId: string,
    input: AddRecoveryRequestInput,
  ) => void;
  resendActivation: (branchId: BranchId, customerId: string) => void;
  activateCustomer: (customerId: string) => void;
  creditPocket: (
    branchId: BranchId,
    customerId: string,
    currency: CurrencyCode,
    amountStr: string,
  ) => void;
  debitPocket: (
    branchId: BranchId,
    customerId: string,
    currency: CurrencyCode,
    amountStr: string,
  ) => void;
  reserveQuota: (
    branchId: BranchId,
    customerId: string,
    currency: CurrencyCode,
    amountStr: string,
  ) => void;
  commitReservedQuota: (
    branchId: BranchId,
    customerId: string,
    currency: CurrencyCode,
    amountStr: string,
  ) => void;
  releaseReservedQuota: (
    branchId: BranchId,
    customerId: string,
    currency: CurrencyCode,
    amountStr: string,
  ) => void;
  drawQuotaImmediate: (
    branchId: BranchId,
    customerId: string,
    currency: CurrencyCode,
    amountStr: string,
  ) => void;
  recordVipOverdraft: (
    branchId: BranchId,
    customerId: string,
    currency: CurrencyCode,
    amountStr: string,
    reason: string,
    actor: string,
  ) => void;
  reservePocket: (
    branchId: BranchId,
    customerId: string,
    currency: CurrencyCode,
    amountStr: string,
  ) => void;
  consumeReserved: (
    branchId: BranchId,
    customerId: string,
    currency: CurrencyCode,
    amountStr: string,
  ) => void;
  releaseReserved: (
    branchId: BranchId,
    customerId: string,
    currency: CurrencyCode,
    amountStr: string,
  ) => void;
}

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;
}

export const useCustomersStore = create<CustomersState>((set, get) => ({
  customersByBranch: INITIAL_CUSTOMERS_BY_BRANCH,

  addCustomer: (branchId, input) => {
    const existing = get().customersByBranch[branchId];
    const prefix = branchId === "UAE" ? "UAE" : branchId === "Pakistan" ? "PAK" : "KSA";
    const nextNum = 101 + existing.length;
    const id = `C-${prefix}-${String(nextNum).padStart(3, "0")}`;
    const today = todayIso();

    const created: MockCustomer = {
      id,
      branchId,
      fullName: input.fullName.trim(),
      email: input.email.trim(),
      contactNumber: input.contactNumber.trim(),
      whatsappNumber: input.whatsappNumber.trim(),
      idType: input.idType,
      idOtherDescription:
        input.idType === "Other" ? input.idOtherDescription?.trim() : undefined,
      idNumber: input.idNumber.trim(),
      statuses: ["Pending Activation"],
      activationEmailSentOn: today,
      pockets: {
        AED: { available: createMoney("0.00", "AED"), reserved: createMoney("0.00", "AED") },
        PKR: { available: createMoney("0.00", "PKR"), reserved: createMoney("0.00", "PKR") },
        SAR: { available: createMoney("0.00", "SAR"), reserved: createMoney("0.00", "SAR") },
      },
      loans: [],
      beneficiaries: [],
      kycDocuments: [
        {
          id: `kyc-${id}-1`,
          docType: input.idType,
          otherDescription:
            input.idType === "Other" ? input.idOtherDescription?.trim() : undefined,
          maskedNumber: maskIdNumber(input.idNumber),
          uploadedDate: today,
          reviewStatus: "Under Review",
        },
      ],
      recoveryRequests: [],
    };

    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: [created, ...state.customersByBranch[branchId]],
      },
    }));

    useCustomerAuthStore
      .getState()
      .issueActivationToken(created.id, created.email, created.fullName);

    return created;
  },

  updateCustomer: (branchId, customerId, input) => {
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId
            ? {
                ...c,
                fullName: input.fullName.trim(),
                contactNumber: input.contactNumber.trim(),
                whatsappNumber: input.whatsappNumber.trim(),
                idType: input.idType,
                idOtherDescription:
                  input.idType === "Other"
                    ? input.idOtherDescription?.trim()
                    : undefined,
                idNumber: input.idNumber.trim(),
              }
            : c,
        ),
      },
    }));
  },

  addBeneficiary: (branchId, customerId, input) => {
    const newItem: CustomerBeneficiary = {
      id: `ben-${Date.now()}`,
      name: input.name.trim(),
      type: input.type,
      cityOrMaskedIban:
        input.type === "Bank IBAN"
          ? maskIban(input.cityOrIban)
          : input.cityOrIban.trim(),
      addedDate: todayIso(),
      pendingCounterVerification: input.pendingCounterVerification,
    };

    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId
            ? { ...c, beneficiaries: [newItem, ...c.beneficiaries] }
            : c,
        ),
      },
    }));
  },

  updateBeneficiary: (branchId, customerId, beneficiaryId, input) => {
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId
            ? {
                ...c,
                beneficiaries: c.beneficiaries.map((b) =>
                  b.id === beneficiaryId
                    ? {
                        ...b,
                        name: input.name.trim(),
                        type: input.type,
                        cityOrMaskedIban:
                          input.type === "Bank IBAN"
                            ? maskIban(input.cityOrIban)
                            : input.cityOrIban.trim(),
                      }
                    : b,
                ),
              }
            : c,
        ),
      },
    }));
  },

  removeBeneficiary: (branchId, customerId, beneficiaryId) => {
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId
            ? {
                ...c,
                beneficiaries: c.beneficiaries.filter(
                  (b) => b.id !== beneficiaryId,
                ),
              }
            : c,
        ),
      },
    }));
  },

  verifyBeneficiaryAtCounter: (branchId, customerId, beneficiaryId) => {
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId
            ? {
                ...c,
                beneficiaries: c.beneficiaries.map((b) =>
                  b.id === beneficiaryId
                    ? { ...b, pendingCounterVerification: false }
                    : b,
                ),
              }
            : c,
        ),
      },
    }));
  },

  resolveKycDocument: (branchId, customerId, docId, approved) => {
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId
            ? {
                ...c,
                kycDocuments: c.kycDocuments.map((d) =>
                  d.id === docId
                    ? {
                        ...d,
                        reviewStatus: approved ? "Approved" : "Rejected",
                      }
                    : d,
                ),
              }
            : c,
        ),
      },
    }));
  },

  resolveRecoveryRequest: (branchId, customerId, reqId, approved) => {
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId
            ? {
                ...c,
                recoveryRequests: c.recoveryRequests.map((r) =>
                  r.id === reqId
                    ? { ...r, status: approved ? "Approved" : "Rejected" }
                    : r,
                ),
              }
            : c,
        ),
      },
    }));
  },

  toggleFreezeCustomer: (branchId, customerId, freeze) => {
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) => {
          if (c.id !== customerId) return c;
          const withoutFrozen = c.statuses.filter((s) => s !== "Frozen");
          const statuses = freeze
            ? (["Frozen", ...withoutFrozen] as typeof c.statuses)
            : withoutFrozen;
          return { ...c, statuses };
        }),
      },
    }));
  },

  markCustomerDefaulted: (branchId, customerId) => {
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) => {
          if (c.id !== customerId) return c;
          const statuses = c.statuses.includes("Defaulted")
            ? c.statuses
            : (["Defaulted", ...c.statuses] as typeof c.statuses);
          const nextQuota = c.creditQuota?.map((q) => ({
            ...q,
            available: createMoney("0.00", q.currency),
          }));
          return { ...c, statuses, creditQuota: nextQuota };
        }),
      },
    }));
  },

  configureCreditQuota: (branchId, customerId, currency, approvedLimitStr) => {
    const approved = createMoney(approvedLimitStr, currency);
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) => {
          if (c.id !== customerId) return c;
          const list = c.creditQuota ?? [];
          const existing = list.find((q) => q.currency === currency);
          const used = existing?.used ?? createMoney("0.00", currency);
          const reserved = existing?.reserved ?? createMoney("0.00", currency);
          const available = subMoney(subMoney(approved, used), reserved);
          const nextLine = {
            currency,
            approved,
            used,
            reserved,
            available:
              Number(available.amount) < 0
                ? createMoney("0.00", currency)
                : available,
          };
          const nextQuota = existing
            ? list.map((q) => (q.currency === currency ? nextLine : q))
            : [...list, nextLine];
          return { ...c, creditQuota: nextQuota };
        }),
      },
    }));
  },

  addKycDocument: (branchId, customerId, input) => {
    const newDoc: KycDocumentRecord = {
      id: `kyc-${Date.now()}`,
      docType: input.docType,
      otherDescription:
        input.docType === "Other" ? input.otherDescription?.trim() : undefined,
      maskedNumber: maskIdNumber(input.idNumber),
      uploadedDate: todayIso(),
      reviewStatus: "Under Review",
    };

    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId
            ? { ...c, kycDocuments: [newDoc, ...c.kycDocuments] }
            : c,
        ),
      },
    }));
  },

  addRecoveryRequest: (branchId, customerId, input) => {
    const newReq: KycRecoveryRequest = {
      id: `rec-${Date.now()}`,
      fieldChanging: input.fieldChanging,
      newValue: input.newValue.trim(),
      submittedDate: todayIso(),
      status: input.status ?? "Submitted to HQ for approval",
    };

    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId
            ? { ...c, recoveryRequests: [newReq, ...c.recoveryRequests] }
            : c,
        ),
      },
    }));
  },

  resendActivation: (branchId, customerId) => {
    const today = todayIso();
    const target = get().customersByBranch[branchId].find(
      (c) => c.id === customerId,
    );
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId ? { ...c, activationEmailSentOn: today } : c,
        ),
      },
    }));
    if (target) {
      useCustomerAuthStore
        .getState()
        .issueActivationToken(target.id, target.email, target.fullName);
    }
  },

  activateCustomer: (customerId) => {
    set((state) => {
      const next = { ...state.customersByBranch };
      for (const branchId of ["UAE", "Pakistan", "KSA"] as const) {
        next[branchId] = next[branchId].map((c) => {
          if (c.id !== customerId) return c;
          const filtered = c.statuses.filter((s) => s !== "Pending Activation");
          const statuses = filtered.includes("Active")
            ? filtered
            : (["Active", ...filtered] as typeof c.statuses);
          return { ...c, statuses };
        });
      }
      return { customersByBranch: next };
    });
  },

  creditPocket: (branchId, customerId, currency, amountStr) => {
    const delta = createMoney(amountStr, currency);
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId
            ? {
                ...c,
                pockets: {
                  ...c.pockets,
                  [currency]: {
                    ...c.pockets[currency],
                    available: addMoney(c.pockets[currency].available, delta),
                  },
                },
              }
            : c,
        ),
      },
    }));
  },

  debitPocket: (branchId, customerId, currency, amountStr) => {
    const delta = createMoney(amountStr, currency);
    const customer = get().customersByBranch[branchId].find(
      (c) => c.id === customerId,
    );
    if (!customer) throw new Error("Customer not found");
    const nextAvailable = subMoney(customer.pockets[currency].available, delta);
    if (Number(nextAvailable.amount) < 0) {
      throw new Error(`Insufficient ${currency} Available balance`);
    }
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId
            ? {
                ...c,
                pockets: {
                  ...c.pockets,
                  [currency]: {
                    ...c.pockets[currency],
                    available: nextAvailable,
                  },
                },
              }
            : c,
        ),
      },
    }));
  },

  reserveQuota: (branchId, customerId, currency, amountStr) => {
    const delta = createMoney(amountStr, currency);
    const customer = get().customersByBranch[branchId].find(
      (c) => c.id === customerId,
    );
    const quota = customer?.creditQuota?.find((q) => q.currency === currency);
    if (!quota) throw new Error(`No ${currency} quota facility found`);
    const nextAvail = subMoney(quota.available, delta);
    if (Number(nextAvail.amount) < 0) {
      throw new Error(`Amount exceeds Available ${currency} quota`);
    }
    const nextRes = addMoney(quota.reserved, delta);
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId && c.creditQuota
            ? {
                ...c,
                creditQuota: c.creditQuota.map((q) =>
                  q.currency === currency
                    ? { ...q, reserved: nextRes, available: nextAvail }
                    : q,
                ),
              }
            : c,
        ),
      },
    }));
  },

  commitReservedQuota: (branchId, customerId, currency, amountStr) => {
    const delta = createMoney(amountStr, currency);
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId && c.creditQuota
            ? {
                ...c,
                creditQuota: c.creditQuota.map((q) =>
                  q.currency === currency
                    ? {
                        ...q,
                        reserved: subMoney(q.reserved, delta),
                        used: addMoney(q.used, delta),
                      }
                    : q,
                ),
              }
            : c,
        ),
      },
    }));
  },

  releaseReservedQuota: (branchId, customerId, currency, amountStr) => {
    const delta = createMoney(amountStr, currency);
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId && c.creditQuota
            ? {
                ...c,
                creditQuota: c.creditQuota.map((q) =>
                  q.currency === currency
                    ? {
                        ...q,
                        reserved: subMoney(q.reserved, delta),
                        available: addMoney(q.available, delta),
                      }
                    : q,
                ),
              }
            : c,
        ),
      },
    }));
  },

  drawQuotaImmediate: (branchId, customerId, currency, amountStr) => {
    const delta = createMoney(amountStr, currency);
    const customer = get().customersByBranch[branchId].find(
      (c) => c.id === customerId,
    );
    const quota = customer?.creditQuota?.find((q) => q.currency === currency);
    if (!quota) throw new Error(`No ${currency} quota facility found`);
    const nextAvail = subMoney(quota.available, delta);
    if (Number(nextAvail.amount) < 0) {
      throw new Error(`Amount exceeds Available ${currency} quota`);
    }
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId && c.creditQuota
            ? {
                ...c,
                pockets: {
                  ...c.pockets,
                  [currency]: {
                    ...c.pockets[currency],
                    available: addMoney(c.pockets[currency].available, delta),
                  },
                },
                creditQuota: c.creditQuota.map((q) =>
                  q.currency === currency
                    ? {
                        ...q,
                        available: nextAvail,
                        used: addMoney(q.used, delta),
                      }
                    : q,
                ),
              }
            : c,
        ),
      },
    }));
  },

  recordVipOverdraft: (branchId, customerId, currency, amountStr, reason, actor) => {
    const delta = createMoney(amountStr, currency);
    const ts = new Date().toISOString().slice(0, 16).replace("T", " ");
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId
            ? {
                ...c,
                pockets: {
                  ...c.pockets,
                  [currency]: {
                    ...c.pockets[currency],
                    available: addMoney(c.pockets[currency].available, delta),
                  },
                },
                overdrafts: [
                  ...(c.overdrafts ?? []),
                  {
                    id: `od-${Date.now()}`,
                    currency,
                    amount: delta,
                    reason,
                    approvedBy: actor,
                    approvedAt: ts,
                  },
                ],
              }
            : c,
        ),
      },
    }));
  },

  reservePocket: (branchId, customerId, currency, amountStr) => {
    const delta = createMoney(amountStr, currency);
    const customer = get().customersByBranch[branchId].find(
      (c) => c.id === customerId,
    );
    if (!customer) throw new Error("Sender customer not found");
    const nextAvail = subMoney(customer.pockets[currency].available, delta);
    if (Number(nextAvail.amount) < 0) {
      throw new Error(`Insufficient ${currency} Available balance`);
    }
    const nextRes = addMoney(customer.pockets[currency].reserved, delta);
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) =>
          c.id === customerId
            ? {
                ...c,
                pockets: {
                  ...c.pockets,
                  [currency]: { available: nextAvail, reserved: nextRes },
                },
              }
            : c,
        ),
      },
    }));
  },

  consumeReserved: (branchId, customerId, currency, amountStr) => {
    const delta = createMoney(amountStr, currency);
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) => {
          if (c.id !== customerId) return c;
          const nextRes = subMoney(c.pockets[currency].reserved, delta);
          const clampedRes =
            Number(nextRes.amount) < 0 ? createMoney("0.00", currency) : nextRes;
          return {
            ...c,
            pockets: {
              ...c.pockets,
              [currency]: {
                ...c.pockets[currency],
                reserved: clampedRes,
              },
            },
          };
        }),
      },
    }));
  },

  releaseReserved: (branchId, customerId, currency, amountStr) => {
    const delta = createMoney(amountStr, currency);
    set((state) => ({
      customersByBranch: {
        ...state.customersByBranch,
        [branchId]: state.customersByBranch[branchId].map((c) => {
          if (c.id !== customerId) return c;
          const nextRes = subMoney(c.pockets[currency].reserved, delta);
          if (Number(nextRes.amount) < 0) return c;
          return {
            ...c,
            pockets: {
              ...c.pockets,
              [currency]: {
                available: addMoney(c.pockets[currency].available, delta),
                reserved: nextRes,
              },
            },
          };
        }),
      },
    }));
  },
}));

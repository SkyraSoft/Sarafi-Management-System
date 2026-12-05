import Decimal from "decimal.js";
import { create } from "zustand";
import type { BranchId } from "@/config/branches";
import type { CurrencyCode } from "@/config/currencies";
import { createMoney } from "@/lib/money";
import {
  INITIAL_ACQUISITIONS,
  INITIAL_DAMAGED_POLICIES,
  INITIAL_INTER_LOCATION_POSITIONS,
  INITIAL_PARTNERS,
  INITIAL_PARTNER_STATEMENTS,
  INITIAL_SETTLEMENT_TRANCHES,
  INITIAL_SOURCE1_POOLS,
  INITIAL_SOURCE2_EXPOSURES,
  INITIAL_VALUATIONS,
  type BranchPair,
  type CurrencyAcquisitionRecord,
  type DamagedRetailPolicyRecord,
  type InterLocationPosition,
  type PartnerOfficeRecord,
  type PartnerStatementLine,
  type SettlementTrancheRecord,
  type Source1WacPool,
  type Source2ExposureRecord,
  type UnrealizedValuationRecord,
} from "@/mock/hq-treasury";

interface HqFinanceState {
  interLocationPositions: InterLocationPosition[];
  settlementTranches: SettlementTrancheRecord[];
  damagedPolicies: DamagedRetailPolicyRecord[];
  source1Pools: Record<CurrencyCode, Source1WacPool>;
  acquisitions: CurrencyAcquisitionRecord[];
  source2Exposures: Source2ExposureRecord[];
  valuations: UnrealizedValuationRecord[];
  partners: PartnerOfficeRecord[];
  partnerStatements: PartnerStatementLine[];

  recordSettlementTranche: (input: {
    pair: BranchPair;
    fromBranch: BranchId;
    toBranch: BranchId;
    currency: CurrencyCode;
    amountStr: string;
    method: "Internal Bank Wire" | "Physical Treasury CIT";
    bankRef?: string;
    actor: string;
  }) => { ok: boolean; error?: string; tranche?: SettlementTrancheRecord };

  recordDamagedPolicy: (input: {
    branch: BranchId;
    currency: CurrencyCode;
    faceAmountStr: string;
    carryingAmountStr: string;
    policyMode: DamagedRetailPolicyRecord["policyMode"];
    notes: string;
    actor: string;
  }) => DamagedRetailPolicyRecord;

  recordCurrencyAcquisition: (input: {
    currency: CurrencyCode;
    acquiredAmountStr: string;
    paidAmountStr: string;
    supplier: string;
    actor: string;
  }) => CurrencyAcquisitionRecord;

  settleSource2Replenishment: (input: {
    exposureId: string;
    replenishmentCostStr: string;
    actor: string;
  }) => Source2ExposureRecord | null;

  postPeriodEndValuation: (input: {
    currency: CurrencyCode;
    closingRateStr: string;
    actor: string;
  }) => UnrealizedValuationRecord;

  addOrUpdatePartner: (partner: Omit<PartnerOfficeRecord, "id"> & { id?: string }) => PartnerOfficeRecord;

  matchStatementLine: (lineId: string) => void;

  resolveStatementDiscrepancy: (input: {
    lineId: string;
    reason: string;
    actor: string;
  }) => void;
}

export const useHqFinanceStore = create<HqFinanceState>((set, get) => ({
  interLocationPositions: INITIAL_INTER_LOCATION_POSITIONS,
  settlementTranches: INITIAL_SETTLEMENT_TRANCHES,
  damagedPolicies: INITIAL_DAMAGED_POLICIES,
  source1Pools: INITIAL_SOURCE1_POOLS,
  acquisitions: INITIAL_ACQUISITIONS,
  source2Exposures: INITIAL_SOURCE2_EXPOSURES,
  valuations: INITIAL_VALUATIONS,
  partners: INITIAL_PARTNERS,
  partnerStatements: INITIAL_PARTNER_STATEMENTS,

  recordSettlementTranche: (input) => {
    const amt = new Decimal(input.amountStr);
    if (!amt.isFinite() || amt.lte(0)) {
      return { ok: false, error: "Amount must be greater than zero." };
    }
    const pos = get().interLocationPositions.find(
      (p) => p.pair === input.pair && p.currency === input.currency,
    );
    if (!pos) {
      return {
        ok: false,
        error: `No active clearing position for ${input.pair} in ${input.currency}.`,
      };
    }
    const currentOut = new Decimal(pos.outstandingAmount.amount);
    if (amt.gt(currentOut)) {
      return {
        ok: false,
        error: `Tranche (${amt.toFixed(2)}) exceeds outstanding clearing (${currentOut.toFixed(2)} ${input.currency}).`,
      };
    }

    const seq = 102 + get().settlementTranches.length;
    const tranche: SettlementTrancheRecord = {
      id: `set-tr-${seq}-${Date.now()}`,
      ref: `SET-${input.fromBranch.slice(0, 3).toUpperCase()}-${seq}`,
      pair: input.pair,
      fromBranch: input.fromBranch,
      toBranch: input.toBranch,
      currency: input.currency,
      amount: createMoney(amt.toFixed(2), input.currency),
      method: input.method,
      bankRef: input.bankRef?.trim() || undefined,
      status: "Pending Inter-Location Settlement",
      recordedBy: input.actor,
      recordedAt: new Date().toISOString().slice(0, 16).replace("T", " "),
    };

    const nextOut = currentOut.sub(amt);
    set((state) => ({
      interLocationPositions: state.interLocationPositions.map((p) =>
        p.id === pos.id
          ? { ...p, outstandingAmount: createMoney(nextOut.toFixed(2), input.currency) }
          : p,
      ),
      settlementTranches: [tranche, ...state.settlementTranches],
    }));

    return { ok: true, tranche };
  },

  recordDamagedPolicy: (input) => {
    const seq = get().damagedPolicies.length + 1;
    const rec: DamagedRetailPolicyRecord = {
      id: `dmg-pol-${seq}-${Date.now()}`,
      ref: `DMG-POL-${String(seq).padStart(2, "0")}`,
      branch: input.branch,
      currency: input.currency,
      faceAmount: createMoney(new Decimal(input.faceAmountStr).toFixed(2), input.currency),
      carryingAmount: createMoney(
        new Decimal(input.carryingAmountStr).toFixed(2),
        input.currency,
      ),
      policyMode: input.policyMode,
      notes: input.notes.trim(),
      approvedBy: input.actor,
      approvedAt: new Date().toISOString().slice(0, 16).replace("T", " "),
    };
    set((state) => ({
      damagedPolicies: [rec, ...state.damagedPolicies],
    }));
    return rec;
  },

  recordCurrencyAcquisition: (input) => {
    const pool = get().source1Pools[input.currency];
    const acqQty = new Decimal(input.acquiredAmountStr);
    const paidAmt = new Decimal(input.paidAmountStr);
    const prevQty = new Decimal(pool.quantity.amount);
    const prevCost = new Decimal(pool.totalCostBasis.amount);

    const newQty = prevQty.add(acqQty);
    const newCost = prevCost.add(paidAmt);

    // Documented Case 23 Moving WAC formula
    const execRate =
      pool.wacFormulaMode === "qty_over_cost"
        ? acqQty.div(paidAmt)
        : paidAmt.div(acqQty);
    const newWac =
      pool.wacFormulaMode === "qty_over_cost"
        ? newQty.div(newCost)
        : newCost.div(newQty);

    const ts = new Date().toISOString().slice(0, 16).replace("T", " ");
    const seq = 1001 + get().acquisitions.length;
    const acq: CurrencyAcquisitionRecord = {
      id: `acq-${seq}-${Date.now()}`,
      ref: `ACQ-${input.currency}-${seq}`,
      currency: input.currency,
      acquiredAmount: createMoney(acqQty.toFixed(2), input.currency),
      paidAmount: createMoney(paidAmt.toFixed(2), pool.costCurrency),
      costCurrency: pool.costCurrency,
      executionRate: execRate.toFixed(4),
      resultingWac: newWac.toFixed(4),
      supplier: input.supplier.trim() || "Wholesale FX Counterparty",
      recordedBy: input.actor,
      recordedAt: ts,
    };

    set((state) => ({
      source1Pools: {
        ...state.source1Pools,
        [input.currency]: {
          ...pool,
          quantity: createMoney(newQty.toFixed(2), input.currency),
          totalCostBasis: createMoney(newCost.toFixed(2), pool.costCurrency),
          movingWac: newWac.toFixed(4),
          lastUpdated: ts,
        },
      },
      acquisitions: [acq, ...state.acquisitions],
    }));

    return acq;
  },

  settleSource2Replenishment: (input) => {
    const existing = get().source2Exposures.find((e) => e.id === input.exposureId);
    if (!existing) return null;
    const consideration = new Decimal(existing.replenishmentConsideration.amount);
    const repCost = new Decimal(input.replenishmentCostStr);
    const diff = consideration.sub(repCost);
    const status: Source2ExposureRecord["status"] = diff.gte(0) ? "Realized" : "Adverse";
    const ts = new Date().toISOString().slice(0, 16).replace("T", " ");

    const updated: Source2ExposureRecord = {
      ...existing,
      status,
      replenishmentCost: createMoney(repCost.toFixed(2), existing.marginCurrency),
      economicOutcome: createMoney(diff.toFixed(2), existing.marginCurrency),
      settledBy: input.actor,
      settledAt: ts,
    };

    set((state) => ({
      source2Exposures: state.source2Exposures.map((e) =>
        e.id === existing.id ? updated : e,
      ),
    }));
    return updated;
  },

  postPeriodEndValuation: (input) => {
    const pool = get().source1Pools[input.currency];
    const qty = new Decimal(pool.quantity.amount);
    const wac = new Decimal(pool.movingWac);
    const closing = new Decimal(input.closingRateStr);

    // Unrealized adjustment in margin currency (never mixed across currencies):
    // For PKR (qty_over_cost, AED/PKR margin currency = PKR): qty * (closing - wac) / closing (or carrying diff)
    // Wait: Case 25 uses difference between carrying WAC and closing rate on Source 1 pool in margin currency
    const pairLabel =
      input.currency === "SAR"
        ? "SAR/PKR"
        : "AED/PKR";
    const marginCurrency: CurrencyCode = "PKR";

    let adj = new Decimal(0);
    if (pool.wacFormulaMode === "cost_over_qty") {
      // AED or SAR pool whose cost basis is in PKR: qty * (closingRate - movingWac)
      adj = qty.mul(closing.sub(wac));
    } else {
      // PKR pool whose WAC is PKR/AED: costBasis * (closing - wac)
      const costBasis = new Decimal(pool.totalCostBasis.amount);
      adj = costBasis.mul(closing.sub(wac));
    }

    const ts = new Date().toISOString().slice(0, 16).replace("T", " ");
    const seq = get().valuations.length + 1;
    const rec: UnrealizedValuationRecord = {
      id: `val-${seq}-${Date.now()}`,
      ref: `VAL-2026-12-${input.currency}-${seq}`,
      currency: input.currency,
      pairLabel,
      marginCurrency,
      poolQuantity: pool.quantity,
      carryingWac: pool.movingWac,
      closingRate: closing.toFixed(4),
      unrealizedAdjustment: createMoney(adj.toFixed(2), marginCurrency),
      od11Note: "Proposed default, OD-11 open",
      postedBy: input.actor,
      postedAt: ts,
    };

    set((state) => ({
      valuations: [rec, ...state.valuations],
    }));
    return rec;
  },

  addOrUpdatePartner: (partner) => {
    if (partner.id) {
      const updated: PartnerOfficeRecord = { ...partner, id: partner.id };
      set((state) => ({
        partners: state.partners.map((p) => (p.id === partner.id ? updated : p)),
      }));
      return updated;
    }
    const created: PartnerOfficeRecord = {
      ...partner,
      id: `prt-${Date.now()}`,
    };
    set((state) => ({
      partners: [created, ...state.partners],
    }));
    return created;
  },

  matchStatementLine: (lineId) => {
    set((state) => ({
      partnerStatements: state.partnerStatements.map((l) =>
        l.id === lineId && l.status === "Pending Match"
          ? { ...l, status: "Matched" as const }
          : l,
      ),
    }));
  },

  resolveStatementDiscrepancy: ({ lineId, reason, actor }) => {
    set((state) => ({
      partnerStatements: state.partnerStatements.map((l) =>
        l.id === lineId
          ? {
              ...l,
              status: "Matched" as const,
              resolutionReason: reason.trim(),
              resolvedBy: actor,
            }
          : l,
      ),
    }));
  },
}));

import Decimal from "decimal.js";
import { create } from "zustand";
import type { TimelineEvent } from "@/components/sarafi";
import { BRANCH_IDS, type BranchId } from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { createMoney, subMoney, type Money } from "@/lib/money";
import { getBranchCashPositions } from "@/mock/branch-dashboard";
import { getBranchTodayIso } from "@/mock/loans";
import { MOCK_EMPLOYEE_SESSION } from "@/mock/session";

export type LogicalSourceNum = 1 | 2 | 3;

export type CashPostingLocation =
  | { kind: "acting_drawer" }
  | { kind: "drawer"; drawerId: string }
  | { kind: "main_safe" }
  | { kind: "usable_cash_out" }
  | {
      kind: "damaged_bucket";
      noteCondition: "Normal" | "Damaged";
      carryingValue?: string;
      serialNumber?: string;
      isCounterfeit?: boolean;
      notes?: string;
    }
  | { kind: "bank"; bankAccountId: string };

export interface CashPostingInput {
  location: CashPostingLocation;
  currency: CurrencyCode;
  /** Signed decimal string: positive = IN, negative = OUT */
  delta: string;
  source: LogicalSourceNum;
}

export interface ConcreteCashPosting {
  locationKind: "drawer" | "main_safe" | "damaged_bucket" | "bank";
  locationId?: string;
  currency: CurrencyCode;
  delta: string;
  source: LogicalSourceNum;
}

export interface CashDrawerState {
  id: string;
  tellerName: string;
  amount: Money;
}

export interface DamagedBucketItem {
  id: string;
  noteCondition: "Normal" | "Damaged";
  amount: Money;
  carryingValue: Money;
  serialNumber?: string;
  isCounterfeit?: boolean;
  notes: string;
  createdAt: string;
}

export interface CitItem {
  id: string;
  ref: string;
  amount: Money;
  status: "In Transit" | "Confirmed";
  createdAt: string;
}

export interface BankAccountLive {
  id: string;
  accountName: string;
  usableBankBalance: Money;
  unmatchedSuspense: Money;
  allocation: {
    source1: Money;
    source2: Money;
    source3: Money;
  };
}

export interface CurrencyCashState {
  currency: CurrencyCode;
  drawers: CashDrawerState[];
  mainSafe: Money;
  damagedBucket: DamagedBucketItem[];
  cit: CitItem[];
  bankAccounts: BankAccountLive[];
  allocation: {
    source1: Money;
    source2: Money;
    source3: Money;
  };
}

export type VaultMovementType =
  | "Drawer-to-Safe Sweep"
  | "Safe-to-Drawer Sweep"
  | "Vault-to-Bank Deposit"
  | "CIT Dispatch"
  | "CIT Confirmed"
  | "Damaged Note Purchase"
  | "Counterfeit Confiscation"
  | "Loan Payable Inflow"
  | "Loan Payable Repayment"
  | "Bank Wire Dispatch"
  | "Bank Wire Refund";

export interface VaultMovementRecord {
  id: string;
  ref: string;
  branch: BranchId;
  currency: CurrencyCode;
  timestamp: string;
  type: VaultMovementType;
  fromLocation: string;
  toLocation: string;
  amount: Money;
  sourceTag: string;
  staff: string;
  status: string;
  timeline: TimelineEvent[];
}

export type LoanPayableStatus =
  | "Pending HQ approval"
  | "Active"
  | "Partially Repaid"
  | "Repaid"
  | "Rejected";

export interface LoanPayableRecord {
  id: string;
  ref: string;
  branch: BranchId;
  lender: string;
  currency: CurrencyCode;
  originalAmount: Money;
  outstandingAmount: Money;
  dueDate: string;
  receivingLocationKind: "main_safe" | "bank";
  receivingLocationId?: string;
  receivingLocationLabel: string;
  status: LoanPayableStatus;
  createdAt: string;
  timeline: TimelineEvent[];
}

function nowStamp(): string {
  const d = new Date();
  return `Today ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
}

function buildInitialPositions(): Record<
  BranchId,
  Record<CurrencyCode, CurrencyCashState>
> {
  const result = {} as Record<BranchId, Record<CurrencyCode, CurrencyCashState>>;

  for (const branchId of BRANCH_IDS) {
    const seed = getBranchCashPositions(branchId);
    const branchMap = {} as Record<CurrencyCode, CurrencyCashState>;

    for (const ccy of CURRENCY_CODES) {
      const pos = seed[ccy];
      const totalUsable = new Decimal(pos.usablePhysicalCash.amount);
      const source2Amt = totalUsable
        .mul("0.30")
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
      const source1Amt = totalUsable.sub(source2Amt);

      const damagedBucket: DamagedBucketItem[] =
        new Decimal(pos.damagedBucket.amount).gt(0)
          ? [
              {
                id: `dmg-${branchId}-${ccy}-1`,
                noteCondition: "Damaged",
                amount: pos.damagedBucket,
                carryingValue: pos.damagedBucket,
                notes: "Torn / soiled notes quarantined from counter",
                createdAt: "Seeded",
              },
            ]
          : [];

      const cit: CitItem[] = new Decimal(pos.cit.amount).gt(0)
        ? [
            {
              id: `cit-${branchId}-${ccy}-1`,
              ref: `CIT-${branchId.slice(0, 3).toUpperCase()}-${ccy}-312`,
              amount: pos.cit,
              status: "In Transit",
              createdAt: "Yesterday 16:00",
            },
          ]
        : [];

      const banks: BankAccountLive[] = pos.bankAccounts.map((b) => ({
        id: b.id,
        accountName: b.accountName,
        usableBankBalance: b.usableBankBalance,
        unmatchedSuspense: createMoney("0.00", ccy),
        allocation: {
          source1: b.usableBankBalance,
          source2: createMoney("0.00", ccy),
          source3: createMoney("0.00", ccy),
        },
      }));
      if (banks.length === 1) {
        banks.push({
          id: "b-2",
          accountName: "Branch Bank Account 2",
          usableBankBalance: createMoney("0.00", ccy),
          unmatchedSuspense: createMoney("0.00", ccy),
          allocation: {
            source1: createMoney("0.00", ccy),
            source2: createMoney("0.00", ccy),
            source3: createMoney("0.00", ccy),
          },
        });
      }

      branchMap[ccy] = {
        currency: ccy,
        drawers: pos.drawers.map((d) => ({ ...d })),
        mainSafe: pos.mainSafe,
        damagedBucket,
        cit,
        bankAccounts: banks,
        allocation: {
          source1: createMoney(source1Amt.toFixed(2), ccy),
          source2: createMoney(source2Amt.toFixed(2), ccy),
          source3: createMoney("0.00", ccy),
        },
      };
    }
    result[branchId] = branchMap;
  }

  return result;
}

function buildInitialMovements(): VaultMovementRecord[] {
  return [
    {
      id: "mv-1",
      ref: "MV-UAE-901",
      branch: "UAE",
      currency: "AED",
      timestamp: "Today 09:15",
      type: "Drawer-to-Safe Sweep",
      fromLocation: "Drawer 1 (Counter A)",
      toLocation: "Main Safe",
      amount: createMoney("25000.00", "AED"),
      sourceTag: "Physical Location Transfer",
      staff: "Tariq Aziz + Sana Malik + Amir Qureshi",
      status: "Completed",
      timeline: [
        {
          id: "mv1-tl-1",
          timestamp: "Today 09:15",
          actor: "Tariq Aziz / Sana Malik / Amir Qureshi",
          title: "Drawer-to-Safe Sweep",
          detail: "AED 25,000.00 swept from Drawer 1 to Main Safe.",
          status: "Completed",
        },
      ],
    },
    {
      id: "mv-2",
      ref: "MV-PAK-902",
      branch: "Pakistan",
      currency: "PKR",
      timestamp: "Today 10:00",
      type: "Vault-to-Bank Deposit",
      fromLocation: "Main Safe",
      toLocation: "Branch Bank Account 1",
      amount: createMoney("1000000.00", "PKR"),
      sourceTag: "Source 1",
      staff: "Amir Qureshi",
      status: "Completed",
      timeline: [
        {
          id: "mv2-tl-1",
          timestamp: "Today 10:00",
          actor: "Amir Qureshi",
          title: "Vault-to-Bank Deposit",
          detail: "PKR 1,000,000.00 deposited to Branch Bank Account 1.",
          status: "Completed",
        },
      ],
    },
    {
      id: "mv-3",
      ref: "MV-KSA-903",
      branch: "KSA",
      currency: "SAR",
      timestamp: "Yesterday 16:00",
      type: "CIT Dispatch",
      fromLocation: "Main Safe",
      toLocation: "CIT-KSA-SAR-312",
      amount: createMoney("40000.00", "SAR"),
      sourceTag: "In Transit",
      staff: "Amir Qureshi",
      status: "In Transit",
      timeline: [
        {
          id: "mv3-tl-1",
          timestamp: "Yesterday 16:00",
          actor: "Amir Qureshi",
          title: "CIT Dispatched",
          detail: "SAR 40,000.00 in transit.",
          status: "Pending",
        },
      ],
    },
  ];
}

function buildInitialLoanPayables(): LoanPayableRecord[] {
  const uaeToday = getBranchTodayIso("UAE");
  const pakToday = getBranchTodayIso("Pakistan");
  const ksaToday = getBranchTodayIso("KSA");

  return [
    {
      id: "lp-uae-1",
      ref: "LP-UAE-4301",
      branch: "UAE",
      lender: "Al-Bayan Liquidity Partner",
      currency: "AED",
      originalAmount: createMoney("50000.00", "AED"),
      outstandingAmount: createMoney("30000.00", "AED"),
      dueDate: uaeToday,
      receivingLocationKind: "main_safe",
      receivingLocationLabel: "Main Safe",
      status: "Partially Repaid",
      createdAt: "10 days ago",
      timeline: [
        {
          id: "lp-uae-1-tl",
          timestamp: "10 days ago",
          actor: "HQ Admin",
          title: "Loan Payable Approved (Source 3)",
          detail: "AED 50,000.00 borrowed; AED 20,000.00 repaid.",
          status: "Completed",
        },
      ],
    },
    {
      id: "lp-uae-2",
      ref: "LP-UAE-4302",
      branch: "UAE",
      lender: "Haji Abdullah Al-Mansoor",
      currency: "SAR",
      originalAmount: createMoney("25000.00", "SAR"),
      outstandingAmount: createMoney("25000.00", "SAR"),
      dueDate: "2026-12-20",
      receivingLocationKind: "bank",
      receivingLocationId: "b-1",
      receivingLocationLabel: "Branch Bank Account 1",
      status: "Active",
      createdAt: "3 days ago",
      timeline: [
        {
          id: "lp-uae-2-tl",
          timestamp: "3 days ago",
          actor: "HQ Admin",
          title: "Loan Payable Approved (Source 3)",
          detail: "SAR 25,000.00 received into Branch Bank Account 1.",
          status: "Completed",
        },
      ],
    },
    {
      id: "lp-pak-1",
      ref: "LP-PAK-4311",
      branch: "Pakistan",
      lender: "Lahore Bullion Associates",
      currency: "PKR",
      originalAmount: createMoney("2000000.00", "PKR"),
      outstandingAmount: createMoney("2000000.00", "PKR"),
      dueDate: pakToday,
      receivingLocationKind: "main_safe",
      receivingLocationLabel: "Main Safe",
      status: "Active",
      createdAt: "5 days ago",
      timeline: [
        {
          id: "lp-pak-1-tl",
          timestamp: "5 days ago",
          actor: "HQ Admin",
          title: "Loan Payable Approved (Source 3)",
          detail: "PKR 2,000,000.00 received in Main Safe.",
          status: "Completed",
        },
      ],
    },
    {
      id: "lp-pak-2",
      ref: "LP-PAK-4312",
      branch: "Pakistan",
      lender: "Crescent Liquidity Desk",
      currency: "AED",
      originalAmount: createMoney("15000.00", "AED"),
      outstandingAmount: createMoney("15000.00", "AED"),
      dueDate: "2026-12-22",
      receivingLocationKind: "main_safe",
      receivingLocationLabel: "Main Safe",
      status: "Active",
      createdAt: "2 days ago",
      timeline: [
        {
          id: "lp-pak-2-tl",
          timestamp: "2 days ago",
          actor: "HQ Admin",
          title: "Loan Payable Approved (Source 3)",
          detail: "AED 15,000.00 received in Main Safe.",
          status: "Completed",
        },
      ],
    },
    {
      id: "lp-ksa-1",
      ref: "LP-KSA-4321",
      branch: "KSA",
      lender: "Riyadh Trade Partners",
      currency: "SAR",
      originalAmount: createMoney("60000.00", "SAR"),
      outstandingAmount: createMoney("60000.00", "SAR"),
      dueDate: ksaToday,
      receivingLocationKind: "main_safe",
      receivingLocationLabel: "Main Safe",
      status: "Active",
      createdAt: "4 days ago",
      timeline: [
        {
          id: "lp-ksa-1-tl",
          timestamp: "4 days ago",
          actor: "HQ Admin",
          title: "Loan Payable Approved (Source 3)",
          detail: "SAR 60,000.00 received in Main Safe.",
          status: "Completed",
        },
      ],
    },
    {
      id: "lp-ksa-2",
      ref: "LP-KSA-4322",
      branch: "KSA",
      lender: "Jeddah Reserve Pool",
      currency: "AED",
      originalAmount: createMoney("20000.00", "AED"),
      outstandingAmount: createMoney("20000.00", "AED"),
      dueDate: "2026-12-25",
      receivingLocationKind: "bank",
      receivingLocationId: "b-1",
      receivingLocationLabel: "Branch Bank Account 1",
      status: "Active",
      createdAt: "2 days ago",
      timeline: [
        {
          id: "lp-ksa-2-tl",
          timestamp: "2 days ago",
          actor: "HQ Admin",
          title: "Loan Payable Approved (Source 3)",
          detail: "AED 20,000.00 received in Branch Bank Account 1.",
          status: "Completed",
        },
      ],
    },
  ];
}

export function computeUsablePhysicalCash(state: CurrencyCashState): Money {
  let total = new Decimal(state.mainSafe.amount);
  for (const d of state.drawers) {
    total = total.add(new Decimal(d.amount.amount));
  }
  return createMoney(total.toFixed(2), state.currency);
}

export function computeReconciliation(state: CurrencyCashState): {
  reconciled: boolean;
  label: string;
  diff: Money;
} {
  const physical = new Decimal(computeUsablePhysicalCash(state).amount);
  const allocSum = new Decimal(state.allocation.source1.amount)
    .add(new Decimal(state.allocation.source2.amount))
    .add(new Decimal(state.allocation.source3.amount));
  const diff = physical.sub(allocSum);
  const reconciled = diff.abs().lt("0.005");
  return {
    reconciled,
    label: reconciled
      ? "Reconciled"
      : `Difference: ${state.currency} ${diff.toFixed(2)}`,
    diff: createMoney(diff.toFixed(2), state.currency),
  };
}

function updateSourceAllocation(
  alloc: { source1: Money; source2: Money; source3: Money },
  ccy: CurrencyCode,
  source: LogicalSourceNum,
  delta: Decimal,
): { ok: true; next: { source1: Money; source2: Money; source3: Money } } | { ok: false; error: string } {
  const s = {
    1: new Decimal(alloc.source1.amount),
    2: new Decimal(alloc.source2.amount),
    3: new Decimal(alloc.source3.amount),
  };

  if (delta.gte(0)) {
    s[source] = s[source].add(delta);
  } else {
    let rem = delta.abs();
    // Deduct from requested source first, then cascade if needed (e.g. vault-to-bank)
    const order: LogicalSourceNum[] = [source, 1, 2, 3].filter(
      (v, i, a) => a.indexOf(v) === i,
    ) as LogicalSourceNum[];
    for (const k of order) {
      if (rem.lte(0)) break;
      const take = Decimal.min(s[k], rem);
      s[k] = s[k].sub(take);
      rem = rem.sub(take);
    }
    if (rem.gt(0)) {
      return {
        ok: false,
        error: `Insufficient ${ccy} allocation for outflow.`,
      };
    }
  }

  return {
    ok: true,
    next: {
      source1: createMoney(s[1].toFixed(2), ccy),
      source2: createMoney(s[2].toFixed(2), ccy),
      source3: createMoney(s[3].toFixed(2), ccy),
    },
  };
}

export function negatePostings(
  postings: ConcreteCashPosting[],
): CashPostingInput[] {
  return postings.map((p) => ({
    location:
      p.locationKind === "drawer"
        ? { kind: "drawer", drawerId: p.locationId ?? "d-1" }
        : p.locationKind === "main_safe"
          ? { kind: "main_safe" }
          : p.locationKind === "bank"
            ? { kind: "bank", bankAccountId: p.locationId ?? "b-1" }
            : { kind: "damaged_bucket", noteCondition: "Damaged" },
    currency: p.currency,
    delta: new Decimal(p.delta).neg().toFixed(2),
    source: p.source,
  }));
}

interface CashStoreState {
  positions: Record<BranchId, Record<CurrencyCode, CurrencyCashState>>;
  movements: VaultMovementRecord[];
  loanPayables: LoanPayableRecord[];

  applyPostings: (
    branchId: BranchId,
    postings: CashPostingInput[],
  ) =>
    | { ok: true; concretePostings: ConcreteCashPosting[] }
    | { ok: false; error: string };

  addMovement: (
    input: Omit<VaultMovementRecord, "id" | "ref" | "timestamp" | "timeline"> & {
      detail?: string;
    },
  ) => VaultMovementRecord;

  sweepCash: (input: {
    branchId: BranchId;
    currency: CurrencyCode;
    drawerId: string;
    direction: "Drawer to Safe" | "Safe to Drawer";
    amountStr: string;
    staff1Name: string;
    staff2Name: string;
    managerName: string;
  }) => { ok: true; movement: VaultMovementRecord } | { ok: false; error: string };

  vaultToBankDeposit: (input: {
    branchId: BranchId;
    currency: CurrencyCode;
    bankAccountId: string;
    amountStr: string;
    staff: string;
  }) => { ok: true; movement: VaultMovementRecord } | { ok: false; error: string };

  dispatchCit: (input: {
    branchId: BranchId;
    currency: CurrencyCode;
    amountStr: string;
    staff: string;
  }) => { ok: true; cit: CitItem } | { ok: false; error: string };

  confirmCitToBank: (input: {
    branchId: BranchId;
    currency: CurrencyCode;
    citId: string;
    bankAccountId: string;
    staff: string;
  }) => { ok: true } | { ok: false; error: string };

  recordCounterfeit: (input: {
    branchId: BranchId;
    currency: CurrencyCode;
    faceValueStr: string;
    serialNumber: string;
    notes: string;
    staff: string;
  }) => void;

  createLoanPayableRequest: (input: {
    branchId: BranchId;
    lender: string;
    currency: CurrencyCode;
    amountStr: string;
    dueDate: string;
    receivingLocationKind: "main_safe" | "bank";
    receivingLocationId?: string;
    receivingLocationLabel: string;
    staff: string;
  }) => LoanPayableRecord;

  resolveLoanPayableHq: (
    id: string,
    approved: boolean,
    actor: string,
  ) => { ok: true; record: LoanPayableRecord } | { ok: false; error: string };

  repayLoanPayable: (input: {
    id: string;
    amountStr: string;
    payingLocationKind: "main_safe" | "bank";
    payingBankAccountId?: string;
    payingLocationLabel: string;
    staff: string;
  }) => { ok: true; record: LoanPayableRecord } | { ok: false; error: string };
}

export const useCashStore = create<CashStoreState>((set, get) => ({
  positions: buildInitialPositions(),
  movements: buildInitialMovements(),
  loanPayables: buildInitialLoanPayables(),

  applyPostings: (branchId, postings) => {
    const branchPositions = get().positions[branchId];
    // Clone per-currency states we touch
    const draft: Record<CurrencyCode, CurrencyCashState> = {
      AED: structuredClone(branchPositions.AED),
      PKR: structuredClone(branchPositions.PKR),
      SAR: structuredClone(branchPositions.SAR),
    };
    const concretePostings: ConcreteCashPosting[] = [];

    for (const p of postings) {
      const cState = draft[p.currency];
      const delta = new Decimal(p.delta);
      if (delta.eq(0)) continue;

      if (p.location.kind === "acting_drawer" || p.location.kind === "drawer") {
        const targetId =
          p.location.kind === "acting_drawer"
            ? MOCK_EMPLOYEE_SESSION.drawerId
            : p.location.drawerId;
        const drawer =
          cState.drawers.find((d) => d.id === targetId) ?? cState.drawers[0];
        if (!drawer) {
          return { ok: false, error: `No drawer found for ${p.currency}.` };
        }
        const nextAmt = new Decimal(drawer.amount.amount).add(delta);
        if (nextAmt.lt(0)) {
          return {
            ok: false,
            error: `Insufficient balance in ${drawer.tellerName} (${p.currency} ${drawer.amount.amount}).`,
          };
        }
        drawer.amount = createMoney(nextAmt.toFixed(2), p.currency);
        const allocRes = updateSourceAllocation(
          cState.allocation,
          p.currency,
          p.source,
          delta,
        );
        if (!allocRes.ok) return allocRes;
        cState.allocation = allocRes.next;
        concretePostings.push({
          locationKind: "drawer",
          locationId: drawer.id,
          currency: p.currency,
          delta: delta.toFixed(2),
          source: p.source,
        });
      } else if (p.location.kind === "main_safe") {
        const nextSafe = new Decimal(cState.mainSafe.amount).add(delta);
        if (nextSafe.lt(0)) {
          return {
            ok: false,
            error: `Insufficient Main Safe balance (${p.currency} ${cState.mainSafe.amount}).`,
          };
        }
        cState.mainSafe = createMoney(nextSafe.toFixed(2), p.currency);
        const allocRes = updateSourceAllocation(
          cState.allocation,
          p.currency,
          p.source,
          delta,
        );
        if (!allocRes.ok) return allocRes;
        cState.allocation = allocRes.next;
        concretePostings.push({
          locationKind: "main_safe",
          currency: p.currency,
          delta: delta.toFixed(2),
          source: p.source,
        });
      } else if (p.location.kind === "usable_cash_out") {
        if (delta.gt(0)) {
          return {
            ok: false,
            error: "usable_cash_out only supports negative deltas.",
          };
        }
        let rem = delta.abs();
        const totalUsable = new Decimal(computeUsablePhysicalCash(cState).amount);
        if (rem.gt(totalUsable)) {
          return {
            ok: false,
            error: `Insufficient Usable Physical Cash (${p.currency} ${totalUsable.toFixed(2)}).`,
          };
        }
        // Acting drawer first, then other drawers in listed order, then Main Safe
        const actingId = MOCK_EMPLOYEE_SESSION.drawerId;
        const orderedDrawers = [
          ...cState.drawers.filter((d) => d.id === actingId),
          ...cState.drawers.filter((d) => d.id !== actingId),
        ];
        for (const d of orderedDrawers) {
          if (rem.lte(0)) break;
          const avail = new Decimal(d.amount.amount);
          const take = Decimal.min(avail, rem);
          if (take.gt(0)) {
            d.amount = createMoney(avail.sub(take).toFixed(2), p.currency);
            rem = rem.sub(take);
            concretePostings.push({
              locationKind: "drawer",
              locationId: d.id,
              currency: p.currency,
              delta: take.neg().toFixed(2),
              source: p.source,
            });
          }
        }
        if (rem.gt(0)) {
          const safeAvail = new Decimal(cState.mainSafe.amount);
          cState.mainSafe = createMoney(
            safeAvail.sub(rem).toFixed(2),
            p.currency,
          );
          concretePostings.push({
            locationKind: "main_safe",
            currency: p.currency,
            delta: rem.neg().toFixed(2),
            source: p.source,
          });
        }
        const allocRes = updateSourceAllocation(
          cState.allocation,
          p.currency,
          p.source,
          delta,
        );
        if (!allocRes.ok) return allocRes;
        cState.allocation = allocRes.next;
      } else if (p.location.kind === "damaged_bucket") {
        const loc = p.location;
        if (delta.gt(0)) {
          const amtMoney = createMoney(delta.toFixed(2), p.currency);
          const carryMoney = createMoney(
            new Decimal(loc.carryingValue ?? delta.toFixed(2)).toFixed(2),
            p.currency,
          );
          cState.damagedBucket.unshift({
            id: `dmg-${branchId}-${p.currency}-${Date.now()}-${cState.damagedBucket.length}`,
            noteCondition: loc.noteCondition,
            amount: amtMoney,
            carryingValue: carryMoney,
            serialNumber: loc.serialNumber,
            isCounterfeit: loc.isCounterfeit,
            notes: loc.notes ?? "Damaged note quarantine",
            createdAt: nowStamp(),
          });
        } else {
          // Reversal removes the most recent matching damaged item or adds a negative adjustment
          const idx = cState.damagedBucket.findIndex(
            (b) =>
              new Decimal(b.amount.amount).eq(delta.abs()) && !b.isCounterfeit,
          );
          if (idx >= 0) cState.damagedBucket.splice(idx, 1);
        }
        concretePostings.push({
          locationKind: "damaged_bucket",
          currency: p.currency,
          delta: delta.toFixed(2),
          source: p.source,
        });
      } else if (p.location.kind === "bank") {
        const bankId = p.location.bankAccountId;
        const bank = cState.bankAccounts.find((b) => b.id === bankId);
        if (!bank) {
          return {
            ok: false,
            error: `Branch bank account ${bankId} (${p.currency}) not found.`,
          };
        }
        const nextBank = new Decimal(bank.usableBankBalance.amount).add(delta);
        if (nextBank.lt(0)) {
          return {
            ok: false,
            error: `Insufficient Usable Bank Balance in ${bank.accountName} (${p.currency} ${bank.usableBankBalance.amount}).`,
          };
        }
        bank.usableBankBalance = createMoney(nextBank.toFixed(2), p.currency);
        const allocRes = updateSourceAllocation(
          bank.allocation,
          p.currency,
          p.source,
          delta,
        );
        if (!allocRes.ok) return allocRes;
        bank.allocation = allocRes.next;
        concretePostings.push({
          locationKind: "bank",
          locationId: bank.id,
          currency: p.currency,
          delta: delta.toFixed(2),
          source: p.source,
        });
      }
    }

    set((state) => ({
      positions: {
        ...state.positions,
        [branchId]: draft,
      },
    }));

    return { ok: true, concretePostings };
  },

  addMovement: (input) => {
    const seq = 905 + get().movements.length;
    const prefix = input.branch.slice(0, 3).toUpperCase();
    const ref = `MV-${prefix}-${seq}`;
    const ts = nowStamp();
    const created: VaultMovementRecord = {
      id: `mv-${Date.now()}-${seq}`,
      ref,
      branch: input.branch,
      currency: input.currency,
      timestamp: ts,
      type: input.type,
      fromLocation: input.fromLocation,
      toLocation: input.toLocation,
      amount: input.amount,
      sourceTag: input.sourceTag,
      staff: input.staff,
      status: input.status,
      timeline: [
        {
          id: `${ref}-tl-1`,
          timestamp: ts,
          actor: input.staff,
          title: input.type,
          detail:
            input.detail ??
            `${input.fromLocation} -> ${input.toLocation} (${input.amount.currency} ${input.amount.amount})`,
          status: input.status === "In Transit" ? "Pending" : "Completed",
        },
      ],
    };
    set((state) => ({ movements: [created, ...state.movements] }));
    return created;
  },

  sweepCash: ({
    branchId,
    currency,
    drawerId,
    direction,
    amountStr,
    staff1Name,
    staff2Name,
    managerName,
  }) => {
    const amt = new Decimal(amountStr).toFixed(2);
    const cState = get().positions[branchId][currency];
    const drawer = cState.drawers.find((d) => d.id === drawerId);
    if (!drawer) return { ok: false, error: "Drawer not found." };

    // Sweep moves cash between physical locations without changing Source allocation
    const fromLoc =
      direction === "Drawer to Safe" ? drawer.tellerName : "Main Safe";
    const toLoc =
      direction === "Drawer to Safe" ? "Main Safe" : drawer.tellerName;

    const postings: CashPostingInput[] =
      direction === "Drawer to Safe"
        ? [
            {
              location: { kind: "drawer", drawerId },
              currency,
              delta: `-${amt}`,
              source: 1,
            },
            {
              location: { kind: "main_safe" },
              currency,
              delta: amt,
              source: 1,
            },
          ]
        : [
            {
              location: { kind: "main_safe" },
              currency,
              delta: `-${amt}`,
              source: 1,
            },
            {
              location: { kind: "drawer", drawerId },
              currency,
              delta: amt,
              source: 1,
            },
          ];

    const res = get().applyPostings(branchId, postings);
    if (!res.ok) return res;

    const movement = get().addMovement({
      branch: branchId,
      currency,
      type:
        direction === "Drawer to Safe"
          ? "Drawer-to-Safe Sweep"
          : "Safe-to-Drawer Sweep",
      fromLocation: fromLoc,
      toLocation: toLoc,
      amount: createMoney(amt, currency),
      sourceTag: "Location Sweep",
      staff: `${staff1Name} + ${staff2Name} + ${managerName}`,
      status: "Completed",
    });
    return { ok: true, movement };
  },

  vaultToBankDeposit: ({ branchId, currency, bankAccountId, amountStr, staff }) => {
    const amt = new Decimal(amountStr).toFixed(2);
    const bank = get().positions[branchId][currency].bankAccounts.find(
      (b) => b.id === bankAccountId,
    );
    if (!bank) return { ok: false, error: "Bank account not found." };

    const res = get().applyPostings(branchId, [
      { location: { kind: "main_safe" }, currency, delta: `-${amt}`, source: 1 },
      {
        location: { kind: "bank", bankAccountId },
        currency,
        delta: amt,
        source: 1,
      },
    ]);
    if (!res.ok) return res;

    const movement = get().addMovement({
      branch: branchId,
      currency,
      type: "Vault-to-Bank Deposit",
      fromLocation: "Main Safe",
      toLocation: bank.accountName,
      amount: createMoney(amt, currency),
      sourceTag: "Source 1",
      staff,
      status: "Completed",
    });
    return { ok: true, movement };
  },

  dispatchCit: ({ branchId, currency, amountStr, staff }) => {
    const amt = new Decimal(amountStr).toFixed(2);
    const res = get().applyPostings(branchId, [
      { location: { kind: "main_safe" }, currency, delta: `-${amt}`, source: 1 },
    ]);
    if (!res.ok) return res;

    const seq = 320 + get().positions[branchId][currency].cit.length;
    const citRef = `CIT-${branchId.slice(0, 3).toUpperCase()}-${currency}-${seq}`;
    const citItem: CitItem = {
      id: `cit-${Date.now()}`,
      ref: citRef,
      amount: createMoney(amt, currency),
      status: "In Transit",
      createdAt: nowStamp(),
    };

    set((state) => {
      const nextPos = structuredClone(state.positions);
      nextPos[branchId][currency].cit.unshift(citItem);
      return { positions: nextPos };
    });

    get().addMovement({
      branch: branchId,
      currency,
      type: "CIT Dispatch",
      fromLocation: "Main Safe",
      toLocation: citRef,
      amount: createMoney(amt, currency),
      sourceTag: "In Transit",
      staff,
      status: "In Transit",
    });

    return { ok: true, cit: citItem };
  },

  confirmCitToBank: ({ branchId, currency, citId, bankAccountId, staff }) => {
    const cState = get().positions[branchId][currency];
    const citItem = cState.cit.find(
      (c) => c.id === citId && c.status === "In Transit",
    );
    if (!citItem) return { ok: false, error: "Open CIT item not found." };
    const bank = cState.bankAccounts.find((b) => b.id === bankAccountId);
    if (!bank) return { ok: false, error: "Bank account not found." };

    const res = get().applyPostings(branchId, [
      {
        location: { kind: "bank", bankAccountId },
        currency,
        delta: citItem.amount.amount,
        source: 1,
      },
    ]);
    if (!res.ok) return res;

    set((state) => {
      const nextPos = structuredClone(state.positions);
      const found = nextPos[branchId][currency].cit.find((c) => c.id === citId);
      if (found) found.status = "Confirmed";
      return { positions: nextPos };
    });

    get().addMovement({
      branch: branchId,
      currency,
      type: "CIT Confirmed",
      fromLocation: citItem.ref,
      toLocation: bank.accountName,
      amount: citItem.amount,
      sourceTag: "Source 1",
      staff,
      status: "Completed",
    });

    return { ok: true };
  },

  recordCounterfeit: ({
    branchId,
    currency,
    faceValueStr,
    serialNumber,
    notes,
    staff,
  }) => {
    const amt = new Decimal(faceValueStr).toFixed(2);
    // Counterfeit never enters usable cash or customer Katha (Case 14)
    get().applyPostings(branchId, [
      {
        location: {
          kind: "damaged_bucket",
          noteCondition: "Damaged",
          carryingValue: "0.00",
          serialNumber: serialNumber.trim(),
          isCounterfeit: true,
          notes: notes.trim() || "Quarantined counterfeit note",
        },
        currency,
        delta: amt,
        source: 1,
      },
    ]);

    get().addMovement({
      branch: branchId,
      currency,
      type: "Counterfeit Confiscation",
      fromLocation: "Counter Presentation",
      toLocation: `Damaged/Restricted Bucket (Serial: ${serialNumber.trim()})`,
      amount: createMoney(amt, currency),
      sourceTag: "Non-Usable Quarantine",
      staff,
      status: "Completed",
    });
  },

  createLoanPayableRequest: (input) => {
    const seq = 4330 + get().loanPayables.length;
    const prefix = input.branchId.slice(0, 3).toUpperCase();
    const ref = `LP-${prefix}-${seq}`;
    const amt = new Decimal(input.amountStr).toFixed(2);
    const ts = nowStamp();
    const created: LoanPayableRecord = {
      id: `lp-${Date.now()}`,
      ref,
      branch: input.branchId,
      lender: input.lender.trim(),
      currency: input.currency,
      originalAmount: createMoney(amt, input.currency),
      outstandingAmount: createMoney(amt, input.currency),
      dueDate: input.dueDate,
      receivingLocationKind: input.receivingLocationKind,
      receivingLocationId: input.receivingLocationId,
      receivingLocationLabel: input.receivingLocationLabel,
      status: "Pending HQ approval",
      createdAt: ts,
      timeline: [
        {
          id: `${ref}-tl-1`,
          timestamp: ts,
          actor: input.staff,
          title: "Loan Payable submitted (Manager PIN)",
          detail: `${input.lender.trim()} · ${input.currency} ${amt} into ${input.receivingLocationLabel} · Pending HQ approval.`,
          status: "Pending",
        },
      ],
    };
    set((state) => ({ loanPayables: [created, ...state.loanPayables] }));
    return created;
  },

  resolveLoanPayableHq: (id, approved, actor) => {
    const rec = get().loanPayables.find((l) => l.id === id);
    if (!rec) return { ok: false, error: "Loan payable not found." };
    const ts = nowStamp();

    if (approved) {
      const res = get().applyPostings(rec.branch, [
        {
          location:
            rec.receivingLocationKind === "bank"
              ? { kind: "bank", bankAccountId: rec.receivingLocationId ?? "b-1" }
              : { kind: "main_safe" },
          currency: rec.currency,
          delta: rec.originalAmount.amount,
          source: 3,
        },
      ]);
      if (!res.ok) return res;

      get().addMovement({
        branch: rec.branch,
        currency: rec.currency,
        type: "Loan Payable Inflow",
        fromLocation: rec.lender,
        toLocation: rec.receivingLocationLabel,
        amount: rec.originalAmount,
        sourceTag: "Source 3",
        staff: actor,
        status: "Completed",
      });
    }

    const updated: LoanPayableRecord = {
      ...rec,
      status: approved ? "Active" : "Rejected",
      timeline: [
        ...rec.timeline,
        {
          id: `${rec.ref}-hq-${Date.now()}`,
          timestamp: ts,
          actor,
          title: "HQ decision (simulated)",
          detail: approved
            ? `Approved — ${rec.currency} ${rec.originalAmount.amount} posted to ${rec.receivingLocationLabel} (Source 3).`
            : "Rejected by HQ — no cash or allocation moved.",
          status: approved ? "Completed" : "Rejected",
        },
      ],
    };

    set((state) => ({
      loanPayables: state.loanPayables.map((l) => (l.id === id ? updated : l)),
    }));
    return { ok: true, record: updated };
  },

  repayLoanPayable: ({
    id,
    amountStr,
    payingLocationKind,
    payingBankAccountId,
    payingLocationLabel,
    staff,
  }) => {
    const rec = get().loanPayables.find((l) => l.id === id);
    if (!rec) return { ok: false, error: "Loan payable not found." };

    const payDec = new Decimal(amountStr);
    const outDec = new Decimal(rec.outstandingAmount.amount);
    if (payDec.lte(0) || payDec.gt(outDec)) {
      return {
        ok: false,
        error: `Repayment must be > 0 and <= ${rec.currency} ${outDec.toFixed(2)}.`,
      };
    }

    const amt = payDec.toFixed(2);
    const res = get().applyPostings(rec.branch, [
      {
        location:
          payingLocationKind === "bank"
            ? { kind: "bank", bankAccountId: payingBankAccountId ?? "b-1" }
            : { kind: "main_safe" },
        currency: rec.currency,
        delta: `-${amt}`,
        source: 3,
      },
    ]);
    if (!res.ok) return res;

    const nextOut = subMoney(
      rec.outstandingAmount,
      createMoney(amt, rec.currency),
    );
    const isFull = new Decimal(nextOut.amount).eq(0);
    const ts = nowStamp();

    const updated: LoanPayableRecord = {
      ...rec,
      outstandingAmount: nextOut,
      status: isFull ? "Repaid" : "Partially Repaid",
      timeline: [
        ...rec.timeline,
        {
          id: `${rec.ref}-rep-${Date.now()}`,
          timestamp: ts,
          actor: staff,
          title: `Loan Payable Repayment (${rec.currency} ${amt})`,
          detail: `Paid from ${payingLocationLabel} · Remaining: ${rec.currency} ${nextOut.amount}`,
          status: "Completed",
        },
      ],
    };

    set((state) => ({
      loanPayables: state.loanPayables.map((l) => (l.id === id ? updated : l)),
    }));

    get().addMovement({
      branch: rec.branch,
      currency: rec.currency,
      type: "Loan Payable Repayment",
      fromLocation: payingLocationLabel,
      toLocation: rec.lender,
      amount: createMoney(amt, rec.currency),
      sourceTag: "Source 3",
      staff,
      status: "Completed",
    });

    return { ok: true, record: updated };
  },
}));

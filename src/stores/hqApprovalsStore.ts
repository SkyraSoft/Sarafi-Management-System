import { useMemo } from "react";
import { create } from "zustand";
import { BRANCH_IDS, type BranchId } from "@/config/branches";
import type { Money } from "@/lib/money";
import { useBusinessDayStore } from "./businessDayStore";
import { useCashStore } from "./cashStore";
import { useCustomersStore } from "./customersStore";
import { useExpensesStore } from "./expensesStore";
import { useFlagsStore } from "./flagsStore";
import type { HqRole } from "./hqRoleStore";
import { useLoansStore } from "./loansStore";
import { useRecallStore } from "./recallStore";

export type HqApprovalType =
  | "Loan Extension"
  | "Repayment Reversal"
  | "Repayment Reallocation"
  | "Quota Draw"
  | "Local Reversal"
  | "Major Expense"
  | "Recall / Recovery"
  | "Loan Payable"
  | "Closing Review"
  | "Faraq Investigation"
  | "KYC Document"
  | "Recovery Request"
  | "Customer Flag";

export interface HqApprovalItem {
  id: string;
  type: HqApprovalType;
  branch: BranchId;
  ref: string;
  customer?: string;
  customerId?: string;
  amount?: Money;
  requestedBy: string;
  requestedAt: string;
  status: string;
  summary: string;
  detailsLink: string;
  adapterKind:
    | "loan_req"
    | "expense"
    | "recall"
    | "loan_payable"
    | "business_day"
    | "kyc_doc"
    | "recovery_req"
    | "flag";
  adapterPayload: Record<string, string>;
}

export interface HqDecisionEntry {
  id: string;
  itemId: string;
  ref: string;
  type: HqApprovalType;
  branch: BranchId;
  decision: "Approved" | "Rejected";
  actor: string;
  role: HqRole;
  reason?: string;
  timestamp: string;
}

function nowStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
}

interface HqApprovalsLogState {
  decisions: HqDecisionEntry[];
  resolveItem: (
    item: HqApprovalItem,
    decision: "approve" | "reject",
    actor: string,
    role: HqRole,
    reason?: string,
  ) => { ok: boolean; error?: string };
}

export const useHqApprovalsStore = create<HqApprovalsLogState>((set) => ({
  decisions: [],

  resolveItem: (item, decision, actor, role, reason) => {
    const approved = decision === "approve";
    const actorLabel = `${actor} (${role})`;

    switch (item.adapterKind) {
      case "loan_req":
        useLoansStore
          .getState()
          .decideHqRequest(item.adapterPayload.requestId, decision);
        break;
      case "expense": {
        const res = useExpensesStore
          .getState()
          .resolveExpenseHq(item.adapterPayload.expenseId, decision, reason);
        if (!res.ok) return { ok: false, error: res.error };
        break;
      }
      case "recall":
        useRecallStore
          .getState()
          .resolveRecallHq(item.adapterPayload.recallId, approved, actorLabel);
        break;
      case "loan_payable":
        useCashStore
          .getState()
          .resolveLoanPayableHq(
            item.adapterPayload.loanPayableId,
            approved,
            actorLabel,
          );
        break;
      case "business_day":
        useBusinessDayStore
          .getState()
          .resolveDayHq(
            item.branch,
            item.adapterPayload.dayId,
            approved,
            actorLabel,
          );
        break;
      case "kyc_doc":
        useCustomersStore
          .getState()
          .resolveKycDocument(
            item.branch,
            item.adapterPayload.customerId,
            item.adapterPayload.docId,
            approved,
          );
        break;
      case "recovery_req":
        useCustomersStore
          .getState()
          .resolveRecoveryRequest(
            item.branch,
            item.adapterPayload.customerId,
            item.adapterPayload.reqId,
            approved,
          );
        break;
      case "flag":
        useFlagsStore
          .getState()
          .resolveFlag(item.adapterPayload.flagId, approved, reason);
        break;
    }

    const entry: HqDecisionEntry = {
      id: `hqd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      itemId: item.id,
      ref: item.ref,
      type: item.type,
      branch: item.branch,
      decision: approved ? "Approved" : "Rejected",
      actor,
      role,
      reason: reason?.trim(),
      timestamp: nowStamp(),
    };
    set((state) => ({ decisions: [entry, ...state.decisions] }));
    return { ok: true };
  },
}));

export function useHqApprovals(): HqApprovalItem[] {
  const pendingLoanReqs = useLoansStore((s) => s.pendingHqRequests);
  const expenses = useExpensesStore((s) => s.expenses);
  const recalls = useRecallStore((s) => s.recalls);
  const loanPayables = useCashStore((s) => s.loanPayables);
  const currentDays = useBusinessDayStore((s) => s.currentDayByBranch);
  const historyDays = useBusinessDayStore((s) => s.historyByBranch);
  const customersByBranch = useCustomersStore((s) => s.customersByBranch);
  const flags = useFlagsStore((s) => s.flags);

  return useMemo(() => {
    const items: HqApprovalItem[] = [];

    // 1. Loan / Reversal / Quota Draw requests
    for (const r of pendingLoanReqs) {
      if (r.status !== "Pending HQ approval") continue;
      const typeMap: Record<typeof r.type, HqApprovalType> = {
        Extension: "Loan Extension",
        "Repayment Reversal": "Repayment Reversal",
        "Repayment Reallocation": "Repayment Reallocation",
        "Quota Draw": "Quota Draw",
        "VIP Overdraft": "Quota Draw",
        "Local Reversal": "Local Reversal",
      };
      items.push({
        id: `lr-${r.id}`,
        type: typeMap[r.type],
        branch: r.branchId,
        ref: r.targetRef,
        customer: r.payload.customerName,
        customerId: r.payload.customerId,
        requestedBy: `Branch (${r.branchId})`,
        requestedAt: r.createdAt,
        status: r.status,
        summary: r.summary,
        detailsLink: r.payload.customerId
          ? `/admin/customers/${r.payload.customerId}`
          : `/branch/ledgers?branch=${r.branchId}`,
        adapterKind: "loan_req",
        adapterPayload: { requestId: r.id },
      });
    }

    // 2. Major Expenses
    for (const e of expenses) {
      if (e.status !== "Pending HQ approval") continue;
      items.push({
        id: `exp-${e.id}`,
        type: "Major Expense",
        branch: e.branchId,
        ref: e.id,
        amount: e.amount,
        requestedBy: `${e.recordedBy} (${e.branchId})`,
        requestedAt: e.timeLabel,
        status: e.status,
        summary: `${e.category}: ${e.description}`,
        detailsLink: `/branch/expenses?branch=${e.branchId}`,
        adapterKind: "expense",
        adapterPayload: { expenseId: e.id },
      });
    }

    // 3. Recalls
    for (const rc of recalls) {
      if (rc.status !== "Pending HQ approval") continue;
      items.push({
        id: `rc-${rc.id}`,
        type: "Recall / Recovery",
        branch: rc.branch,
        ref: rc.ref,
        amount: rc.amountAtStake,
        requestedBy: rc.requestedBy,
        requestedAt: rc.createdAt,
        status: rc.status,
        summary: `${rc.hawalaRef}: ${rc.reason}`,
        detailsLink: `/branch/transfers?branch=${rc.branch}&tab=recalls`,
        adapterKind: "recall",
        adapterPayload: { recallId: rc.id },
      });
    }

    // 4. Loan Payables (Source 3 borrowing)
    for (const lp of loanPayables) {
      if (lp.status !== "Pending HQ approval") continue;
      items.push({
        id: `lp-${lp.id}`,
        type: "Loan Payable",
        branch: lp.branch,
        ref: lp.ref,
        customer: lp.lender,
        amount: lp.originalAmount,
        requestedBy: `Branch (${lp.branch})`,
        requestedAt: lp.createdAt,
        status: lp.status,
        summary: `Borrowing from ${lp.lender} (${lp.receivingLocationLabel})`,
        detailsLink: `/branch/vault?branch=${lp.branch}`,
        adapterKind: "loan_payable",
        adapterPayload: { loanPayableId: lp.id },
      });
    }

    // 5. Business Day Closing / Faraq / Variance reviews
    for (const bId of BRANCH_IDS) {
      const days = [
        ...(currentDays[bId] ? [currentDays[bId]!] : []),
        ...(historyDays[bId] ?? []),
      ];
      const seenDay = new Set<string>();
      for (const d of days) {
        if (seenDay.has(d.id)) continue;
        seenDay.add(d.id);
        const hasPendingFaraq = d.faraqEntries.some(
          (f) => f.status === "Pending HQ Investigation",
        );
        if (d.status !== "Closed — awaiting HQ review" && !hasPendingFaraq) {
          continue;
        }
        const hasFaraq = d.faraqEntries.length > 0;
        items.push({
          id: `day-${d.id}`,
          type: hasFaraq ? "Faraq Investigation" : "Closing Review",
          branch: bId,
          ref: d.openingDate,
          requestedBy: d.closedBy ?? d.openedBy,
          requestedAt: d.closedAt ?? d.openedAt,
          status: d.status,
          summary: hasFaraq
            ? `${d.faraqEntries.length} Faraq variance(s) pending HQ classification`
            : `Daily closing (${d.openingDate}) awaiting HQ review`,
          detailsLink: `/branch/closing?branch=${bId}`,
          adapterKind: "business_day",
          adapterPayload: { dayId: d.id },
        });
      }
    }

    // 6. Customer KYC Documents & Recovery Requests
    for (const bId of BRANCH_IDS) {
      for (const c of customersByBranch[bId]) {
        for (const doc of c.kycDocuments) {
          if (doc.reviewStatus !== "Under Review") continue;
          items.push({
            id: `kyc-${c.id}-${doc.id}`,
            type: "KYC Document",
            branch: bId,
            ref: `${c.id} / ${doc.docType}`,
            customer: c.fullName,
            customerId: c.id,
            requestedBy: c.fullName,
            requestedAt: doc.uploadedDate,
            status: doc.reviewStatus,
            summary: `${doc.docType} (${doc.maskedNumber}) awaiting KYC review`,
            detailsLink: `/admin/customers/${c.id}`,
            adapterKind: "kyc_doc",
            adapterPayload: { customerId: c.id, docId: doc.id },
          });
        }
        for (const req of c.recoveryRequests) {
          if (
            req.status !== "Submitted to HQ for approval" &&
            req.status !== "Customer requested — visit branch required"
          ) {
            continue;
          }
          items.push({
            id: `rec-${c.id}-${req.id}`,
            type: "Recovery Request",
            branch: bId,
            ref: `${c.id} / ${req.fieldChanging}`,
            customer: c.fullName,
            customerId: c.id,
            requestedBy: c.fullName,
            requestedAt: req.submittedDate,
            status: req.status,
            summary: `Update ${req.fieldChanging} -> ${req.newValue}`,
            detailsLink: `/admin/customers/${c.id}`,
            adapterKind: "recovery_req",
            adapterPayload: { customerId: c.id, reqId: req.id },
          });
        }
      }
    }

    // 7. Customer-flagged issues
    for (const f of flags) {
      if (f.status !== "Pending HQ approval") continue;
      items.push({
        id: `flg-${f.id}`,
        type: "Customer Flag",
        branch: f.branchId,
        ref: f.recordRef,
        customer: f.customerName,
        customerId: f.customerId,
        requestedBy: f.customerName,
        requestedAt: f.createdAtLabel,
        status: f.status,
        summary: f.reason,
        detailsLink: `/admin/customers/${f.customerId}`,
        adapterKind: "flag",
        adapterPayload: { flagId: f.id },
      });
    }

    return items;
  }, [
    pendingLoanReqs,
    expenses,
    recalls,
    loanPayables,
    currentDays,
    historyDays,
    customersByBranch,
    flags,
  ]);
}

import { useMemo, useState } from "react";
import Decimal from "decimal.js";
import { toast } from "sonner";
import { FormField, MoneyDisplay, PinPrompt, PrintDialog } from "@/components/sarafi";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { BRANCH_REGISTRY } from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { createMoney, formatMoney } from "@/lib/money";
import type { FutureCommitmentRecord } from "@/mock/commitments";
import { getHawalaRemaining } from "@/mock/hawalas";
import { getBranchTodayIso } from "@/mock/loans";
import {
  convertCurrencyAmount,
  getDirectedPair,
  SPOT_GUARDRAIL_PCT,
} from "@/mock/rates";
import {
  getLiveReferenceRate as getReferenceRate,
  isLiveRateWithinGuardrail as isRateWithinGuardrail,
} from "@/stores/ratesStore";
import { useCashStore } from "@/stores/cashStore";
import { useCommitmentsStore } from "@/stores/commitmentsStore";
import { useCustomersStore } from "@/stores/customersStore";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useHawalaStore } from "@/stores/hawalaStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useRecallStore } from "@/stores/recallStore";
import { useRoleStore } from "@/stores/roleStore";
import { useWireStore, type WireDispatchItem } from "@/stores/wireStore";

function isPositiveAmount(val: string): boolean {
  try {
    const d = new Decimal(val);
    return d.isFinite() && d.gt(0);
  } catch {
    return false;
  }
}

function isNonNegativeAmount(val: string): boolean {
  try {
    const d = new Decimal(val || "0");
    return d.isFinite() && d.gte(0);
  } catch {
    return false;
  }
}

/* ============================================================================
 * MODAL 1 — Recall / Recovery Request (Cases 11 & 27)
 * ==========================================================================*/
export function RecallRecoveryModal({
  open,
  onOpenChange,
  allBranches = false,
  actorTag,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  allBranches?: boolean;
  actorTag?: string;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const role = useRoleStore((s) => s.role);
  const hawalas = useHawalaStore((s) => s.hawalas);
  const applyRecallToHawala = useHawalaStore((s) => s.applyRecallToHawala);
  const releaseReserved = useCustomersStore((s) => s.releaseReserved);
  const addTransaction = useLedgerStore((s) => s.addTransaction);
  const createRecall = useRecallStore((s) => s.createRecall);

  const eligibleHawalas = useMemo(
    () =>
      hawalas.filter(
        (h) =>
          (allBranches ||
            h.originBranch === activeBranchId ||
            h.receivingBranch === activeBranchId) &&
          h.status !== "Paid" &&
          h.status !== "Cancelled & Refunded" &&
          h.status !== "Partially Settled / Remainder Refunded" &&
          h.status !== "Cancelled",
      ),
    [hawalas, activeBranchId, allBranches],
  );

  const [selectedId, setSelectedId] = useState(eligibleHawalas[0]?.id ?? "");
  const [recallType, setRecallType] = useState<"full" | "partial">("full");
  const [partialAmount, setPartialAmount] = useState("");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);

  const selected =
    eligibleHawalas.find((h) => h.id === selectedId) ?? eligibleHawalas[0];
  const unpaidRemaining = selected
    ? getHawalaRemaining(selected)
    : createMoney("0.00", "AED");

  const exactSourceRefundStr = useMemo(() => {
    if (!selected) return "0.00";
    if (recallType === "full") {
      if (new Decimal(selected.amountsPaidSoFar.amount).eq(0)) {
        return selected.sourceAmount.amount;
      }
      if (selected.sourceCurrency === selected.payoutCurrency) {
        return unpaidRemaining.amount;
      }
      if (selected.rateUsed && new Decimal(selected.rateUsed).gt(0)) {
        return new Decimal(unpaidRemaining.amount)
          .div(new Decimal(selected.rateUsed))
          .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
          .toFixed(2);
      }
      return selected.sourceAmount.amount;
    }
    if (!isPositiveAmount(partialAmount)) return "0.00";
    if (selected.sourceCurrency === selected.payoutCurrency) {
      return new Decimal(partialAmount).toFixed(2);
    }
    if (selected.rateUsed && new Decimal(selected.rateUsed).gt(0)) {
      return new Decimal(partialAmount)
        .div(new Decimal(selected.rateUsed))
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
        .toFixed(2);
    }
    return "0.00";
  }, [selected, recallType, partialAmount, unpaidRemaining.amount]);

  const stakePayoutStr =
    recallType === "full"
      ? unpaidRemaining.amount
      : isPositiveAmount(partialAmount)
        ? new Decimal(partialAmount).toFixed(2)
        : "0.00";

  const handleSubmit = () => {
    setErr(null);
    if (!selected) {
      setErr("No eligible unpaid or partially paid hawala found.");
      return;
    }
    if (!reason.trim()) {
      setErr("Recall / recovery reason is required.");
      return;
    }
    if (recallType === "partial") {
      if (!isPositiveAmount(partialAmount)) {
        setErr("Enter a partial recovery amount greater than 0.");
        return;
      }
      if (new Decimal(partialAmount).gt(new Decimal(unpaidRemaining.amount))) {
        setErr(
          `Partial recovery exceeds unpaid remainder (${formatMoney(unpaidRemaining)}).`,
        );
        return;
      }
    }
    setPinOpen(true);
  };

  const finalize = () => {
    if (!selected) return;
    const isCrossBranch = selected.originBranch !== selected.receivingBranch;
    const funding = selected.fundingSource ?? "Sender's Katha pocket";
    const actor = actorTag ?? `${role} (${activeBranchId})`;

    const rec = createRecall({
      hawalaRef: selected.ref,
      branch: allBranches ? selected.originBranch : activeBranchId,
      originBranch: selected.originBranch,
      receivingBranch: selected.receivingBranch,
      senderCustomerId: selected.senderCustomerId,
      fundingSource: funding,
      reason: reason.trim(),
      requestedBy: actor,
      recallType,
      amountAtStake: createMoney(stakePayoutStr, selected.payoutCurrency),
      exactSourceRefund: createMoney(
        exactSourceRefundStr,
        selected.sourceCurrency,
      ),
      rateUsed: selected.rateUsed,
      isCrossBranch,
    });

    if (!isCrossBranch) {
      applyRecallToHawala(
        selected.ref,
        recallType,
        stakePayoutStr,
        reason.trim(),
        actor,
      );
      if (funding === "Sender's Katha pocket") {
        releaseReserved(
          selected.originBranch,
          selected.senderCustomerId,
          selected.sourceCurrency,
          exactSourceRefundStr,
        );
      } else {
        const cashRes = useCashStore
          .getState()
          .applyPostings(selected.originBranch, [
            {
              location: { kind: "usable_cash_out" },
              currency: selected.sourceCurrency,
              delta: `-${exactSourceRefundStr}`,
              source: 2,
            },
          ]);
        addTransaction(selected.originBranch, {
          type: "Hawala Cash Refund",
          branch: selected.originBranch,
          createdBy: actor,
          customerId: selected.senderCustomerId,
          customerName: selected.senderName,
          primaryAmount: createMoney(
            exactSourceRefundStr,
            selected.sourceCurrency,
          ),
          noteCondition: "Normal",
          narration: `Hawala Cash Refund (${selected.ref} / ${rec.ref}) — contra entry`,
          linkRef: selected.ref,
          postings: cashRes.ok ? cashRes.concretePostings : undefined,
        });
      }
      toast.success(`Local ${rec.status}: ${rec.ref}`, {
        description: `Restored ${selected.sourceCurrency} ${exactSourceRefundStr} (${funding}).`,
      });
    } else {
      toast.info(`Cross-branch recall submitted (${rec.ref})`, {
        description: "Status: Pending HQ approval.",
      });
    }

    setReason("");
    setPartialAmount("");
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Recall / Recovery Request</DialogTitle>
            <DialogDescription>
              Exact-rate recall (Case 11) or partial recovery (Case 27). Cross-branch recalls go to Pending HQ approval.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            <FormField label="Select Hawala" htmlFor="rc-hawala" required>
              <Select
                value={selected?.id ?? ""}
                onValueChange={setSelectedId}
              >
                <SelectTrigger id="rc-hawala">
                  <SelectValue placeholder="Choose eligible hawala" />
                </SelectTrigger>
                <SelectContent>
                  {eligibleHawalas.map((h) => (
                    <SelectItem key={h.id} value={h.id}>
                      {h.ref} · {h.originBranch}→{h.receivingBranch} · {h.senderName} ({h.status})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            {selected ? (
              <div className="rounded-md border border-border bg-muted/20 p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Unpaid Remainder:</span>
                  <MoneyDisplay value={unpaidRemaining} className="font-semibold" />
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Funding Source:</span>
                  <span className="font-medium">
                    {selected.fundingSource ?? "Sender's Katha pocket"}
                  </span>
                </div>
                {selected.rateUsed ? (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Original Rate:</span>
                    <span className="font-mono">{selected.rateUsed}</span>
                  </div>
                ) : null}
              </div>
            ) : null}

            <FormField label="Recall Type" htmlFor="rc-type" required>
              <Select
                value={recallType}
                onValueChange={(v) => setRecallType(v as "full" | "partial")}
              >
                <SelectTrigger id="rc-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full">Full Recall (unpaid remainder)</SelectItem>
                  <SelectItem value="partial">
                    Partial Recovery (at original exact rate)
                  </SelectItem>
                </SelectContent>
              </Select>
            </FormField>

            {recallType === "partial" && selected ? (
              <FormField
                label={`Recovery Amount (${selected.payoutCurrency})`}
                htmlFor="rc-partial-amt"
                hint={`Max unpaid remainder: ${formatMoney(unpaidRemaining)}`}
                required
              >
                <Input
                  id="rc-partial-amt"
                  type="number"
                  step="0.01"
                  value={partialAmount}
                  onChange={(e) => setPartialAmount(e.target.value)}
                  className="font-mono"
                />
              </FormField>
            ) : null}

            {selected ? (
              <div className="rounded-md border border-sky-200 bg-sky-50/70 px-3 py-2 text-xs text-sky-900">
                Exact-rate source refund:{" "}
                <strong className="font-mono">
                  {selected.sourceCurrency} {exactSourceRefundStr}
                </strong>
              </div>
            ) : null}

            <FormField label="Reason" htmlFor="rc-reason" required>
              <Textarea
                id="rc-reason"
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for recall or partial recovery..."
              />
            </FormField>

            {err ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {err}
              </p>
            ) : null}
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleSubmit}>
              Submit Recall (Manager PIN)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="Manager PIN"
        title="Authorize Recall / Recovery"
        reason="Manager PIN required for recall or exact-rate recovery."
        onVerified={finalize}
      />
    </>
  );
}

/* ============================================================================
 * MODAL 2 — Manual Bank Wire Reference, Bounce & Statement Match (Cases 8 & 33)
 * ==========================================================================*/
export function WireActionModal({
  wire,
  onClose,
}: {
  wire: WireDispatchItem | null;
  onClose: () => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const role = useRoleStore((s) => s.role);
  const dispatchWire = useWireStore((s) => s.dispatchWire);
  const matchWireStatement = useWireStore((s) => s.matchWireStatement);
  const bounceWire = useWireStore((s) => s.bounceWire);
  const resendWire = useWireStore((s) => s.resendWire);
  const refundWire = useWireStore((s) => s.refundWire);
  const hawalas = useHawalaStore((s) => s.hawalas);
  const completeHybridFromWire = useHawalaStore(
    (s) => s.completeHybridFromWire,
  );
  const markCancelled = useHawalaStore((s) => s.markCancelled);
  const releaseReserved = useCustomersStore((s) => s.releaseReserved);
  const addTransaction = useLedgerStore((s) => s.addTransaction);

  const positions = useCashStore((s) => s.positions);
  const branchAccounts = useMemo(() => {
    if (!wire) return [];
    return positions[activeBranchId][wire.amount.currency]?.bankAccounts ?? [];
  }, [wire, activeBranchId, positions]);

  const [selectedBankId, setSelectedBankId] = useState("");
  const [manualBankRef, setManualBankRef] = useState("");
  const [bankFeeStr, setBankFeeStr] = useState("0");

  const [dispatchedAction, setDispatchedAction] = useState<"match" | "bounce">(
    "match",
  );
  const [statementDate, setStatementDate] = useState(() =>
    getBranchTodayIso(activeBranchId),
  );
  const [matchedRef, setMatchedRef] = useState("");
  const [bounceReason, setBounceReason] = useState("");

  const [returnAction, setReturnAction] = useState<"resend" | "refund">(
    "resend",
  );
  const [correctedIban, setCorrectedIban] = useState("");
  const [refundReason, setRefundReason] = useState("");

  const [err, setErr] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);

  if (!wire) return null;

  const chosenBank =
    branchAccounts.find((b) => b.id === selectedBankId) ?? branchAccounts[0];
  const actor = `${role} (${activeBranchId})`;

  const handleDispatchSubmit = () => {
    setErr(null);
    if (!chosenBank) {
      setErr(`No branch-owned ${wire.amount.currency} bank account found.`);
      return;
    }
    if (!manualBankRef.trim()) {
      setErr("Manual bank reference is required.");
      return;
    }
    if (!isNonNegativeAmount(bankFeeStr)) {
      setErr("Enter a valid non-negative bank fee (or 0).");
      return;
    }
    const totalOut = new Decimal(wire.amount.amount).add(
      new Decimal(bankFeeStr || "0"),
    );
    if (totalOut.gt(new Decimal(chosenBank.usableBankBalance.amount))) {
      setErr(
        `Wire amount + bank fee (${wire.amount.currency} ${totalOut.toFixed(
          2,
        )}) exceeds Usable Bank Balance (${formatMoney(
          chosenBank.usableBankBalance,
        )}).`,
      );
      return;
    }
    setPinOpen(true);
  };

  const handleDispatchedStageSubmit = () => {
    setErr(null);
    if (dispatchedAction === "match") {
      const refVal = matchedRef.trim() || wire.manualBankRef || "";
      if (!statementDate || !refVal) {
        setErr("Statement date and matched bank reference are required.");
        return;
      }
      matchWireStatement(wire.id, {
        statementDate,
        matchedRef: refVal,
        actor,
      });
      if (wire.hawalaRef) {
        completeHybridFromWire(wire.hawalaRef, actor);
      }
      toast.success(`Wire ${wire.id} Statement Matched`);
      onClose();
    } else {
      if (!bounceReason.trim()) {
        setErr("Bounce reason is required.");
        return;
      }
      bounceWire(wire.id, { reason: bounceReason.trim(), actor });
      toast.warning(`Wire ${wire.id} marked Returned by Bank — Action Required`);
      onClose();
    }
  };

  const handleReturnSubmit = () => {
    setErr(null);
    if (returnAction === "resend") {
      if (correctedIban.replace(/\s+/g, "").length < 10) {
        setErr("Corrected IBAN must be at least 10 characters.");
        return;
      }
    } else if (!refundReason.trim()) {
      setErr("Refund reason is required.");
      return;
    }
    setPinOpen(true);
  };

  const finalizePin = () => {
    if (wire.status === "Pending Wire Dispatch" && chosenBank) {
      const totalOut = new Decimal(wire.amount.amount)
        .add(new Decimal(bankFeeStr || "0"))
        .toFixed(2);
      const cashRes = useCashStore.getState().applyPostings(activeBranchId, [
        {
          location: { kind: "bank", bankAccountId: chosenBank.id },
          currency: wire.amount.currency,
          delta: `-${totalOut}`,
          source: 1,
        },
      ]);
      if (!cashRes.ok) {
        setErr(cashRes.error);
        return;
      }
      useCashStore.getState().addMovement({
        branch: activeBranchId,
        currency: wire.amount.currency,
        type: "Bank Wire Dispatch",
        fromLocation: chosenBank.accountName,
        toLocation: `${wire.beneficiary} (${wire.id})`,
        amount: createMoney(totalOut, wire.amount.currency),
        sourceTag: "Source 1",
        staff: actor,
        status: "Completed",
        detail: `Wire ${wire.amount.currency} ${wire.amount.amount} + Bank fee ${wire.amount.currency} ${new Decimal(
          bankFeeStr || "0",
        ).toFixed(2)} (branch cost)`,
      });
      dispatchWire(wire.id, {
        bankAccountId: chosenBank.id,
        bankName: chosenBank.accountName,
        manualBankRef: manualBankRef.trim(),
        bankFeeStr: bankFeeStr || "0",
        actor,
      });
      toast.success(`Wire ${wire.id} Dispatched`);
      onClose();
      return;
    }

    if (wire.status === "Returned by Bank — Action Required") {
      if (returnAction === "resend") {
        const { newItem } = resendWire(wire.id, {
          correctedIban: correctedIban.trim(),
          actor,
        });
        toast.success(`Wire ${wire.id} Re-sent`, {
          description: newItem
            ? `New Pending Wire Dispatch created: ${newItem.id}`
            : undefined,
        });
      } else {
        if (wire.bankAccountId) {
          useCashStore.getState().applyPostings(activeBranchId, [
            {
              location: { kind: "bank", bankAccountId: wire.bankAccountId },
              currency: wire.amount.currency,
              delta: wire.amount.amount,
              source: 1,
            },
          ]);
          useCashStore.getState().addMovement({
            branch: activeBranchId,
            currency: wire.amount.currency,
            type: "Bank Wire Refund",
            fromLocation: `${wire.beneficiary} (${wire.id})`,
            toLocation: wire.bankName ?? wire.bankAccountId,
            amount: wire.amount,
            sourceTag: "Source 1",
            staff: actor,
            status: "Completed",
          });
        }
        refundWire(wire.id, { reason: refundReason.trim(), actor });
        const linkedHw = wire.hawalaRef
          ? hawalas.find((h) => h.ref === wire.hawalaRef)
          : undefined;
        if (linkedHw) {
          if (
            (linkedHw.fundingSource ?? "Sender's Katha pocket") ===
            "Sender's Katha pocket"
          ) {
            releaseReserved(
              linkedHw.originBranch,
              linkedHw.senderCustomerId,
              linkedHw.sourceCurrency,
              linkedHw.sourceAmount.amount,
            );
          }
          markCancelled(
            linkedHw.ref,
            `Wire ${wire.id} refunded: ${refundReason.trim()}`,
            actor,
          );
        }
        addTransaction(activeBranchId, {
          type: "Hawala Cash Refund",
          branch: activeBranchId,
          createdBy: actor,
          customerId: linkedHw?.senderCustomerId,
          customerName: linkedHw?.senderName ?? wire.beneficiary,
          primaryAmount: wire.amount,
          noteCondition: "Normal",
          narration: `Wire bounce refund (${wire.id}${
            wire.hawalaRef ? ` / ${wire.hawalaRef}` : ""
          }) — contra entry: ${refundReason.trim()}`,
          linkRef: wire.hawalaRef ?? wire.id,
        });
        toast.success(`Wire ${wire.id} Refunded to Customer (contra entry posted)`);
      }
      onClose();
    }
  };

  return (
    <>
      <Dialog open={Boolean(wire)} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Manual Bank Wire — {wire.id} ({wire.status})
            </DialogTitle>
            <DialogDescription>
              {wire.beneficiary} · {wire.iban} ·{" "}
              {formatMoney(wire.amount)}
              {wire.hawalaRef ? ` · Hawala ${wire.hawalaRef}` : " · Standalone"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            {wire.status === "Pending Wire Dispatch" ? (
              <>
                <FormField
                  label={`Branch-Owned Bank Account (${wire.amount.currency})`}
                  htmlFor="wr-bank"
                  required
                >
                  <Select
                    value={chosenBank?.id ?? ""}
                    onValueChange={setSelectedBankId}
                  >
                    <SelectTrigger id="wr-bank">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {branchAccounts.map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.accountName} ({formatMoney(b.usableBankBalance)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <div className="rounded-md border border-border bg-muted/20 p-3 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Usable Bank Balance:</span>
                    <span className="font-mono font-semibold">
                      {chosenBank ? formatMoney(chosenBank.usableBankBalance) : "—"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Wire Principal:</span>
                    <MoneyDisplay value={wire.amount} />
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Bank Fee (Branch Cost):</span>
                    <span className="font-mono">
                      {wire.amount.currency}{" "}
                      {isNonNegativeAmount(bankFeeStr)
                        ? new Decimal(bankFeeStr || "0").toFixed(2)
                        : "0.00"}
                    </span>
                  </div>
                </div>

                <FormField
                  label="Manual Bank Reference"
                  htmlFor="wr-manual-ref"
                  required
                >
                  <Input
                    id="wr-manual-ref"
                    value={manualBankRef}
                    onChange={(e) => setManualBankRef(e.target.value)}
                    placeholder="e.g. IBFT-MZN-10422"
                    className="font-mono"
                  />
                </FormField>

                <FormField
                  label={`Bank Fee (${wire.amount.currency} — recorded as branch cost)`}
                  htmlFor="wr-bank-fee"
                >
                  <Input
                    id="wr-bank-fee"
                    type="number"
                    step="0.01"
                    value={bankFeeStr}
                    onChange={(e) => setBankFeeStr(e.target.value)}
                    className="font-mono"
                  />
                </FormField>
              </>
            ) : null}

            {wire.status === "Dispatched" ? (
              <>
                <FormField label="Action" htmlFor="wr-disp-action" required>
                  <Select
                    value={dispatchedAction}
                    onValueChange={(v) =>
                      setDispatchedAction(v as "match" | "bounce")
                    }
                  >
                    <SelectTrigger id="wr-disp-action">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="match">Statement matched</SelectItem>
                      <SelectItem value="bounce">
                        Bank returned the wire
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>

                {dispatchedAction === "match" ? (
                  <>
                    <FormField
                      label="Statement Date"
                      htmlFor="wr-stmt-date"
                      required
                    >
                      <Input
                        id="wr-stmt-date"
                        type="date"
                        value={statementDate}
                        onChange={(e) => setStatementDate(e.target.value)}
                        className="font-mono"
                      />
                    </FormField>
                    <FormField
                      label="Matched Bank Reference"
                      htmlFor="wr-stmt-ref"
                      required
                    >
                      <Input
                        id="wr-stmt-ref"
                        value={matchedRef || wire.manualBankRef || ""}
                        onChange={(e) => setMatchedRef(e.target.value)}
                        className="font-mono"
                      />
                    </FormField>
                  </>
                ) : (
                  <FormField
                    label="Bounce Reason"
                    htmlFor="wr-bounce-reason"
                    required
                  >
                    <Textarea
                      id="wr-bounce-reason"
                      rows={2}
                      value={bounceReason}
                      onChange={(e) => setBounceReason(e.target.value)}
                      placeholder="e.g. Invalid beneficiary IBAN"
                    />
                  </FormField>
                )}
              </>
            ) : null}

            {wire.status === "Returned by Bank — Action Required" ? (
              <>
                <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Bounce Reason: {wire.bounceReason ?? "Returned by bank"}
                </div>

                <FormField label="Resolution" htmlFor="wr-ret-action" required>
                  <Select
                    value={returnAction}
                    onValueChange={(v) =>
                      setReturnAction(v as "resend" | "refund")
                    }
                  >
                    <SelectTrigger id="wr-ret-action">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="resend">
                        Re-send (corrected IBAN)
                      </SelectItem>
                      <SelectItem value="refund">
                        Refund to customer
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>

                {returnAction === "resend" ? (
                  <FormField
                    label="Corrected IBAN"
                    htmlFor="wr-corr-iban"
                    required
                  >
                    <Input
                      id="wr-corr-iban"
                      value={correctedIban}
                      onChange={(e) => setCorrectedIban(e.target.value)}
                      placeholder="Enter corrected IBAN"
                      className="font-mono"
                    />
                  </FormField>
                ) : (
                  <FormField
                    label="Refund Reason"
                    htmlFor="wr-refund-reason"
                    required
                  >
                    <Textarea
                      id="wr-refund-reason"
                      rows={2}
                      value={refundReason}
                      onChange={(e) => setRefundReason(e.target.value)}
                      placeholder="Reason for refunding to customer..."
                    />
                  </FormField>
                )}
              </>
            ) : null}

            {err ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {err}
              </p>
            ) : null}
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            {wire.status === "Pending Wire Dispatch" ? (
              <Button type="button" onClick={handleDispatchSubmit}>
                Confirm Dispatch (Manager PIN)
              </Button>
            ) : wire.status === "Dispatched" ? (
              <Button type="button" onClick={handleDispatchedStageSubmit}>
                Save Statement Action
              </Button>
            ) : (
              <Button type="button" onClick={handleReturnSubmit}>
                Confirm Resolution (Manager PIN)
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="Manager PIN"
        title="Authorize Bank Wire Action"
        reason="Manager PIN required for manual bank wire dispatch or bounce resolution."
        onVerified={finalizePin}
      />
    </>
  );
}

/* ============================================================================
 * MODAL 3 — New Future Currency Commitment (Cases 44 & 48, OD-09)
 * ==========================================================================*/
export function NewCommitmentModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const role = useRoleStore((s) => s.role);
  const customers = useCustomersStore(
    (s) => s.customersByBranch[activeBranchId],
  );
  const createCommitment = useCommitmentsStore((s) => s.createCommitment);

  const [customerSearch, setCustomerSearch] = useState("");
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [reqCcy, setReqCcy] = useState<CurrencyCode>("AED");
  const [reqAmount, setReqAmount] = useState("");
  const [payCcy, setPayCcy] = useState<CurrencyCode>("PKR");
  const [initialStatus, setInitialStatus] = useState<
    | "Customer Request"
    | "Provisional Quote"
    | "Confirmed Commitment (Sourcing In Progress)"
  >("Provisional Quote");
  const [advanceAmount, setAdvanceAmount] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [notes, setNotes] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [staffPinOpen, setStaffPinOpen] = useState(false);
  const [managerPinOpen, setManagerPinOpen] = useState(false);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) || c.id.toLowerCase().includes(q),
    );
  }, [customers, customerSearch]);

  const customer = customers.find((c) => c.id === customerId) ?? customers[0];
  const pair =
    reqCcy !== payCcy ? getDirectedPair(reqCcy, payCcy) : null;
  const provisionalRate = pair ? getReferenceRate(pair) : "1.0000";

  const handleSubmit = () => {
    setErr(null);
    if (!customer) {
      setErr("Select a customer.");
      return;
    }
    if (!isPositiveAmount(reqAmount)) {
      setErr("Enter a requested amount greater than 0.");
      return;
    }
    if (advanceAmount.trim() && !isNonNegativeAmount(advanceAmount)) {
      setErr("Advance must be 0 or greater.");
      return;
    }
    if (initialStatus === "Confirmed Commitment (Sourcing In Progress)") {
      setManagerPinOpen(true);
    } else {
      setStaffPinOpen(true);
    }
  };

  const finalize = () => {
    if (!customer) return;
    const created = createCommitment({
      branch: activeBranchId,
      customerId: customer.id,
      customerName: customer.fullName,
      requestedCurrency: reqCcy,
      requestedAmountStr: reqAmount,
      paymentCurrency: payCcy,
      provisionalRate,
      initialStatus,
      advanceAmountStr: advanceAmount.trim() || undefined,
      expectedSourcingDate: expectedDate || undefined,
      notes,
      actor: `${role} (${activeBranchId})`,
    });
    toast.success(`Future Commitment created (${created.ref})`, {
      description: `Status: ${created.status}`,
    });
    setReqAmount("");
    setAdvanceAmount("");
    setNotes("");
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Future Currency Commitment</DialogTitle>
            <DialogDescription>
              Provisional quotes are display-only and never lock future FX rates.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            <FormField label="Customer" htmlFor="fc-cust" required>
              <div className="space-y-1.5">
                <Input
                  placeholder="Search customer..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  className="h-8 text-xs"
                />
                <Select
                  value={customer?.id ?? ""}
                  onValueChange={setCustomerId}
                >
                  <SelectTrigger id="fc-cust">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredCustomers.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.fullName} ({c.id})
                        {c.statuses.includes("Pending Activation")
                          ? " · Pending Activation"
                          : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Requested Currency" htmlFor="fc-req-ccy" required>
                <Select
                  value={reqCcy}
                  onValueChange={(v) => setReqCcy(v as CurrencyCode)}
                >
                  <SelectTrigger id="fc-req-ccy">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCY_CODES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField
                label={`Requested Amount (${reqCcy})`}
                htmlFor="fc-req-amt"
                required
              >
                <Input
                  id="fc-req-amt"
                  type="number"
                  step="0.01"
                  value={reqAmount}
                  onChange={(e) => setReqAmount(e.target.value)}
                  className="font-mono"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Payment Currency" htmlFor="fc-pay-ccy" required>
                <Select
                  value={payCcy}
                  onValueChange={(v) => setPayCcy(v as CurrencyCode)}
                >
                  <SelectTrigger id="fc-pay-ccy">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCY_CODES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">
                  Indicative / Provisional Rate
                </p>
                <p className="text-sm font-mono font-semibold">{provisionalRate}</p>
                <p className="text-[11px] font-medium text-amber-800">
                  Provisional — not a locked rate
                </p>
              </div>
            </div>

            <FormField label="Initial Stage" htmlFor="fc-init-status" required>
              <Select
                value={initialStatus}
                onValueChange={(v) =>
                  setInitialStatus(
                    v as
                      | "Customer Request"
                      | "Provisional Quote"
                      | "Confirmed Commitment (Sourcing In Progress)",
                  )
                }
              >
                <SelectTrigger id="fc-init-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Customer Request">
                    Customer Request (Staff PIN)
                  </SelectItem>
                  <SelectItem value="Provisional Quote">
                    Provisional Quote (Staff PIN)
                  </SelectItem>
                  <SelectItem value="Confirmed Commitment (Sourcing In Progress)">
                    Confirmed Commitment (Sourcing In Progress) (Manager PIN)
                  </SelectItem>
                </SelectContent>
              </Select>
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField
                label={`Optional Advance (${payCcy})`}
                htmlFor="fc-advance"
                hint="Advances are subject to pending client confirmation (OD-09)"
              >
                <Input
                  id="fc-advance"
                  type="number"
                  step="0.01"
                  value={advanceAmount}
                  onChange={(e) => setAdvanceAmount(e.target.value)}
                  placeholder="0.00"
                  className="font-mono"
                />
              </FormField>

              <FormField label="Expected Sourcing Date" htmlFor="fc-exp-date">
                <Input
                  id="fc-exp-date"
                  type="date"
                  value={expectedDate}
                  onChange={(e) => setExpectedDate(e.target.value)}
                  className="font-mono"
                />
              </FormField>
            </div>

            <FormField label="Notes" htmlFor="fc-notes">
              <Textarea
                id="fc-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </FormField>

            {err ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {err}
              </p>
            ) : null}
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleSubmit}>
              {initialStatus === "Confirmed Commitment (Sourcing In Progress)"
                ? "Confirm Commitment (Manager PIN)"
                : "Create Commitment (Staff PIN)"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={staffPinOpen}
        onOpenChange={setStaffPinOpen}
        variant="Staff PIN"
        title="Log Future Commitment"
        reason="Staff PIN required to log Customer Request / Provisional Quote."
        onVerified={finalize}
      />

      <PinPrompt
        open={managerPinOpen}
        onOpenChange={setManagerPinOpen}
        variant="Manager PIN"
        title="Confirm Future Commitment"
        reason="Manager PIN required to confirm commitment and start sourcing."
        onVerified={finalize}
      />
    </>
  );
}

/* ============================================================================
 * MODAL 4 — Confirm Sourcing Receipt / Deliver / Mark Delayed / Cancel & Refund
 * ==========================================================================*/
type FcAction = "confirm" | "sourcing" | "deliver" | "delay" | "cancel";

export function ManageCommitmentModal({
  commitment,
  onClose,
  actorTag,
}: {
  commitment: FutureCommitmentRecord | null;
  onClose: () => void;
  actorTag?: string;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const targetBranch = commitment?.branch ?? activeBranchId;
  const role = useRoleStore((s) => s.role);
  const confirmCommitment = useCommitmentsStore((s) => s.confirmCommitment);
  const confirmSourcingReceipt = useCommitmentsStore(
    (s) => s.confirmSourcingReceipt,
  );
  const deliverCommitment = useCommitmentsStore((s) => s.deliverCommitment);
  const markDelayed = useCommitmentsStore((s) => s.markDelayed);
  const cancelAndRefund = useCommitmentsStore((s) => s.cancelAndRefund);
  const addTransaction = useLedgerStore((s) => s.addTransaction);

  const defaultAction: FcAction =
    commitment?.status === "Customer Request" ||
    commitment?.status === "Provisional Quote"
      ? "confirm"
      : commitment?.status === "Available for Delivery (ReservedForFutureCommitment)" ||
          commitment?.status === "Partially Delivered"
        ? "deliver"
        : "sourcing";

  const [action, setAction] = useState<FcAction>(defaultAction);
  const [receivedAmt, setReceivedAmt] = useState("");
  const [deliverAmt, setDeliverAmt] = useState("");
  const [deliveryRate, setDeliveryRate] = useState(
    commitment?.provisionalRate ?? "1.00",
  );
  const [overrideReason, setOverrideReason] = useState("");
  const [allocateAdvance, setAllocateAdvance] = useState("");
  const [delayReason, setDelayReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");

  const [err, setErr] = useState<string | null>(null);
  const [staffPinOpen, setStaffPinOpen] = useState(false);
  const [managerPinOpen, setManagerPinOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);

  if (!commitment) return null;

  const actor = `${role} (${activeBranchId})`;
  const reqCcy = commitment.requestedAmount.currency;
  const payCcy = commitment.paymentCurrency;
  const pair = reqCcy !== payCcy ? getDirectedPair(reqCcy, payCcy) : null;
  const guardrail = pair ? isRateWithinGuardrail(pair, deliveryRate) : null;
  const needsOverride = Boolean(
    pair && guardrail?.valid && !guardrail.withinGuardrail,
  );

  const remainingAdvance = commitment.advance
    ? new Decimal(commitment.advance.amount.amount)
        .sub(new Decimal(commitment.advance.allocated.amount))
        .sub(new Decimal(commitment.advance.refunded.amount))
    : new Decimal(0);

  const paymentEquivalentStr = isPositiveAmount(deliverAmt)
    ? reqCcy === payCcy
      ? new Decimal(deliverAmt).toFixed(2)
      : convertCurrencyAmount(deliverAmt, deliveryRate)
    : "0.00";

  const handleSubmit = () => {
    setErr(null);
    if (action === "confirm") {
      setManagerPinOpen(true);
      return;
    }
    if (action === "sourcing") {
      if (!isPositiveAmount(receivedAmt)) {
        setErr("Enter a received sourcing amount greater than 0.");
        return;
      }
      setManagerPinOpen(true);
      return;
    }
    if (action === "deliver") {
      if (!isPositiveAmount(deliverAmt)) {
        setErr("Enter a delivery amount greater than 0.");
        return;
      }
      if (
        new Decimal(deliverAmt).gt(
          new Decimal(commitment.reservedForFutureCommitment.amount),
        )
      ) {
        setErr(
          `Exceeds Available for Delivery (${formatMoney(
            commitment.reservedForFutureCommitment,
          )}).`,
        );
        return;
      }
      if (pair && !guardrail?.valid) {
        setErr("Enter a valid positive delivery spot rate.");
        return;
      }
      if (needsOverride && !overrideReason.trim()) {
        setErr("Delivery rate is outside guardrail; override reason required.");
        return;
      }
      if (allocateAdvance.trim()) {
        if (!isNonNegativeAmount(allocateAdvance)) {
          setErr("Advance allocation must be 0 or greater.");
          return;
        }
        if (new Decimal(allocateAdvance).gt(remainingAdvance)) {
          setErr(
            `Advance allocation exceeds remaining advance (${payCcy} ${remainingAdvance.toFixed(
              2,
            )}).`,
          );
          return;
        }
      }
      if (needsOverride) setManagerPinOpen(true);
      else setStaffPinOpen(true);
      return;
    }
    if (action === "delay") {
      if (!delayReason.trim()) {
        setErr("Delay reason is required.");
        return;
      }
      setManagerPinOpen(true);
      return;
    }
    if (action === "cancel") {
      if (!cancelReason.trim()) {
        setErr("Cancellation reason is required.");
        return;
      }
      setManagerPinOpen(true);
    }
  };

  const finalize = () => {
    if (action === "confirm") {
      confirmCommitment(commitment.id, actor);
      toast.success(`${commitment.ref} moved to Confirmed Commitment`);
      onClose();
    } else if (action === "sourcing") {
      confirmSourcingReceipt(commitment.id, receivedAmt, actor);
      toast.success(`${commitment.ref} sourcing receipt confirmed`);
      onClose();
    } else if (action === "deliver") {
      deliverCommitment(commitment.id, {
        deliverAmountStr: deliverAmt,
        finalRate: deliveryRate,
        paymentAmountStr: paymentEquivalentStr,
        allocateAdvanceStr: allocateAdvance.trim() || undefined,
        guardrailOverride: needsOverride,
        overrideReason: needsOverride ? overrideReason.trim() : undefined,
        actor,
      });
      toast.success(`${commitment.ref} delivery recorded`);
      setPrintOpen(true);
    } else if (action === "delay") {
      markDelayed(commitment.id, delayReason, actor);
      toast.warning(`${commitment.ref} marked Delayed`);
      onClose();
    } else if (action === "cancel") {
      cancelAndRefund(commitment.id, cancelReason, actor);
      if (remainingAdvance.gt(0)) {
        addTransaction(targetBranch, {
          type: "Hawala Cash Refund",
          branch: targetBranch,
          createdBy: actorTag ?? actor,
          customerId: commitment.customerId,
          customerName: commitment.customerName,
          primaryAmount: createMoney(remainingAdvance.toFixed(2), payCcy),
          noteCondition: "Normal",
          narration: `Commitment Advance Refund (${commitment.ref}) — contra entry: ${cancelReason.trim()}`,
          linkRef: commitment.ref,
        });
      }
      toast.success(`${commitment.ref} Cancelled & Refunded`);
      onClose();
    }
  };

  return (
    <>
      <Dialog open={Boolean(commitment)} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Manage Commitment — {commitment.ref}</DialogTitle>
            <DialogDescription>
              {commitment.customerName} · Requested{" "}
              {formatMoney(commitment.requestedAmount)} ·{" "}
              <span className="font-medium">
                Provisional rate {commitment.provisionalRate} (Provisional — not a locked rate)
              </span>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            <div className="rounded-md border border-border bg-muted/20 p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status:</span>
                <span className="font-medium">{commitment.status}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Available for Delivery (Reserved):
                </span>
                <MoneyDisplay
                  value={commitment.reservedForFutureCommitment}
                  className="font-semibold"
                />
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Delivered So Far:</span>
                <MoneyDisplay value={commitment.deliveredAmount} />
              </div>
              {commitment.advance ? (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Remaining Advance:</span>
                  <span className="font-mono font-semibold">
                    {payCcy} {remainingAdvance.toFixed(2)}
                  </span>
                </div>
              ) : null}
            </div>

            {commitment.advance ? (
              <p className="text-[11px] text-muted-foreground">
                Advances are subject to pending client confirmation (OD-09).
              </p>
            ) : null}

            <FormField label="Action" htmlFor="fc-action" required>
              <Select
                value={action}
                onValueChange={(v) => {
                  setErr(null);
                  setAction(v as FcAction);
                }}
              >
                <SelectTrigger id="fc-action">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="confirm">
                    Confirm Commitment (Manager PIN)
                  </SelectItem>
                  <SelectItem value="sourcing">
                    Confirm sourcing receipt
                  </SelectItem>
                  <SelectItem value="deliver">Deliver</SelectItem>
                  <SelectItem value="delay">Mark Delayed</SelectItem>
                  <SelectItem value="cancel">Cancel & Refund Advance</SelectItem>
                </SelectContent>
              </Select>
            </FormField>

            {action === "sourcing" ? (
              <FormField
                label={`Amount Sourced & Received (${reqCcy})`}
                htmlFor="fc-src-amt"
                hint="Not yet reflected in BR-05 vault figures"
                required
              >
                <Input
                  id="fc-src-amt"
                  type="number"
                  step="0.01"
                  value={receivedAmt}
                  onChange={(e) => setReceivedAmt(e.target.value)}
                  className="font-mono"
                />
              </FormField>
            ) : null}

            {action === "deliver" ? (
              <>
                <FormField
                  label={`Deliver Now (${reqCcy})`}
                  htmlFor="fc-del-amt"
                  hint={`Max available: ${formatMoney(
                    commitment.reservedForFutureCommitment,
                  )}`}
                  required
                >
                  <Input
                    id="fc-del-amt"
                    type="number"
                    step="0.01"
                    value={deliverAmt}
                    onChange={(e) => setDeliverAmt(e.target.value)}
                    className="font-mono"
                  />
                </FormField>

                {reqCcy !== payCcy ? (
                  <FormField
                    label={`Final Spot Rate (${pair ?? `${reqCcy}->${payCcy}`})`}
                    htmlFor="fc-del-rate"
                    hint={`Guardrail ±${SPOT_GUARDRAIL_PCT}% · Customer pays ${payCcy} ${paymentEquivalentStr}`}
                    required
                  >
                    <Input
                      id="fc-del-rate"
                      type="number"
                      step="0.0001"
                      value={deliveryRate}
                      onChange={(e) => setDeliveryRate(e.target.value)}
                      className="font-mono"
                    />
                  </FormField>
                ) : null}

                {needsOverride ? (
                  <FormField
                    label="Rate Override Reason (Manager PIN required)"
                    htmlFor="fc-del-override"
                    required
                  >
                    <Input
                      id="fc-del-override"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                    />
                  </FormField>
                ) : null}

                {commitment.advance && remainingAdvance.gt(0) ? (
                  <FormField
                    label={`Allocate Advance (${payCcy})`}
                    htmlFor="fc-alloc-adv"
                    hint={`Remaining advance: ${payCcy} ${remainingAdvance.toFixed(
                      2,
                    )} · Advances are subject to pending client confirmation (OD-09)`}
                  >
                    <Input
                      id="fc-alloc-adv"
                      type="number"
                      step="0.01"
                      value={allocateAdvance}
                      onChange={(e) => setAllocateAdvance(e.target.value)}
                      placeholder="0.00"
                      className="font-mono"
                    />
                  </FormField>
                ) : null}
              </>
            ) : null}

            {action === "delay" ? (
              <FormField label="Delay Reason" htmlFor="fc-delay-reason" required>
                <Textarea
                  id="fc-delay-reason"
                  rows={2}
                  value={delayReason}
                  onChange={(e) => setDelayReason(e.target.value)}
                />
              </FormField>
            ) : null}

            {action === "cancel" ? (
              <FormField
                label="Cancellation Reason"
                htmlFor="fc-cancel-reason"
                required
              >
                <Textarea
                  id="fc-cancel-reason"
                  rows={2}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                />
              </FormField>
            ) : null}

            {err ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {err}
              </p>
            ) : null}
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button type="button" onClick={handleSubmit}>
              Confirm Action
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={staffPinOpen}
        onOpenChange={setStaffPinOpen}
        variant="Staff PIN"
        title="Authorize Commitment Delivery"
        reason="Staff PIN required to deliver future currency commitment."
        onVerified={finalize}
      />

      <PinPrompt
        open={managerPinOpen}
        onOpenChange={setManagerPinOpen}
        variant="Manager PIN"
        title="Manager Authorization Required"
        reason="Manager PIN required for confirmation, sourcing receipt, override, delay, or cancellation."
        onVerified={finalize}
      />

      <PrintDialog
        open={printOpen}
        onOpenChange={(o) => {
          setPrintOpen(o);
          if (!o) onClose();
        }}
        title="Commitment Delivery Receipt"
        referenceCode={commitment.ref}
        branchLabel={BRANCH_REGISTRY[activeBranchId].label}
        timestamp="Today"
        watermark="ORIGINAL"
        defaultCustomerCopy={false}
        defaultOfficeCopy={false}
        skipLabel="Skip (no print)"
        onPrintConfirm={() => {
          toast.success(`Receipt printed (ORIGINAL) for ${commitment.ref}`);
          onClose();
        }}
      >
        <div className="grid grid-cols-2 gap-y-1.5 gap-x-4">
          <span className="text-slate-500">Customer:</span>
          <span className="font-medium">{commitment.customerName}</span>
          <span className="text-slate-500">Delivered:</span>
          <span className="font-mono font-semibold">
            {reqCcy} {deliverAmt || "0.00"}
          </span>
          <span className="text-slate-500">Customer Paid:</span>
          <span className="font-mono font-semibold">
            {payCcy} {paymentEquivalentStr}
          </span>
        </div>
      </PrintDialog>
    </>
  );
}

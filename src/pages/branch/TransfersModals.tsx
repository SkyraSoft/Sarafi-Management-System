import { useMemo, useState, type FormEvent } from "react";
import Decimal from "decimal.js";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatMoney } from "@/lib/money";
import { computeUsablePhysicalCash, useCashStore } from "@/stores/cashStore";
import type { IdentityDocType } from "@/mock/customers";
import {
  getHawalaRemaining,
  type HawalaRecord,
  type PromisedTranche,
} from "@/mock/hawalas";
import { getBranchTodayIso } from "@/mock/loans";
import { useCustomersStore } from "@/stores/customersStore";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useHawalaStore } from "@/stores/hawalaStore";
import { useRoleStore } from "@/stores/roleStore";
import { useWireStore } from "@/stores/wireStore";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DocumentCapturePlaceholder,
  FormField,
  PinPrompt,
} from "@/components/sarafi";

const ID_DOC_TYPES: IdentityDocType[] = [
  "CNIC",
  "National ID",
  "Emirates ID",
  "Iqama",
  "Passport",
  "Other",
];

function isPositiveAmount(val: string): boolean {
  try {
    const d = new Decimal(val);
    return d.isFinite() && d.gt(0);
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/* Pay Out Dialog (Full/Partial Cash Payout or Tranche Payout)                */
/* -------------------------------------------------------------------------- */

export function PayOutModal({
  open,
  onOpenChange,
  hawala,
  fixedTranche,
  onSwitchToSplit,
  onReceiptReady,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hawala: HawalaRecord | null;
  fixedTranche?: PromisedTranche | null;
  onSwitchToSplit?: (hawala: HawalaRecord, prefillPaidNow: string) => void;
  onReceiptReady: (title: string, hawala: HawalaRecord, paidStr: string) => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const role = useRoleStore((s) => s.role);
  const payOutHawala = useHawalaStore((s) => s.payOutHawala);
  const payTranche = useHawalaStore((s) => s.payTranche);
  const consumeReserved = useCustomersStore((s) => s.consumeReserved);

  const remaining = hawala ? getHawalaRemaining(hawala) : null;
  const defaultAmount = fixedTranche
    ? fixedTranche.amount.amount
    : remaining?.amount ?? "0.00";

  const positions = useCashStore((s) => s.positions);
  const [idType, setIdType] = useState<IdentityDocType>("CNIC");
  const [idOtherDesc, setIdOtherDesc] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [idChecked, setIdChecked] = useState(false);
  const [pickupCode, setPickupCode] = useState("");
  const [payAmount, setPayAmount] = useState(defaultAmount);
  const [formError, setFormError] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);

  if (!hawala || !remaining) return null;

  const branchUsableCash = computeUsablePhysicalCash(
    positions[hawala.receivingBranch][hawala.payoutCurrency],
  );

  const enteredValid = isPositiveAmount(payAmount);
  const exceedsRemaining =
    enteredValid && new Decimal(payAmount).gt(new Decimal(remaining.amount));
  const exceedsBranchCash =
    enteredValid &&
    new Decimal(payAmount).gt(new Decimal(branchUsableCash.amount));

  const validateCollector = (): boolean => {
    setFormError(null);
    if (!idNumber.trim()) {
      setFormError("Collector identity document number is required.");
      return false;
    }
    if (idType === "Other" && !idOtherDesc.trim()) {
      setFormError("Describe the identity document when type is Other.");
      return false;
    }
    if (!idChecked) {
      setFormError("Confirm ID checked against beneficiary details.");
      return false;
    }
    if (pickupCode.trim() !== hawala.pickupCode) {
      setFormError("Invalid pickup code. Must match the 6-digit Hawala code.");
      return false;
    }
    return true;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!validateCollector()) return;
    if (!enteredValid) {
      setFormError("Enter a payout amount greater than 0.");
      return;
    }
    if (exceedsRemaining) {
      setFormError(
        `Amount exceeds remaining payout (${formatMoney(remaining)}).`,
      );
      return;
    }
    if (exceedsBranchCash) {
      setFormError(
        `Exceeds branch Usable Physical Cash (${formatMoney(branchUsableCash)}).`,
      );
      return;
    }
    setPinOpen(true);
  };

  const finalizePayout = () => {
    const collectorSummary = `${hawala.beneficiary.name} (${idType} ${idNumber.trim()})`;
    const actor = `${role} (${activeBranchId})`;

    if (fixedTranche) {
      const cashRes = useCashStore
        .getState()
        .applyPostings(hawala.receivingBranch, [
          {
            location: { kind: "usable_cash_out" },
            currency: hawala.payoutCurrency,
            delta: `-${fixedTranche.amount.amount}`,
            source: 1,
          },
        ]);
      if (!cashRes.ok) {
        setFormError(cashRes.error);
        return;
      }
      const res = payTranche(
        hawala.id,
        fixedTranche.id,
        collectorSummary,
        actor,
      );
      if (
        res.fullyPaid &&
        (hawala.fundingSource ?? "Sender's Katha pocket") ===
          "Sender's Katha pocket"
      ) {
        consumeReserved(
          hawala.originBranch,
          hawala.senderCustomerId,
          hawala.sourceCurrency,
          hawala.sourceAmount.amount,
        );
      }
      toast.success(`Tranche #${fixedTranche.trancheNumber} paid (${hawala.ref})`);
      onReceiptReady(
        "Promised Tranche Receipt",
        res.hawala ?? hawala,
        fixedTranche.amount.amount,
      );
    } else {
      const amtStr = new Decimal(payAmount).toFixed(2);
      const cashRes = useCashStore
        .getState()
        .applyPostings(hawala.receivingBranch, [
          {
            location: { kind: "usable_cash_out" },
            currency: hawala.payoutCurrency,
            delta: `-${amtStr}`,
            source: 1,
          },
        ]);
      if (!cashRes.ok) {
        setFormError(cashRes.error);
        return;
      }
      const res = payOutHawala(hawala.id, amtStr, collectorSummary, actor);
      if (
        res.fullyPaid &&
        (hawala.fundingSource ?? "Sender's Katha pocket") ===
          "Sender's Katha pocket"
      ) {
        consumeReserved(
          hawala.originBranch,
          hawala.senderCustomerId,
          hawala.sourceCurrency,
          hawala.sourceAmount.amount,
        );
      }
      toast.success(`Payout completed (${hawala.ref})`);
      onReceiptReady("Hawala Payout Receipt", res.hawala ?? hawala, amtStr);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {fixedTranche
                ? `Pay Tranche #${fixedTranche.trancheNumber} — ${hawala.ref}`
                : `Pay Out Hawala — ${hawala.ref}`}
            </DialogTitle>
            <DialogDescription>
              Beneficiary: {hawala.beneficiary.name} · Remaining:{" "}
              {formatMoney(remaining)}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Collector ID Type" htmlFor="po-id-type" required>
                <Select
                  value={idType}
                  onValueChange={(v) => setIdType(v as IdentityDocType)}
                >
                  <SelectTrigger id="po-id-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ID_DOC_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Collector ID Number" htmlFor="po-id-num" required>
                <Input
                  id="po-id-num"
                  value={idNumber}
                  onChange={(e) => setIdNumber(e.target.value)}
                  placeholder="Document number"
                />
              </FormField>
            </div>

            {idType === "Other" ? (
              <FormField label="Other ID Description" htmlFor="po-id-other" required>
                <Input
                  id="po-id-other"
                  value={idOtherDesc}
                  onChange={(e) => setIdOtherDesc(e.target.value)}
                  placeholder="Describe ID document"
                />
              </FormField>
            ) : null}

            <DocumentCapturePlaceholder label="Collector ID Photo" />

            <div className="flex items-center gap-2 rounded-md border border-border bg-muted/30 p-3">
              <Checkbox
                id="po-id-checked"
                checked={idChecked}
                onCheckedChange={(c) => setIdChecked(Boolean(c))}
              />
              <Label htmlFor="po-id-checked" className="text-xs cursor-pointer">
                ID checked against beneficiary details
              </Label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="6-Digit Pickup Code" htmlFor="po-pickup" required>
                <Input
                  id="po-pickup"
                  value={pickupCode}
                  onChange={(e) => setPickupCode(e.target.value)}
                  placeholder="6-digit code"
                  className="font-mono"
                />
              </FormField>

              <FormField
                label={`Amount to Pay Now (${hawala.payoutCurrency})`}
                htmlFor="po-amt"
                hint={`Branch Usable Cash: ${formatMoney(branchUsableCash)}`}
                required
              >
                <Input
                  id="po-amt"
                  type="number"
                  step="0.01"
                  disabled={Boolean(fixedTranche)}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="font-mono"
                />
              </FormField>
            </div>

            {exceedsBranchCash && !fixedTranche && onSwitchToSplit ? (
              <div className="rounded-md border border-amber-300 bg-amber-50 p-3 space-y-2 text-xs text-amber-950">
                <p className="font-medium">
                  Insufficient Usable Physical Cash ({formatMoney(branchUsableCash)}) for full payout.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onOpenChange(false);
                      onSwitchToSplit(hawala, branchUsableCash.amount);
                    }}
                  >
                    Pay what is available
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onOpenChange(false);
                      onSwitchToSplit(hawala, "0.00");
                    }}
                  >
                    Split into promised tranches
                  </Button>
                </div>
              </div>
            ) : null}

            {formError ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {formError}
              </p>
            ) : null}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit">Confirm Pay Out (Staff PIN)</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="Staff PIN"
        title="Authorize Hawala Payout"
        reason={`Enter Staff PIN to pay ${hawala.payoutCurrency} ${payAmount} for ${hawala.ref}.`}
        onVerified={finalizePayout}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Modal 1 — Split Promised Tranche                                           */
/* -------------------------------------------------------------------------- */

export function SplitTrancheModal({
  open,
  onOpenChange,
  hawala,
  initialPaidNow = "0.00",
  onReceiptReady,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hawala: HawalaRecord | null;
  initialPaidNow?: string;
  onReceiptReady: (title: string, hawala: HawalaRecord, paidStr: string) => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const role = useRoleStore((s) => s.role);
  const splitIntoTranches = useHawalaStore((s) => s.splitIntoTranches);
  const todayIso = getBranchTodayIso(activeBranchId);

  const [paidNow, setPaidNow] = useState(initialPaidNow);
  const [tranches, setTranches] = useState<
    Array<{ amountStr: string; promisedDate: string }>
  >([{ amountStr: "", promisedDate: todayIso }]);
  const [formError, setFormError] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);

  const positions = useCashStore((s) => s.positions);
  const remaining = hawala ? getHawalaRemaining(hawala) : null;
  const branchUsableCash = hawala
    ? computeUsablePhysicalCash(
        positions[hawala.receivingBranch][hawala.payoutCurrency],
      )
    : null;

  const { allocatedTotal, difference } = useMemo(() => {
    if (!remaining) return { allocatedTotal: "0.00", difference: "0.00" };
    try {
      let sum = new Decimal(paidNow || "0");
      for (const t of tranches) {
        sum = sum.add(new Decimal(t.amountStr || "0"));
      }
      const diff = new Decimal(remaining.amount).sub(sum);
      return {
        allocatedTotal: sum.toFixed(2),
        difference: diff.toFixed(2),
      };
    } catch {
      return { allocatedTotal: "0.00", difference: remaining.amount };
    }
  }, [paidNow, tranches, remaining]);

  if (!hawala || !remaining || !branchUsableCash) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    let paidDec: Decimal;
    try {
      paidDec = new Decimal(paidNow || "0");
      if (paidDec.lt(0)) throw new Error();
    } catch {
      setFormError("Paid-now amount must be 0 or greater.");
      return;
    }
    if (paidDec.gt(new Decimal(branchUsableCash.amount))) {
      setFormError(
        `Paid-now exceeds branch Usable Physical Cash (${formatMoney(
          branchUsableCash,
        )}).`,
      );
      return;
    }
    for (const t of tranches) {
      if (!isPositiveAmount(t.amountStr)) {
        setFormError("Every tranche must have an amount greater than 0.");
        return;
      }
      if (!t.promisedDate || t.promisedDate < todayIso) {
        setFormError("Every tranche promised date must be today or later.");
        return;
      }
    }
    if (Number(difference) !== 0) {
      setFormError(
        `Paid now + tranches (${hawala.payoutCurrency} ${allocatedTotal}) must equal remaining ${formatMoney(
          remaining,
        )} (difference: ${hawala.payoutCurrency} ${difference}).`,
      );
      return;
    }
    setPinOpen(true);
  };

  const finalizeSplit = () => {
    const paidNowDec = new Decimal(paidNow || "0");
    if (paidNowDec.gt(0)) {
      const cashRes = useCashStore
        .getState()
        .applyPostings(hawala.receivingBranch, [
          {
            location: { kind: "usable_cash_out" },
            currency: hawala.payoutCurrency,
            delta: `-${paidNowDec.toFixed(2)}`,
            source: 1,
          },
        ]);
      if (!cashRes.ok) {
        setFormError(cashRes.error);
        return;
      }
    }
    const updated = splitIntoTranches(
      hawala.id,
      paidNow || "0",
      tranches,
      `${role} (${activeBranchId})`,
    );
    toast.success(`Split into ${tranches.length} promised tranche(s)`, {
      description: `${hawala.ref} marked Partially Paid.`,
    });
    onReceiptReady(
      "Promised Tranche Receipt",
      updated ?? hawala,
      new Decimal(paidNow || "0").toFixed(2),
    );
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Split Promised Tranche — {hawala.ref}</DialogTitle>
            <DialogDescription>
              Remaining: {formatMoney(remaining)} · Branch Usable Cash:{" "}
              {formatMoney(branchUsableCash)}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField
              label={`Amount Paid Now (${hawala.payoutCurrency})`}
              htmlFor="sp-paid-now"
              hint="Optional (can be 0.00), within Usable Physical Cash."
            >
              <Input
                id="sp-paid-now"
                type="number"
                step="0.01"
                value={paidNow}
                onChange={(e) => setPaidNow(e.target.value)}
                className="font-mono"
              />
            </FormField>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">Promised Tranches</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1"
                  onClick={() =>
                    setTranches((prev) => [
                      ...prev,
                      { amountStr: "", promisedDate: todayIso },
                    ])
                  }
                >
                  <Plus className="h-3 w-3" />
                  Add Tranche
                </Button>
              </div>

              {tranches.map((tr, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-end rounded-md border border-border p-2.5"
                >
                  <FormField
                    label={`Tranche #${idx + 1} (${hawala.payoutCurrency})`}
                    htmlFor={`tr-amt-${idx}`}
                    required
                  >
                    <Input
                      id={`tr-amt-${idx}`}
                      type="number"
                      step="0.01"
                      value={tr.amountStr}
                      onChange={(e) =>
                        setTranches((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, amountStr: e.target.value } : x,
                          ),
                        )
                      }
                      placeholder="0.00"
                      className="font-mono"
                    />
                  </FormField>

                  <FormField
                    label="Promised Date"
                    htmlFor={`tr-date-${idx}`}
                    required
                  >
                    <Input
                      id={`tr-date-${idx}`}
                      type="date"
                      min={todayIso}
                      value={tr.promisedDate}
                      onChange={(e) =>
                        setTranches((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? { ...x, promisedDate: e.target.value }
                              : x,
                          ),
                        )
                      }
                      className="font-mono"
                    />
                  </FormField>

                  {tranches.length > 1 ? (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Remove tranche ${idx + 1}`}
                      onClick={() =>
                        setTranches((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>

            <div className="rounded-md border border-border bg-muted/30 px-3 py-2 text-xs flex justify-between">
              <span>Difference from Remaining:</span>
              <span
                className={
                  Number(difference) === 0
                    ? "font-mono font-semibold text-emerald-700"
                    : "font-mono font-semibold text-amber-800"
                }
              >
                {hawala.payoutCurrency} {difference}
              </span>
            </div>

            {formError ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {formError}
              </p>
            ) : null}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit">Confirm Split (Staff PIN)</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="Staff PIN"
        title="Authorize Promised Tranche Split"
        reason={`Enter Staff PIN to split ${hawala.ref} into promised tranches.`}
        onVerified={finalizeSplit}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Modal 2 — Hybrid Split Payout (Pakistan PKR only)                          */
/* -------------------------------------------------------------------------- */

export function HybridSplitModal({
  open,
  onOpenChange,
  hawala,
  onReceiptReady,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hawala: HawalaRecord | null;
  onReceiptReady: (title: string, hawala: HawalaRecord, paidStr: string) => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const role = useRoleStore((s) => s.role);
  const executeHybridSplit = useHawalaStore((s) => s.executeHybridSplit);
  const addWireDispatch = useWireStore((s) => s.addWireDispatch);

  const [cashSlice, setCashSlice] = useState("");
  const [bankSlice, setBankSlice] = useState("");
  const [iban, setIban] = useState(
    hawala?.beneficiary.payoutMethod === "Bank IBAN"
      ? hawala.beneficiary.cityOrIban
      : "",
  );
  const positions = useCashStore((s) => s.positions);
  const [formError, setFormError] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);

  if (!hawala) return null;

  const remaining = getHawalaRemaining(hawala);
  const branchUsableCash = computeUsablePhysicalCash(
    positions[hawala.receivingBranch][hawala.payoutCurrency],
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!isPositiveAmount(cashSlice) || !isPositiveAmount(bankSlice)) {
      setFormError("Both cash slice and bank slice must be greater than 0.");
      return;
    }
    if (new Decimal(cashSlice).gt(new Decimal(branchUsableCash.amount))) {
      setFormError(
        `Cash slice exceeds branch Usable Physical Cash (${formatMoney(
          branchUsableCash,
        )}).`,
      );
      return;
    }
    const sum = new Decimal(cashSlice).add(new Decimal(bankSlice));
    if (!sum.eq(new Decimal(remaining.amount))) {
      setFormError(
        `Cash slice + Bank slice (${hawala.payoutCurrency} ${sum.toFixed(
          2,
        )}) must equal remaining ${formatMoney(remaining)} exactly.`,
      );
      return;
    }
    if (iban.replace(/\s+/g, "").length < 10) {
      setFormError("Enter a valid beneficiary IBAN (at least 10 characters).");
      return;
    }
    setPinOpen(true);
  };

  const finalizeHybrid = () => {
    const cashStr = new Decimal(cashSlice).toFixed(2);
    const bankStr = new Decimal(bankSlice).toFixed(2);
    const cashRes = useCashStore
      .getState()
      .applyPostings(hawala.receivingBranch, [
        {
          location: { kind: "usable_cash_out" },
          currency: hawala.payoutCurrency,
          delta: `-${cashStr}`,
          source: 1,
        },
      ]);
    if (!cashRes.ok) {
      setFormError(cashRes.error);
      return;
    }
    const updated = executeHybridSplit(
      hawala.id,
      cashStr,
      bankStr,
      iban.trim(),
      hawala.beneficiary.name,
      `${role} (${activeBranchId})`,
    );
    addWireDispatch({
      hawalaRef: hawala.ref,
      branch: activeBranchId,
      beneficiary: hawala.beneficiary.name,
      iban: iban.trim(),
      amount: { amount: bankStr, currency: hawala.payoutCurrency },
    });

    toast.success(`Hybrid Split Payout initiated (${hawala.ref})`, {
      description: `Cash paid: PKR ${cashStr} · Bank slice queued: Pending Wire Dispatch.`,
    });
    onReceiptReady("Hybrid Payout Receipt", updated ?? hawala, cashStr);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Hybrid Split Payout (Cash + IBFT) — {hawala.ref}</DialogTitle>
            <DialogDescription>
              Remaining: {formatMoney(remaining)} · Branch Usable Cash:{" "}
              {formatMoney(branchUsableCash)}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Cash Slice (PKR)" htmlFor="hyb-cash" required>
                <Input
                  id="hyb-cash"
                  type="number"
                  step="0.01"
                  value={cashSlice}
                  onChange={(e) => setCashSlice(e.target.value)}
                  placeholder="0.00"
                  className="font-mono"
                />
              </FormField>
              <FormField label="Bank IBFT Slice (PKR)" htmlFor="hyb-bank" required>
                <Input
                  id="hyb-bank"
                  type="number"
                  step="0.01"
                  value={bankSlice}
                  onChange={(e) => setBankSlice(e.target.value)}
                  placeholder="0.00"
                  className="font-mono"
                />
              </FormField>
            </div>

            <FormField label="Beneficiary IBAN" htmlFor="hyb-iban" required>
              <Input
                id="hyb-iban"
                value={iban}
                onChange={(e) => setIban(e.target.value)}
                placeholder="PK36MEZN..."
                className="font-mono"
              />
            </FormField>

            {formError ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {formError}
              </p>
            ) : null}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit">Confirm Hybrid Split (Staff PIN)</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="Staff PIN"
        title="Authorize Hybrid Cash Slice"
        reason={`Enter Staff PIN to pay PKR ${cashSlice} cash and queue PKR ${bankSlice} IBFT.`}
        onVerified={finalizeHybrid}
      />
    </>
  );
}

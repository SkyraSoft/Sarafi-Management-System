import { useMemo, useState } from "react";
import Decimal from "decimal.js";
import { CheckCircle2, Copy } from "lucide-react";
import { toast } from "sonner";
import { BRAND_CONFIG } from "@/config/brand";
import { BRANCH_IDS, BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { createMoney, formatMoney } from "@/lib/money";
import type {
  HawalaFundingSource,
  HawalaRecord,
  ScheduledFxMode,
} from "@/mock/hawalas";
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
import { useCustomersStore } from "@/stores/customersStore";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useHawalaStore } from "@/stores/hawalaStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useRoleStore } from "@/stores/roleStore";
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
import { FormField } from "./FormField";
import { MoneyDisplay } from "./MoneyDisplay";
import { PinPrompt } from "./PinPrompt";
import { PrintDialog } from "./PrintSheet";
import { Stepper } from "./Stepper";

function isPositiveAmount(val: string): boolean {
  try {
    const d = new Decimal(val);
    return d.isFinite() && d.gt(0);
  } catch {
    return false;
  }
}

export function HawalaWizardModal({
  open,
  onOpenChange,
  onCompleted,
  allowOriginSelection = false,
  actorTag,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCompleted: (hawala: HawalaRecord) => void;
  allowOriginSelection?: boolean;
  actorTag?: string;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const [originBranch, setOriginBranch] = useState<BranchId>(activeBranchId);
  const effectiveOrigin = allowOriginSelection ? originBranch : activeBranchId;
  const branch = BRANCH_REGISTRY[effectiveOrigin];
  const role = useRoleStore((s) => s.role);
  const customers = useCustomersStore(
    (s) => s.customersByBranch[effectiveOrigin],
  );
  const reservePocket = useCustomersStore((s) => s.reservePocket);
  const createHawala = useHawalaStore((s) => s.createHawala);
  const addTransaction = useLedgerStore((s) => s.addTransaction);

  const [step, setStep] = useState(0);
  const [senderFilter, setSenderFilter] = useState("");
  const [senderId, setSenderId] = useState(customers[0]?.id ?? "");
  const [fundingSource, setFundingSource] = useState<HawalaFundingSource>(
    "Sender's Katha pocket",
  );
  const [receivingBranch, setReceivingBranch] = useState<BranchId>(
    BRANCH_IDS.find((b) => b !== effectiveOrigin) ?? "Pakistan",
  );
  const [sourceCurrency, setSourceCurrency] = useState<CurrencyCode>(
    branch.primaryCurrency,
  );
  const [payoutCurrency, setPayoutCurrency] = useState<CurrencyCode>(
    branch.primaryCurrency === "PKR" ? "AED" : "PKR",
  );
  const [sourceAmount, setSourceAmount] = useState("");
  const [enteredRate, setEnteredRate] = useState(() => {
    const p = getDirectedPair(
      branch.primaryCurrency,
      branch.primaryCurrency === "PKR" ? "AED" : "PKR",
    );
    return p ? getReferenceRate(p) : "1.00";
  });
  const [overrideReason, setOverrideReason] = useState("");

  // Step 2 — Beneficiary
  const [selectedSavedBenId, setSelectedSavedBenId] = useState<string>("new");
  const [benName, setBenName] = useState("");
  const [benPhone, setBenPhone] = useState("");
  const [benMethod, setBenMethod] = useState<"Cash Pickup" | "Bank IBAN">(
    "Cash Pickup",
  );
  const [benCityOrIban, setBenCityOrIban] = useState("");

  // Step 3 — Mode
  const [mode, setMode] = useState<"Immediate" | "Scheduled">("Immediate");
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledFxMode, setScheduledFxMode] = useState<ScheduledFxMode>(
    "Immediate Conversion",
  );

  const [stepError, setStepError] = useState<string | null>(null);
  const [managerPinOpen, setManagerPinOpen] = useState(false);
  const [staffPinOpen, setStaffPinOpen] = useState(false);

  const filteredSenders = useMemo(() => {
    const q = senderFilter.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) || c.id.toLowerCase().includes(q),
    );
  }, [customers, senderFilter]);

  const sender = customers.find((c) => c.id === senderId) ?? customers[0];
  const senderAvail = sender
    ? sender.pockets[sourceCurrency].available
    : createMoney("0.00", sourceCurrency);

  const isCrossCurrency = sourceCurrency !== payoutCurrency;
  const pair = isCrossCurrency
    ? getDirectedPair(sourceCurrency, payoutCurrency)
    : null;
  const refRate = pair ? getReferenceRate(pair) : null;
  const guardrail = pair ? isRateWithinGuardrail(pair, enteredRate) : null;
  const needsOverride = Boolean(
    pair && guardrail?.valid && !guardrail.withinGuardrail,
  );

  const payoutAmountStr = useMemo(() => {
    if (!isPositiveAmount(sourceAmount)) return "0.00";
    if (!isCrossCurrency) return new Decimal(sourceAmount).toFixed(2);
    return convertCurrencyAmount(sourceAmount, enteredRate);
  }, [sourceAmount, isCrossCurrency, enteredRate]);

  const handleSourceCcyChange = (next: CurrencyCode) => {
    setSourceCurrency(next);
    if (next !== payoutCurrency) {
      const p = getDirectedPair(next, payoutCurrency);
      if (p) setEnteredRate(getReferenceRate(p));
    }
  };

  const handlePayoutCcyChange = (next: CurrencyCode) => {
    setPayoutCurrency(next);
    if (sourceCurrency !== next) {
      const p = getDirectedPair(sourceCurrency, next);
      if (p) setEnteredRate(getReferenceRate(p));
    }
  };

  const handleSavedBenChange = (val: string) => {
    setSelectedSavedBenId(val);
    if (val === "new") {
      setBenName("");
      setBenCityOrIban("");
      return;
    }
    const found = sender?.beneficiaries.find((b) => b.id === val);
    if (found) {
      setBenName(found.name);
      setBenMethod(found.type);
      setBenCityOrIban(found.cityOrMaskedIban);
    }
  };

  const validateStep1 = (): boolean => {
    setStepError(null);
    if (!sender) {
      setStepError("Select a sender.");
      return false;
    }
    if (receivingBranch === effectiveOrigin) {
      setStepError("Receiving branch must differ from originating branch.");
      return false;
    }
    if (!isPositiveAmount(sourceAmount)) {
      setStepError("Enter a source amount greater than 0.");
      return false;
    }
    if (
      fundingSource === "Sender's Katha pocket" &&
      new Decimal(sourceAmount).gt(new Decimal(senderAvail.amount))
    ) {
      setStepError(
        `Exceeds sender's Available ${sourceCurrency} balance (${formatMoney(
          senderAvail,
        )}). To deposit cash first, use Cash Deposit or select Cash at Counter.`,
      );
      return false;
    }
    if (isCrossCurrency) {
      if (!pair || !guardrail?.valid) {
        setStepError("Enter a valid positive exchange rate.");
        return false;
      }
      if (needsOverride && !overrideReason.trim()) {
        setStepError("Rate is outside guardrail; enter an override reason.");
        return false;
      }
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    setStepError(null);
    if (!benName.trim()) {
      setStepError("Beneficiary name is required.");
      return false;
    }
    if (!benCityOrIban.trim()) {
      setStepError(
        benMethod === "Cash Pickup"
          ? "Pickup city is required."
          : "Bank IBAN is required.",
      );
      return false;
    }
    if (
      benMethod === "Bank IBAN" &&
      benCityOrIban.replace(/\s+/g, "").length < 10
    ) {
      setStepError("IBAN must be at least 10 characters.");
      return false;
    }
    return true;
  };

  const validateStep3 = (): boolean => {
    setStepError(null);
    if (mode === "Scheduled") {
      const todayReceiving = getBranchTodayIso(receivingBranch);
      if (!scheduledDate || scheduledDate <= todayReceiving) {
        setStepError(
          `Scheduled payout date must be after ${todayReceiving} (${receivingBranch} date).`,
        );
        return false;
      }
    }
    return true;
  };

  const handleConfirmClick = () => {
    if (!validateStep3()) return;
    if (needsOverride) {
      setManagerPinOpen(true);
    } else {
      setStaffPinOpen(true);
    }
  };

  const finalizeHawala = () => {
    if (!sender) return;
    const srcAmt = new Decimal(sourceAmount).toFixed(2);
    const actorLabel = actorTag ?? `${role} (${effectiveOrigin})`;
    if (fundingSource === "Sender's Katha pocket") {
      reservePocket(effectiveOrigin, sender.id, sourceCurrency, srcAmt);
    }

    const created = createHawala({
      originBranch: effectiveOrigin,
      receivingBranch,
      senderCustomerId: sender.id,
      senderName: sender.fullName,
      beneficiary: {
        name: benName.trim(),
        phone: benPhone.trim() || "—",
        payoutMethod: benMethod,
        cityOrIban: benCityOrIban.trim(),
        savedBeneficiaryId:
          selectedSavedBenId !== "new" ? selectedSavedBenId : undefined,
      },
      sourceCurrency,
      sourceAmountStr: srcAmt,
      payoutCurrency,
      payoutAmountStr,
      pair: pair ?? undefined,
      rateUsed: isCrossCurrency ? enteredRate : undefined,
      guardrailOverride: needsOverride,
      overrideReason: needsOverride ? overrideReason.trim() : undefined,
      mode,
      fundingSource,
      scheduledFxMode:
        mode === "Scheduled" && isCrossCurrency ? scheduledFxMode : undefined,
      scheduledPayoutDate: mode === "Scheduled" ? scheduledDate : undefined,
      createdBy: actorLabel,
    });

    if (fundingSource === "Cash at Counter") {
      const cashRes = useCashStore.getState().applyPostings(effectiveOrigin, [
        {
          location: { kind: "acting_drawer" },
          currency: sourceCurrency,
          delta: srcAmt,
          source: 2,
        },
      ]);
      addTransaction(effectiveOrigin, {
        type: "Hawala Cash Funding",
        branch: effectiveOrigin,
        createdBy: actorLabel,
        customerId: sender.id,
        customerName: sender.fullName,
        primaryAmount: createMoney(srcAmt, sourceCurrency),
        pair: pair ?? undefined,
        rateUsed: isCrossCurrency ? enteredRate : undefined,
        noteCondition: "Normal",
        holdingMode:
          mode === "Scheduled" && isCrossCurrency
            ? scheduledFxMode === "Unconverted Native Holding"
              ? "Native Holding"
              : "Immediate Conversion"
            : undefined,
        narration: `Hawala Cash Funding (${created.ref}) — Normal notes`,
        linkRef: created.ref,
        postings: cashRes.ok ? cashRes.concretePostings : undefined,
      });
    }

    toast.success(`Hawala created (${created.ref})`, {
      description:
        fundingSource === "Cash at Counter"
          ? `Cash at Counter ${sourceCurrency} ${srcAmt} · Pickup Code: ${created.pickupCode}`
          : `Reserved ${sourceCurrency} ${srcAmt} · Pickup Code: ${created.pickupCode}`,
    });
    onCompleted(created);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Hawala Transfer (3-Step Wizard)</DialogTitle>
            <DialogDescription>
              Originating at {branch.label}. Funds reserve from sender&apos;s Katha pocket.
            </DialogDescription>
          </DialogHeader>

          <Stepper
            currentStep={step}
            steps={[
              { id: "1", title: "Sender & Amount" },
              { id: "2", title: "Beneficiary" },
              { id: "3", title: "Mode & Confirm" },
            ]}
          />

          {step === 0 ? (
            <div className="space-y-4 pt-2">
              {allowOriginSelection ? (
                <FormField label="Originating Branch" htmlFor="hw-origin-branch" required>
                  <Select
                    value={originBranch}
                    onValueChange={(v) => {
                      const nextOrigin = v as BranchId;
                      setOriginBranch(nextOrigin);
                      const nextCusts =
                        useCustomersStore.getState().customersByBranch[nextOrigin];
                      setSenderId(nextCusts[0]?.id ?? "");
                      if (receivingBranch === nextOrigin) {
                        setReceivingBranch(
                          BRANCH_IDS.find((b) => b !== nextOrigin) ?? "Pakistan",
                        );
                      }
                    }}
                  >
                    <SelectTrigger id="hw-origin-branch">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BRANCH_IDS.map((b) => (
                        <SelectItem key={b} value={b}>
                          {BRANCH_REGISTRY[b].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              ) : null}
              <FormField label="Sender (Katha Account)" htmlFor="hw-sender" required>
                <div className="space-y-1.5">
                  <Input
                    placeholder="Filter sender by name or ID..."
                    value={senderFilter}
                    onChange={(e) => setSenderFilter(e.target.value)}
                    className="h-8 text-xs"
                  />
                  <Select value={sender?.id ?? ""} onValueChange={setSenderId}>
                    <SelectTrigger id="hw-sender">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {filteredSenders.map((c) => (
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

              <FormField label="Funding" htmlFor="hw-funding" required>
                <Select
                  value={fundingSource}
                  onValueChange={(v) => setFundingSource(v as HawalaFundingSource)}
                >
                  <SelectTrigger id="hw-funding">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Sender's Katha pocket">
                      Sender&apos;s Katha pocket
                    </SelectItem>
                    <SelectItem value="Cash at Counter">
                      Cash at Counter
                    </SelectItem>
                  </SelectContent>
                </Select>
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Receiving Branch" htmlFor="hw-recv-branch" required>
                  <Select
                    value={receivingBranch}
                    onValueChange={(v) => setReceivingBranch(v as BranchId)}
                  >
                    <SelectTrigger id="hw-recv-branch">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BRANCH_IDS.map((b) => (
                        <SelectItem key={b} value={b}>
                          {b}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField label="Source Currency" htmlFor="hw-src-ccy" required>
                  <Select
                    value={sourceCurrency}
                    onValueChange={(v) => handleSourceCcyChange(v as CurrencyCode)}
                  >
                    <SelectTrigger id="hw-src-ccy">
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label={`Source Amount (${sourceCurrency})`}
                  htmlFor="hw-src-amt"
                  hint={
                    fundingSource === "Cash at Counter"
                      ? "Cash at Counter (Normal condition) — Katha pocket unchanged"
                      : `Sender Available: ${formatMoney(senderAvail)}`
                  }
                  required
                >
                  <Input
                    id="hw-src-amt"
                    type="number"
                    step="0.01"
                    value={sourceAmount}
                    onChange={(e) => setSourceAmount(e.target.value)}
                    placeholder="0.00"
                    className="font-mono"
                  />
                </FormField>

                <FormField label="Payout Currency" htmlFor="hw-pay-ccy" required>
                  <Select
                    value={payoutCurrency}
                    onValueChange={(v) => handlePayoutCcyChange(v as CurrencyCode)}
                  >
                    <SelectTrigger id="hw-pay-ccy">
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
              </div>

              {isCrossCurrency && pair ? (
                <div className="rounded-md border border-border bg-muted/20 p-3.5 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FormField
                      label={`Spot Rate (${pair})`}
                      htmlFor="hw-rate"
                      hint={refRate ? `Ref: ${refRate} (±${SPOT_GUARDRAIL_PCT}%)` : undefined}
                      required
                    >
                      <Input
                        id="hw-rate"
                        type="number"
                        step="0.0001"
                        value={enteredRate}
                        onChange={(e) => setEnteredRate(e.target.value)}
                        className="font-mono"
                      />
                    </FormField>
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground">
                        Converted Payout ({payoutCurrency})
                      </p>
                      <p className="text-sm font-mono font-semibold pt-1.5">
                        {payoutCurrency} {payoutAmountStr}
                      </p>
                    </div>
                  </div>
                  {guardrail?.valid ? (
                    <p
                      className={
                        guardrail.withinGuardrail
                          ? "text-xs text-emerald-700"
                          : "text-xs font-medium text-amber-800"
                      }
                    >
                      {guardrail.withinGuardrail
                        ? `Within ±${SPOT_GUARDRAIL_PCT}% guardrail — Staff PIN only`
                        : `Outside ±${SPOT_GUARDRAIL_PCT}% guardrail — Manager PIN override required`}
                    </p>
                  ) : null}
                  {needsOverride ? (
                    <FormField label="Override Reason" htmlFor="hw-override-reason" required>
                      <Input
                        id="hw-override-reason"
                        value={overrideReason}
                        onChange={(e) => setOverrideReason(e.target.value)}
                        placeholder="Reason for rate guardrail override"
                      />
                    </FormField>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {step === 1 ? (
            <div className="space-y-4 pt-2">
              {sender && sender.beneficiaries.length > 0 ? (
                <FormField label="Saved Beneficiary (Optional)" htmlFor="hw-saved-ben">
                  <Select
                    value={selectedSavedBenId}
                    onValueChange={handleSavedBenChange}
                  >
                    <SelectTrigger id="hw-saved-ben">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="new">Enter new beneficiary</SelectItem>
                      {sender.beneficiaries.map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.name} ({b.type}: {b.cityOrMaskedIban})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Beneficiary Name" htmlFor="hw-ben-name" required>
                  <Input
                    id="hw-ben-name"
                    value={benName}
                    onChange={(e) => setBenName(e.target.value)}
                    placeholder="Full name"
                  />
                </FormField>
                <FormField label="Beneficiary Phone" htmlFor="hw-ben-phone">
                  <Input
                    id="hw-ben-phone"
                    value={benPhone}
                    onChange={(e) => setBenPhone(e.target.value)}
                    placeholder="+92300..."
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Payout Method" htmlFor="hw-ben-method" required>
                  <Select
                    value={benMethod}
                    onValueChange={(v) =>
                      setBenMethod(v as "Cash Pickup" | "Bank IBAN")
                    }
                  >
                    <SelectTrigger id="hw-ben-method">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Cash Pickup">Cash Pickup</SelectItem>
                      <SelectItem value="Bank IBAN">Bank IBAN</SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField
                  label={benMethod === "Cash Pickup" ? "Pickup City" : "Bank IBAN"}
                  htmlFor="hw-ben-dest"
                  required
                >
                  <Input
                    id="hw-ben-dest"
                    value={benCityOrIban}
                    onChange={(e) => setBenCityOrIban(e.target.value)}
                    placeholder={
                      benMethod === "Cash Pickup" ? "e.g. Lahore" : "e.g. PK36MEZN..."
                    }
                  />
                </FormField>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Payout Mode" htmlFor="hw-mode" required>
                  <Select
                    value={mode}
                    onValueChange={(v) => setMode(v as "Immediate" | "Scheduled")}
                  >
                    <SelectTrigger id="hw-mode">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Immediate">Immediate</SelectItem>
                      <SelectItem value="Scheduled">Scheduled</SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>

                {mode === "Scheduled" ? (
                  <FormField
                    label={`Scheduled Payout Date (${receivingBranch})`}
                    htmlFor="hw-sched-date"
                    required
                  >
                    <Input
                      id="hw-sched-date"
                      type="date"
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="font-mono"
                    />
                  </FormField>
                ) : null}
              </div>

              {mode === "Scheduled" && isCrossCurrency ? (
                <FormField
                  label="Scheduled FX Mode (Case 20)"
                  htmlFor="hw-sched-fx"
                  hint="Unconverted Native Holding is priced at payout time; Immediate Conversion uses the rate agreed above."
                  required
                >
                  <Select
                    value={scheduledFxMode}
                    onValueChange={(v) => setScheduledFxMode(v as ScheduledFxMode)}
                  >
                    <SelectTrigger id="hw-sched-fx">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Immediate Conversion">
                        Immediate Conversion
                      </SelectItem>
                      <SelectItem value="Unconverted Native Holding">
                        Unconverted Native Holding
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>
              ) : null}

              <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-2 text-xs">
                <p className="font-semibold text-foreground">Transfer Review</p>
                <div className="grid grid-cols-2 gap-y-1.5">
                  <span className="text-muted-foreground">Sender:</span>
                  <span className="font-medium">{sender?.fullName}</span>
                  <span className="text-muted-foreground">Funding:</span>
                  <span className="font-medium">{fundingSource}</span>
                  <span className="text-muted-foreground">Corridor:</span>
                  <span className="font-medium">
                    {effectiveOrigin} → {receivingBranch}
                  </span>
                  <span className="text-muted-foreground">
                    {fundingSource === "Cash at Counter"
                      ? "Cash Received:"
                      : "Source Reserved:"}
                  </span>
                  <MoneyDisplay
                    value={createMoney(
                      new Decimal(sourceAmount || "0").toFixed(2),
                      sourceCurrency,
                    )}
                    className="font-semibold"
                  />
                  <span className="text-muted-foreground">Beneficiary Payout:</span>
                  {mode === "Scheduled" &&
                  isCrossCurrency &&
                  scheduledFxMode === "Unconverted Native Holding" ? (
                    <span className="font-medium">
                      Priced at payout time (Unconverted)
                    </span>
                  ) : (
                    <MoneyDisplay
                      value={createMoney(payoutAmountStr, payoutCurrency)}
                      className="font-semibold"
                    />
                  )}
                  {isCrossCurrency && pair ? (
                    <>
                      <span className="text-muted-foreground">Agreed Rate ({pair}):</span>
                      <span className="font-mono">{enteredRate}</span>
                    </>
                  ) : null}
                  <span className="text-muted-foreground">Beneficiary:</span>
                  <span>
                    {benName} ({benMethod}: {benCityOrIban})
                  </span>
                </div>
              </div>
            </div>
          ) : null}

          {stepError ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {stepError}
            </p>
          ) : null}

          <DialogFooter className="gap-2">
            {step > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setStepError(null);
                  setStep((s) => s - 1);
                }}
              >
                Back
              </Button>
            ) : (
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
            )}

            {step < 2 ? (
              <Button
                type="button"
                onClick={() => {
                  if (step === 0 && validateStep1()) setStep(1);
                  else if (step === 1 && validateStep2()) setStep(2);
                }}
              >
                Next
              </Button>
            ) : (
              <Button type="button" onClick={handleConfirmClick}>
                Confirm Transfer
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={managerPinOpen}
        onOpenChange={setManagerPinOpen}
        variant="Manager PIN"
        title="Manager Rate Override Required"
        reason="Entered spot rate is outside the branch guardrail."
        onVerified={() => setStaffPinOpen(true)}
      />

      <PinPrompt
        open={staffPinOpen}
        onOpenChange={setStaffPinOpen}
        variant="Staff PIN"
        title="Authorize Hawala Transfer"
        reason="Enter Staff PIN to reserve sender pocket and create Hawala."
        onVerified={finalizeHawala}
      />
    </>
  );
}

export function HawalaCreatedDialog({
  hawala,
  onClose,
}: {
  hawala: HawalaRecord | null;
  onClose: () => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const branch = BRANCH_REGISTRY[activeBranchId];
  const hasOriginalPrinted = useLedgerStore((s) => s.hasOriginalPrinted);
  const recordPrintAttempt = useLedgerStore((s) => s.recordPrintAttempt);
  const [printOpen, setPrintOpen] = useState(false);

  if (!hawala) return null;
  const isReprint = hasOriginalPrinted(hawala.ref);

  return (
    <>
      <Dialog
        open={Boolean(hawala) && !printOpen}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-700" />
              Hawala Created — {hawala.ref}
            </DialogTitle>
            <DialogDescription>
              Share the 6-digit pickup code with the beneficiary. Printing is optional.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-4 text-center space-y-1">
            <p className="text-xs font-medium text-teal-900 uppercase tracking-wider">
              6-Digit Pickup Code
            </p>
            <p
              data-testid="hawala-pickup-code"
              className="text-2xl font-mono font-bold tracking-[0.25em] text-teal-950"
            >
              {hawala.pickupCode}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs gap-1"
              onClick={() => toast.info(`Pickup code: ${hawala.pickupCode}`)}
            >
              <Copy className="h-3 w-3" />
              {hawala.originBranch} → {hawala.receivingBranch}
            </Button>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Done (Skip Receipt)
            </Button>
            <Button type="button" onClick={() => setPrintOpen(true)}>
              Optional Receipt
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PrintDialog
        open={printOpen}
        onOpenChange={(open) => {
          setPrintOpen(open);
          if (!open) onClose();
        }}
        title="Hawala Transfer Receipt"
        referenceCode={hawala.ref}
        branchLabel={branch.label}
        timestamp={hawala.createdAt}
        watermark={isReprint ? "COPY / REPRINT" : "ORIGINAL"}
        defaultCustomerCopy={false}
        defaultOfficeCopy={false}
        skipLabel="Skip (no print)"
        onPrintConfirm={() => {
          const res = recordPrintAttempt(
            activeBranchId,
            hawala.ref,
            "Hawala Transfer Receipt",
            hawala.createdBy,
          );
          toast.success(
            res.queued
              ? "Printer jam simulated — added to Print Retry Queue"
              : `Receipt printed (${res.mode})`,
          );
        }}
      >
        <div className="grid grid-cols-2 gap-y-1.5 gap-x-4">
          <span className="text-slate-500">Business:</span>
          <span className="font-medium">{BRAND_CONFIG.businessName}</span>
          <span className="text-slate-500">Sender:</span>
          <span className="font-medium">{hawala.senderName}</span>
          <span className="text-slate-500">Beneficiary:</span>
          <span className="font-medium">{hawala.beneficiary.name}</span>
          <span className="text-slate-500">Pickup Code:</span>
          <span className="font-mono font-bold">{hawala.pickupCode}</span>
          <span className="text-slate-500">Source Reserved:</span>
          <MoneyDisplay value={hawala.sourceAmount} className="font-semibold" />
          <span className="text-slate-500">Beneficiary Payout:</span>
          <MoneyDisplay value={hawala.payoutAmount} className="font-semibold" />
        </div>
      </PrintDialog>
    </>
  );
}

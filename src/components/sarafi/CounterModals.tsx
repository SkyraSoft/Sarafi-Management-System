import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Decimal from "decimal.js";
import { AlertCircle, CheckCircle2, Printer } from "lucide-react";
import { toast } from "sonner";
import { BRAND_CONFIG } from "@/config/brand";
import { BRANCH_REGISTRY } from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { formatBranchClock } from "@/lib/format";
import { createMoney, formatMoney } from "@/lib/money";
import { maskIdNumber, type IdentityDocType, type MockCustomer } from "@/mock/customers";
import type {
  LedgerTransaction,
  LogicalFundingSource,
  NoteCondition,
} from "@/mock/ledgers";
import {
  convertCurrencyAmount,
  getDirectedPair,
  SPOT_GUARDRAIL_PCT,
} from "@/mock/rates";
import {
  getLiveReferenceRate as getReferenceRate,
  isLiveRateWithinGuardrail as isRateWithinGuardrail,
  useRatesStore,
} from "@/stores/ratesStore";
import {
  computeUsablePhysicalCash,
  useCashStore,
  type CashPostingInput,
} from "@/stores/cashStore";
import { useCustomersStore } from "@/stores/customersStore";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useLoansStore } from "@/stores/loansStore";
import { useModalStore } from "@/stores/modalStore";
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
import { HawalaCreatedDialog, HawalaWizardModal } from "./HawalaWizardModal";
import { RecordExpenseModal } from "./RecordExpenseModal";
import { DocumentCapturePlaceholder } from "./DocumentCapturePlaceholder";
import { FormField } from "./FormField";
import { MoneyDisplay } from "./MoneyDisplay";
import { PinPrompt } from "./PinPrompt";
import { PrintDialog, PrintSheet } from "./PrintSheet";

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

function isNonNegativeAmount(val: string): boolean {
  try {
    const d = new Decimal(val);
    return d.isFinite() && d.gte(0);
  } catch {
    return false;
  }
}

interface CustomerSelectProps {
  id: string;
  label: string;
  customers: MockCustomer[];
  value: string;
  onChange: (id: string) => void;
  error?: string;
}

function SearchableCustomerSelect({
  id,
  label,
  customers,
  value,
  onChange,
  error,
}: CustomerSelectProps) {
  const [filter, setFilter] = useState("");
  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q),
    );
  }, [customers, filter]);

  return (
    <FormField label={label} htmlFor={id} required error={error}>
      <div className="space-y-1.5">
        <Input
          placeholder="Filter customer by name or ID..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="h-8 text-xs"
        />
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger id={id}>
            <SelectValue placeholder="Select customer..." />
          </SelectTrigger>
          <SelectContent>
            {filtered.map((c) => (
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
  );
}

/* -------------------------------------------------------------------------- */
/* Receipt & Digital Voucher Dialogs                                          */
/* -------------------------------------------------------------------------- */

function CounterReceiptDialog({
  txn,
  onClose,
}: {
  txn: LedgerTransaction | null;
  onClose: () => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const branch = BRANCH_REGISTRY[activeBranchId];
  const hasOriginalPrinted = useLedgerStore((s) => s.hasOriginalPrinted);
  const recordPrintAttempt = useLedgerStore((s) => s.recordPrintAttempt);

  if (!txn) return null;
  const isReprint = hasOriginalPrinted(txn.ref);

  return (
    <PrintDialog
      open={Boolean(txn)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={`${txn.type} Receipt`}
      referenceCode={txn.ref}
      branchLabel={branch.label}
      timestamp={`${txn.createdAtLabel} (${branch.utcOffsetLabel})`}
      watermark={isReprint ? "COPY / REPRINT" : "ORIGINAL"}
      defaultCustomerCopy={false}
      defaultOfficeCopy={false}
      skipLabel="Skip (no print)"
      onPrintConfirm={() => {
        const res = recordPrintAttempt(
          activeBranchId,
          txn.ref,
          `${txn.type} Receipt`,
          txn.createdBy,
        );
        if (res.queued) {
          toast.warning("Printer jam simulated — job added to Print Retry Queue");
        } else {
          toast.success(`Receipt printed (${res.mode})`);
        }
      }}
    >
      <div className="grid grid-cols-2 gap-y-1.5 gap-x-4">
        <span className="text-slate-500">Business:</span>
        <span className="font-medium">{BRAND_CONFIG.businessName}</span>
        <span className="text-slate-500">Reference:</span>
        <span className="font-mono font-semibold">{txn.ref}</span>
        <span className="text-slate-500">Customer / Party:</span>
        <span className="font-medium">
          {txn.customerName ?? txn.walkInParty?.fullName ?? "Walk-In Guest"}
        </span>
        <span className="text-slate-500">Primary Amount:</span>
        <MoneyDisplay value={txn.primaryAmount} className="font-semibold" />
        {txn.secondaryAmount ? (
          <>
            <span className="text-slate-500">Converted / Payout Amount:</span>
            <MoneyDisplay value={txn.secondaryAmount} className="font-semibold" />
          </>
        ) : null}
        {txn.creditedAmount && txn.noteCondition !== "Normal" ? (
          <>
            <span className="text-slate-500">Net Credited ({txn.noteCondition}):</span>
            <MoneyDisplay value={txn.creditedAmount} className="font-semibold" />
          </>
        ) : null}
        {txn.pair && txn.rateUsed ? (
          <>
            <span className="text-slate-500">Spot Rate ({txn.pair}):</span>
            <span className="font-mono">{txn.rateUsed}</span>
          </>
        ) : null}
        <span className="text-slate-500">Staff:</span>
        <span>{txn.createdBy}</span>
        <span className="text-slate-500">Authorization:</span>
        <span className="font-medium">Authorised by Staff PIN</span>
      </div>
    </PrintDialog>
  );
}

function DigitalVoucherDialog({
  txn,
  onClose,
}: {
  txn: LedgerTransaction | null;
  onClose: () => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const branch = BRANCH_REGISTRY[activeBranchId];
  const recordPrintAttempt = useLedgerStore((s) => s.recordPrintAttempt);
  const [printedNow] = useState(() => new Date());

  if (!txn) return null;

  return (
    <Dialog
      open={Boolean(txn)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
        <DialogHeader className="no-print">
          <DialogTitle>Digital Voucher — {txn.ref}</DialogTitle>
          <DialogDescription>
            Katha-to-Katha Peer Transfer completed. Print or save as PDF if needed.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto rounded-md border border-border bg-slate-100 p-4">
          <PrintSheet
            title="Digital Voucher"
            referenceCode={txn.ref}
            branchLabel={branch.label}
            timestamp={formatBranchClock(printedNow, branch.ianaTimezone)}
            watermark="ORIGINAL"
            printCustomerCopy
            printOfficeCopy={false}
          >
            <div className="grid grid-cols-2 gap-y-1.5 gap-x-4">
              <span className="text-slate-500">Sender:</span>
              <span className="font-medium">{txn.customerName}</span>
              <span className="text-slate-500">Receiver:</span>
              <span className="font-medium">{txn.receiverCustomerName}</span>
              <span className="text-slate-500">Amount (1:1 Same Currency):</span>
              <MoneyDisplay value={txn.primaryAmount} className="font-semibold" />
              <span className="text-slate-500">Narration:</span>
              <span>{txn.narration}</span>
              <span className="text-slate-500">Staff:</span>
              <span>{txn.createdBy}</span>
              <span className="text-slate-500">Authorization:</span>
              <span className="font-medium">Authorised by Staff PIN</span>
            </div>
          </PrintSheet>
        </div>

        <DialogFooter className="no-print">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            type="button"
            className="gap-1.5"
            onClick={() => {
              const res = recordPrintAttempt(
                activeBranchId,
                txn.ref,
                "Digital Voucher",
                txn.createdBy,
              );
              if (res.queued) {
                toast.warning("Printer jam simulated — job added to Print Retry Queue");
              } else {
                window.print();
              }
            }}
          >
            <Printer className="h-4 w-4" />
            Print / Save as PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* CounterModalsHost — Mounted once in BranchLayout                           */
/* -------------------------------------------------------------------------- */

export function CounterModalsHost() {
  const activeCounterModal = useModalStore((s) => s.activeCounterModal);
  const closeCounterModal = useModalStore((s) => s.closeCounterModal);

  const [receiptTxn, setReceiptTxn] = useState<LedgerTransaction | null>(null);
  const [voucherTxn, setVoucherTxn] = useState<LedgerTransaction | null>(null);
  const [createdHawala, setCreatedHawala] = useState<
    import("@/mock/hawalas").HawalaRecord | null
  >(null);

  const prevModalRef = useRef<typeof activeCounterModal>(null);
  const triggerElRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const prev = prevModalRef.current;
    if (!prev && activeCounterModal) {
      triggerElRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    } else if (
      prev &&
      !activeCounterModal &&
      !receiptTxn &&
      !voucherTxn &&
      !createdHawala
    ) {
      const target = triggerElRef.current;
      triggerElRef.current = null;
      if (target && target.isConnected) {
        requestAnimationFrame(() => target.focus());
      }
    }
    prevModalRef.current = activeCounterModal;
  }, [activeCounterModal, receiptTxn, voucherTxn, createdHawala]);

  return (
    <>
      {activeCounterModal === "deposit" ? (
        <CashDepositModal
          open
          onOpenChange={(open) => {
            if (!open) closeCounterModal();
          }}
          onCompleted={(txn) => {
            closeCounterModal();
            setReceiptTxn(txn);
          }}
        />
      ) : null}

      {activeCounterModal === "withdrawal" ? (
        <CashWithdrawalModal
          open
          onOpenChange={(open) => {
            if (!open) closeCounterModal();
          }}
          onCompleted={(txn) => {
            closeCounterModal();
            setReceiptTxn(txn);
          }}
        />
      ) : null}

      {activeCounterModal === "swap" ? (
        <WalkInSwapModal
          open
          onOpenChange={(open) => {
            if (!open) closeCounterModal();
          }}
          onCompleted={(txn) => {
            closeCounterModal();
            setReceiptTxn(txn);
          }}
        />
      ) : null}

      {activeCounterModal === "k2k" ? (
        <KathaTransferModal
          open
          onOpenChange={(open) => {
            if (!open) closeCounterModal();
          }}
          onCompleted={(txn) => {
            closeCounterModal();
            setVoucherTxn(txn);
          }}
        />
      ) : null}

      {activeCounterModal === "hawala" ? (
        <HawalaWizardModal
          open
          onOpenChange={(open) => {
            if (!open) closeCounterModal();
          }}
          onCompleted={(h) => {
            closeCounterModal();
            setCreatedHawala(h);
          }}
        />
      ) : null}

      {activeCounterModal === "expense" ? (
        <RecordExpenseModal
          open
          onOpenChange={(open) => {
            if (!open) closeCounterModal();
          }}
        />
      ) : null}

      <HawalaCreatedDialog
        hawala={createdHawala}
        onClose={() => setCreatedHawala(null)}
      />

      <CounterReceiptDialog
        txn={receiptTxn}
        onClose={() => setReceiptTxn(null)}
      />

      <DigitalVoucherDialog
        txn={voucherTxn}
        onClose={() => setVoucherTxn(null)}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* M1 — Cash Deposit Modal                                                    */
/* -------------------------------------------------------------------------- */

function CashDepositModal({
  open,
  onOpenChange,
  onCompleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCompleted: (txn: LedgerTransaction) => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const branch = BRANCH_REGISTRY[activeBranchId];
  const role = useRoleStore((s) => s.role);
  const customers = useCustomersStore(
    (s) => s.customersByBranch[activeBranchId],
  );
  const creditPocket = useCustomersStore((s) => s.creditPocket);
  const addTransaction = useLedgerStore((s) => s.addTransaction);
  const branchLoans = useLoansStore((s) => s.loansByBranch[activeBranchId]);

  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [depositorMode, setDepositorMode] = useState<"Own" | "Third-Party">("Own");
  const [tpName, setTpName] = useState("");
  const [tpIdType, setTpIdType] = useState<IdentityDocType>("CNIC");
  const [tpOtherDesc, setTpOtherDesc] = useState("");
  const [tpIdNumber, setTpIdNumber] = useState("");

  const [holdingMode, setHoldingMode] = useState<"Native Holding" | "Immediate Conversion">("Native Holding");
  const [currency, setCurrency] = useState<CurrencyCode>(branch.primaryCurrency);
  const [targetCurrency, setTargetCurrency] = useState<CurrencyCode>(
    branch.primaryCurrency === "AED" ? "PKR" : "AED",
  );
  const [enteredRate, setEnteredRate] = useState("77.00");
  const [overrideReason, setOverrideReason] = useState("");

  const [noteCondition, setNoteCondition] = useState<NoteCondition>("Normal");
  const [amount, setAmount] = useState("");
  const [agreedValue, setAgreedValue] = useState("");
  const [damagedReason, setDamagedReason] = useState("");
  const [mixedNormalAmt, setMixedNormalAmt] = useState("");
  const [mixedDamagedFace, setMixedDamagedFace] = useState("");
  const [mixedDamagedAgreed, setMixedDamagedAgreed] = useState("");
  const [narration, setNarration] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [managerPinOpen, setManagerPinOpen] = useState(false);
  const [staffPinOpen, setStaffPinOpen] = useState(false);

  const liveGuardrailPct = useRatesStore((s) => s.guardrailPct);
  const pair =
    holdingMode === "Immediate Conversion"
      ? getDirectedPair(currency, targetCurrency)
      : null;
  const refRate = pair ? getReferenceRate(pair) : null;
  const guardrail = pair ? isRateWithinGuardrail(pair, enteredRate) : null;
  const needsOverride = Boolean(pair && guardrail?.valid && !guardrail.withinGuardrail);

  const computedFaceAmount = useMemo(() => {
    if (noteCondition === "Mixed Bundle") {
      try {
        return new Decimal(mixedNormalAmt || "0")
          .add(new Decimal(mixedDamagedFace || "0"))
          .toFixed(2);
      } catch {
        return "0.00";
      }
    }
    return isPositiveAmount(amount) ? new Decimal(amount).toFixed(2) : "0.00";
  }, [noteCondition, mixedNormalAmt, mixedDamagedFace, amount]);

  const netAgreedInDepositCurrency = useMemo(() => {
    if (noteCondition === "Normal") {
      return isPositiveAmount(amount) ? new Decimal(amount).toFixed(2) : "0.00";
    }
    if (noteCondition === "Damaged") {
      return isPositiveAmount(agreedValue)
        ? new Decimal(agreedValue).toFixed(2)
        : "0.00";
    }
    try {
      return new Decimal(mixedNormalAmt || "0")
        .add(new Decimal(mixedDamagedAgreed || "0"))
        .toFixed(2);
    } catch {
      return "0.00";
    }
  }, [noteCondition, amount, agreedValue, mixedNormalAmt, mixedDamagedAgreed]);

  const convertedCreditAmount = useMemo(() => {
    if (holdingMode !== "Immediate Conversion" || !pair) return "0.00";
    return convertCurrencyAmount(netAgreedInDepositCurrency, enteredRate);
  }, [holdingMode, pair, netAgreedInDepositCurrency, enteredRate]);

  const handleCurrencyChange = (next: CurrencyCode) => {
    setCurrency(next);
    const nextTarget =
      next === targetCurrency
        ? CURRENCY_CODES.find((c) => c !== next) ?? "PKR"
        : targetCurrency;
    setTargetCurrency(nextTarget);
    const p = getDirectedPair(next, nextTarget);
    if (p) setEnteredRate(getReferenceRate(p));
  };

  const handleTargetCurrencyChange = (nextTarget: CurrencyCode) => {
    setTargetCurrency(nextTarget);
    const p = getDirectedPair(currency, nextTarget);
    if (p) setEnteredRate(getReferenceRate(p));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const customer = customers.find((c) => c.id === customerId);
    if (!customer) {
      setFormError("Select a customer.");
      return;
    }

    if (depositorMode === "Third-Party") {
      if (!tpName.trim() || !tpIdNumber.trim()) {
        setFormError("Third-Party deposit requires depositor Full Name and ID Number.");
        return;
      }
      if (tpIdType === "Other" && !tpOtherDesc.trim()) {
        setFormError("Describe the Third-Party ID document when type is Other.");
        return;
      }
    }

    if (noteCondition === "Normal" && !isPositiveAmount(amount)) {
      setFormError("Enter a valid deposit amount greater than 0.");
      return;
    }
    if (noteCondition === "Damaged") {
      if (!isPositiveAmount(amount) || !isPositiveAmount(agreedValue)) {
        setFormError("Enter valid face value and agreed adjusted value.");
        return;
      }
      if (new Decimal(agreedValue).gt(new Decimal(amount))) {
        setFormError("Agreed adjusted value cannot exceed face value.");
        return;
      }
      if (!damagedReason.trim()) {
        setFormError("Enter a reason for Damaged note adjustment.");
        return;
      }
    }
    if (noteCondition === "Mixed Bundle") {
      if (!isNonNegativeAmount(mixedNormalAmt) || !isPositiveAmount(mixedDamagedFace) || !isPositiveAmount(mixedDamagedAgreed)) {
        setFormError("Enter valid Normal and Damaged bundle amounts.");
        return;
      }
      if (!damagedReason.trim()) {
        setFormError("Enter a reason for Mixed Bundle adjustment.");
        return;
      }
    }

    if (holdingMode === "Immediate Conversion") {
      if (!pair || !guardrail?.valid) {
        setFormError("Enter a valid positive exchange rate.");
        return;
      }
      if (needsOverride && !overrideReason.trim()) {
        setFormError("Rate is outside guardrail; enter an override reason.");
        return;
      }
    }

    const requiresManagerPin = noteCondition !== "Normal" || needsOverride;
    if (requiresManagerPin) {
      setManagerPinOpen(true);
    } else {
      setStaffPinOpen(true);
    }
  };

  const finalizeDeposit = () => {
    const customer = customers.find((c) => c.id === customerId);
    if (!customer) return;

    const creditCurrency =
      holdingMode === "Immediate Conversion" ? targetCurrency : currency;
    const creditAmt =
      holdingMode === "Immediate Conversion"
        ? convertedCreditAmount
        : netAgreedInDepositCurrency;

    creditPocket(activeBranchId, customer.id, creditCurrency, creditAmt);

    const cashPostings: CashPostingInput[] = [];
    if (noteCondition === "Normal") {
      cashPostings.push({
        location: { kind: "acting_drawer" },
        currency,
        delta: computedFaceAmount,
        source: 2,
      });
    } else if (noteCondition === "Damaged") {
      cashPostings.push({
        location: {
          kind: "damaged_bucket",
          noteCondition: "Damaged",
          carryingValue: netAgreedInDepositCurrency,
          notes: damagedReason.trim() || "Damaged note deposit",
        },
        currency,
        delta: computedFaceAmount,
        source: 2,
      });
    } else {
      const normalDec = new Decimal(mixedNormalAmt || "0");
      if (normalDec.gt(0)) {
        cashPostings.push({
          location: { kind: "acting_drawer" },
          currency,
          delta: normalDec.toFixed(2),
          source: 2,
        });
      }
      const dmgFaceDec = new Decimal(mixedDamagedFace || "0");
      if (dmgFaceDec.gt(0)) {
        cashPostings.push({
          location: {
            kind: "damaged_bucket",
            noteCondition: "Damaged",
            carryingValue: new Decimal(mixedDamagedAgreed || "0").toFixed(2),
            notes: damagedReason.trim() || "Mixed bundle damaged portion",
          },
          currency,
          delta: dmgFaceDec.toFixed(2),
          source: 2,
        });
      }
    }
    const cashRes = useCashStore
      .getState()
      .applyPostings(activeBranchId, cashPostings);

    const txn = addTransaction(activeBranchId, {
      postings: cashRes.ok ? cashRes.concretePostings : undefined,
      type: "Cash Deposit",
      branch: activeBranchId,
      createdBy: `${role} (${activeBranchId})`,
      customerId: customer.id,
      customerName: customer.fullName,
      primaryAmount: createMoney(computedFaceAmount, currency),
      secondaryAmount:
        holdingMode === "Immediate Conversion"
          ? createMoney(convertedCreditAmount, targetCurrency)
          : undefined,
      creditedAmount: createMoney(creditAmt, creditCurrency),
      creditedCustomerId: customer.id,
      pair: pair ?? undefined,
      rateUsed: holdingMode === "Immediate Conversion" ? enteredRate : undefined,
      guardrailOverride: needsOverride,
      overrideReason: needsOverride ? overrideReason.trim() : undefined,
      noteCondition,
      depositorMode,
      thirdPartyDepositor:
        depositorMode === "Third-Party"
          ? {
              fullName: tpName.trim(),
              idType: tpIdType,
              idOtherDescription: tpIdType === "Other" ? tpOtherDesc.trim() : undefined,
              maskedIdNumber: maskIdNumber(tpIdNumber),
            }
          : undefined,
      holdingMode,
      narration:
        narration.trim() ||
        (depositorMode === "Third-Party"
          ? `Third-party deposit by ${tpName.trim()}`
          : `${holdingMode} cash deposit`),
    });

    toast.success(`Deposit completed (${txn.ref})`, {
      description: `Credited ${creditCurrency} ${creditAmt} to ${customer.fullName}.`,
    });
    setAmount("");
    setAgreedValue("");
    setDamagedReason("");
    setMixedNormalAmt("");
    setMixedDamagedFace("");
    setMixedDamagedAgreed("");
    setNarration("");
    setOverrideReason("");
    setTpName("");
    setTpIdNumber("");
    onCompleted(txn);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Cash Deposit / 3rd-Party Deposit</DialogTitle>
            <DialogDescription>
              Pending Activation customers are permitted. Printing receipts is optional.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <SearchableCustomerSelect
              id="dep-customer"
              label="Customer"
              customers={customers}
              value={customerId}
              onChange={setCustomerId}
            />

            {branchLoans.some(
              (l) =>
                l.customerId === customerId &&
                Number(l.remainingPrincipal.amount) > 0,
            ) ? (
              <div
                role="note"
                className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900"
              >
                This deposit does not repay the customer's loan. To repay a loan use Record Loan Repayment.
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Depositor" htmlFor="dep-mode" required>
                <Select
                  value={depositorMode}
                  onValueChange={(v) => setDepositorMode(v as "Own" | "Third-Party")}
                >
                  <SelectTrigger id="dep-mode">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Own">Own</SelectItem>
                    <SelectItem value="Third-Party">Third-Party</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Holding Mode" htmlFor="dep-holding" required>
                <Select
                  value={holdingMode}
                  onValueChange={(v) => {
                    const next = v as "Native Holding" | "Immediate Conversion";
                    setHoldingMode(next);
                    if (next === "Immediate Conversion") {
                      const p = getDirectedPair(currency, targetCurrency);
                      if (p) setEnteredRate(getReferenceRate(p));
                    }
                  }}
                >
                  <SelectTrigger id="dep-holding">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Native Holding">Native Holding</SelectItem>
                    <SelectItem value="Immediate Conversion">
                      Immediate Conversion
                    </SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            {depositorMode === "Third-Party" ? (
              <div className="rounded-md border border-border bg-muted/20 p-3.5 space-y-3">
                <p className="text-xs font-semibold text-foreground">
                  Third-Party Depositor Identity (Mandatory)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormField label="Depositor Full Name" htmlFor="tp-name" required>
                    <Input
                      id="tp-name"
                      value={tpName}
                      onChange={(e) => setTpName(e.target.value)}
                      placeholder="Full name"
                    />
                  </FormField>
                  <FormField label="ID Type" htmlFor="tp-id-type" required>
                    <Select
                      value={tpIdType}
                      onValueChange={(v) => setTpIdType(v as IdentityDocType)}
                    >
                      <SelectTrigger id="tp-id-type">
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
                  <FormField label="ID Number" htmlFor="tp-id-num" required>
                    <Input
                      id="tp-id-num"
                      value={tpIdNumber}
                      onChange={(e) => setTpIdNumber(e.target.value)}
                      placeholder="ID number"
                    />
                  </FormField>
                </div>
                {tpIdType === "Other" ? (
                  <FormField label="Other ID Description" htmlFor="tp-other" required>
                    <Input
                      id="tp-other"
                      value={tpOtherDesc}
                      onChange={(e) => setTpOtherDesc(e.target.value)}
                      placeholder="Describe ID document"
                    />
                  </FormField>
                ) : null}
                <DocumentCapturePlaceholder label="Third-Party ID Photo" />
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Deposit Currency" htmlFor="dep-currency" required>
                <Select
                  value={currency}
                  onValueChange={(v) => handleCurrencyChange(v as CurrencyCode)}
                >
                  <SelectTrigger id="dep-currency">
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

              <FormField label="Note Condition" htmlFor="dep-note-cond" required>
                <Select
                  value={noteCondition}
                  onValueChange={(v) => setNoteCondition(v as NoteCondition)}
                >
                  <SelectTrigger id="dep-note-cond">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Normal">Normal</SelectItem>
                    <SelectItem value="Damaged">Damaged (Manager PIN)</SelectItem>
                    <SelectItem value="Mixed Bundle">
                      Mixed Bundle (Manager PIN)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            {noteCondition === "Normal" ? (
              <FormField label={`Amount (${currency})`} htmlFor="dep-amount" required>
                <Input
                  id="dep-amount"
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="font-mono"
                />
              </FormField>
            ) : null}

            {noteCondition === "Damaged" ? (
              <div className="rounded-md border border-amber-200 bg-amber-50/40 p-3.5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField label={`Face Value (${currency})`} htmlFor="dep-face" required>
                    <Input
                      id="dep-face"
                      type="number"
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      className="font-mono"
                    />
                  </FormField>
                  <FormField
                    label={`Agreed Adjusted Value (${currency})`}
                    htmlFor="dep-agreed"
                    required
                  >
                    <Input
                      id="dep-agreed"
                      type="number"
                      step="0.01"
                      value={agreedValue}
                      onChange={(e) => setAgreedValue(e.target.value)}
                      placeholder="0.00"
                      className="font-mono"
                    />
                  </FormField>
                </div>
                <FormField label="Damaged Note Reason" htmlFor="dep-dmg-reason" required>
                  <Input
                    id="dep-dmg-reason"
                    value={damagedReason}
                    onChange={(e) => setDamagedReason(e.target.value)}
                    placeholder="e.g. Torn / soiled notes agreed discount"
                  />
                </FormField>
              </div>
            ) : null}

            {noteCondition === "Mixed Bundle" ? (
              <div className="rounded-md border border-amber-200 bg-amber-50/40 p-3.5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormField label={`Normal Amount (${currency})`} htmlFor="mix-norm" required>
                    <Input
                      id="mix-norm"
                      type="number"
                      step="0.01"
                      value={mixedNormalAmt}
                      onChange={(e) => setMixedNormalAmt(e.target.value)}
                      placeholder="0.00"
                      className="font-mono"
                    />
                  </FormField>
                  <FormField label={`Damaged Face (${currency})`} htmlFor="mix-dmg-f" required>
                    <Input
                      id="mix-dmg-f"
                      type="number"
                      step="0.01"
                      value={mixedDamagedFace}
                      onChange={(e) => setMixedDamagedFace(e.target.value)}
                      placeholder="0.00"
                      className="font-mono"
                    />
                  </FormField>
                  <FormField label={`Damaged Agreed (${currency})`} htmlFor="mix-dmg-a" required>
                    <Input
                      id="mix-dmg-a"
                      type="number"
                      step="0.01"
                      value={mixedDamagedAgreed}
                      onChange={(e) => setMixedDamagedAgreed(e.target.value)}
                      placeholder="0.00"
                      className="font-mono"
                    />
                  </FormField>
                </div>
                <FormField label="Bundle Adjustment Reason" htmlFor="mix-reason" required>
                  <Input
                    id="mix-reason"
                    value={damagedReason}
                    onChange={(e) => setDamagedReason(e.target.value)}
                    placeholder="Reason for damaged portion discount"
                  />
                </FormField>
                <p className="text-xs font-medium text-foreground">
                  Net Credited Value: {currency} {netAgreedInDepositCurrency}
                </p>
              </div>
            ) : null}

            {holdingMode === "Immediate Conversion" ? (
              <div className="rounded-md border border-border bg-muted/20 p-3.5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormField label="Target Pocket Currency" htmlFor="dep-target" required>
                    <Select
                      value={targetCurrency}
                      onValueChange={(v) => handleTargetCurrencyChange(v as CurrencyCode)}
                    >
                      <SelectTrigger id="dep-target">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CURRENCY_CODES.filter((c) => c !== currency).map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>

                  <FormField
                    label={`Spot Rate (${pair})`}
                    htmlFor="dep-rate"
                    hint={refRate ? `Ref: ${refRate} (±${liveGuardrailPct}%)` : undefined}
                    required
                  >
                    <Input
                      id="dep-rate"
                      type="number"
                      step="0.0001"
                      value={enteredRate}
                      onChange={(e) => setEnteredRate(e.target.value)}
                      className="font-mono"
                    />
                  </FormField>

                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Converted Credit
                    </p>
                    <p className="text-sm font-mono font-semibold pt-1.5">
                      {targetCurrency} {convertedCreditAmount}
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
                      ? `Within ±${liveGuardrailPct}% guardrail (${guardrail.variancePct}% variance) — Staff PIN only`
                      : `Outside ±${liveGuardrailPct}% guardrail (${guardrail.variancePct}% variance) — Manager PIN override required`}
                  </p>
                ) : null}

                {needsOverride ? (
                  <FormField label="Override Reason" htmlFor="dep-override-reason" required>
                    <Input
                      id="dep-override-reason"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      placeholder="Reason for spot rate guardrail override"
                    />
                  </FormField>
                ) : null}
              </div>
            ) : null}

            <FormField label="Narration (optional)" htmlFor="dep-narration">
              <Input
                id="dep-narration"
                value={narration}
                onChange={(e) => setNarration(e.target.value)}
                placeholder="Optional note or reference"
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
              <Button type="submit">Confirm Deposit</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={managerPinOpen}
        onOpenChange={setManagerPinOpen}
        variant="Manager PIN"
        title="Manager Authorization Required"
        reason="Damaged/Mixed Bundle notes or spot rate guardrail override requires Branch Manager PIN."
        onVerified={() => setStaffPinOpen(true)}
      />

      <PinPrompt
        open={staffPinOpen}
        onOpenChange={setStaffPinOpen}
        variant="Staff PIN"
        title="Authorize Cash Deposit"
        reason="Enter responsible Staff PIN to post this deposit."
        onVerified={finalizeDeposit}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* M2 — Cash Withdrawal Modal                                                 */
/* -------------------------------------------------------------------------- */

function CashWithdrawalModal({
  open,
  onOpenChange,
  onCompleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCompleted: (txn: LedgerTransaction) => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const branch = BRANCH_REGISTRY[activeBranchId];
  const role = useRoleStore((s) => s.role);
  const customers = useCustomersStore(
    (s) => s.customersByBranch[activeBranchId],
  );
  const debitPocket = useCustomersStore((s) => s.debitPocket);
  const addTransaction = useLedgerStore((s) => s.addTransaction);

  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [mode, setMode] = useState<"Same-Currency" | "Cross-FX">("Same-Currency");
  const [pocketCurrency, setPocketCurrency] = useState<CurrencyCode>(
    branch.primaryCurrency,
  );
  const [payoutCurrency, setPayoutCurrency] = useState<CurrencyCode>(
    branch.primaryCurrency === "AED" ? "PKR" : "AED",
  );
  const [pocketAmount, setPocketAmount] = useState("");
  const [enteredRate, setEnteredRate] = useState("77.00");
  const [overrideReason, setOverrideReason] = useState("");
  const [fundingSource, setFundingSource] = useState<LogicalFundingSource>("Source 1");
  const [narration, setNarration] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [managerPinOpen, setManagerPinOpen] = useState(false);
  const [staffPinOpen, setStaffPinOpen] = useState(false);

  const liveGuardrailPct = useRatesStore((s) => s.guardrailPct);
  const effectivePayoutCurrency =
    mode === "Same-Currency" ? pocketCurrency : payoutCurrency;
  const pair =
    mode === "Cross-FX"
      ? getDirectedPair(pocketCurrency, effectivePayoutCurrency)
      : null;
  const refRate = pair ? getReferenceRate(pair) : null;
  const guardrail = pair ? isRateWithinGuardrail(pair, enteredRate) : null;
  const needsOverride = Boolean(
    pair && guardrail?.valid && !guardrail.withinGuardrail,
  );

  const payoutAmountStr = useMemo(() => {
    if (!isPositiveAmount(pocketAmount)) return "0.00";
    if (mode === "Same-Currency") return new Decimal(pocketAmount).toFixed(2);
    return convertCurrencyAmount(pocketAmount, enteredRate);
  }, [mode, pocketAmount, enteredRate]);

  const selectedCustomer = customers.find((c) => c.id === customerId);
  const customerAvailable = selectedCustomer
    ? selectedCustomer.pockets[pocketCurrency].available
    : createMoney("0.00", pocketCurrency);
  const livePayoutCashState = useCashStore(
    (s) => s.positions[activeBranchId][effectivePayoutCurrency],
  );
  const branchUsableCash = computeUsablePhysicalCash(livePayoutCashState);

  const customerHasFunds =
    !isPositiveAmount(pocketAmount) ||
    new Decimal(pocketAmount).lte(new Decimal(customerAvailable.amount));
  const branchHasCash =
    !isPositiveAmount(payoutAmountStr) ||
    new Decimal(payoutAmountStr).lte(new Decimal(branchUsableCash.amount));

  const handlePocketCurrencyChange = (next: CurrencyCode) => {
    setPocketCurrency(next);
    const nextPay =
      next === payoutCurrency
        ? CURRENCY_CODES.find((c) => c !== next) ?? "PKR"
        : payoutCurrency;
    setPayoutCurrency(nextPay);
    const p = getDirectedPair(next, nextPay);
    if (p) setEnteredRate(getReferenceRate(p));
  };

  const handlePayoutCurrencyChange = (nextPay: CurrencyCode) => {
    setPayoutCurrency(nextPay);
    const p = getDirectedPair(pocketCurrency, nextPay);
    if (p) setEnteredRate(getReferenceRate(p));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedCustomer) {
      setFormError("Select a customer.");
      return;
    }
    if (!isPositiveAmount(pocketAmount)) {
      setFormError("Enter a withdrawal amount greater than 0.");
      return;
    }
    if (!customerHasFunds) {
      setFormError(
        `Blocked: Amount exceeds customer's Available ${pocketCurrency} balance.`,
      );
      return;
    }
    if (!branchHasCash) {
      setFormError(
        `Blocked: Payout exceeds branch Usable Physical Cash (${effectivePayoutCurrency}).`,
      );
      return;
    }
    if (mode === "Cross-FX") {
      if (!pair || !guardrail?.valid) {
        setFormError("Enter a valid positive exchange rate.");
        return;
      }
      if (needsOverride && !overrideReason.trim()) {
        setFormError("Rate is outside guardrail; enter an override reason.");
        return;
      }
    }

    if (needsOverride) {
      setManagerPinOpen(true);
    } else {
      setStaffPinOpen(true);
    }
  };

  const finalizeWithdrawal = () => {
    if (!selectedCustomer) return;
    const debitAmt = new Decimal(pocketAmount).toFixed(2);
    const sourceNum: 1 | 2 | 3 =
      fundingSource === "Source 2" ? 2 : fundingSource === "Source 3" ? 3 : 1;
    const cashRes = useCashStore.getState().applyPostings(activeBranchId, [
      {
        location: { kind: "usable_cash_out" },
        currency: effectivePayoutCurrency,
        delta: `-${new Decimal(payoutAmountStr).toFixed(2)}`,
        source: sourceNum,
      },
    ]);
    if (!cashRes.ok) {
      setFormError(cashRes.error);
      return;
    }
    debitPocket(activeBranchId, selectedCustomer.id, pocketCurrency, debitAmt);

    const txn = addTransaction(activeBranchId, {
      postings: cashRes.concretePostings,
      type: "Cash Withdrawal",
      branch: activeBranchId,
      createdBy: `${role} (${activeBranchId})`,
      customerId: selectedCustomer.id,
      customerName: selectedCustomer.fullName,
      primaryAmount: createMoney(debitAmt, pocketCurrency),
      secondaryAmount:
        mode === "Cross-FX"
          ? createMoney(payoutAmountStr, effectivePayoutCurrency)
          : undefined,
      debitedAmount: createMoney(debitAmt, pocketCurrency),
      debitedCustomerId: selectedCustomer.id,
      pair: pair ?? undefined,
      rateUsed: mode === "Cross-FX" ? enteredRate : undefined,
      guardrailOverride: needsOverride,
      overrideReason: needsOverride ? overrideReason.trim() : undefined,
      noteCondition: "Normal",
      logicalFundingSource: fundingSource,
      narration:
        narration.trim() ||
        (mode === "Cross-FX"
          ? `Cross-FX withdrawal ${pocketCurrency} -> ${effectivePayoutCurrency}`
          : "Same-currency cash withdrawal"),
    });

    toast.success(`Withdrawal completed (${txn.ref})`, {
      description: `Paid ${effectivePayoutCurrency} ${payoutAmountStr} from ${fundingSource}.`,
    });
    setPocketAmount("");
    setNarration("");
    setOverrideReason("");
    onCompleted(txn);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Cash Withdrawal</DialogTitle>
            <DialogDescription>
              Enforces separate Customer Available and Branch Usable Physical Cash checks.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <SearchableCustomerSelect
              id="wd-customer"
              label="Customer"
              customers={customers}
              value={customerId}
              onChange={setCustomerId}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <FormField label="Mode" htmlFor="wd-mode" required>
                <Select
                  value={mode}
                  onValueChange={(v) => {
                    const next = v as "Same-Currency" | "Cross-FX";
                    setMode(next);
                    if (next === "Cross-FX") {
                      const nextPay =
                        pocketCurrency === payoutCurrency
                          ? CURRENCY_CODES.find((c) => c !== pocketCurrency) ?? "PKR"
                          : payoutCurrency;
                      setPayoutCurrency(nextPay);
                      const p = getDirectedPair(pocketCurrency, nextPay);
                      if (p) setEnteredRate(getReferenceRate(p));
                    }
                  }}
                >
                  <SelectTrigger id="wd-mode">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Same-Currency">Same-Currency</SelectItem>
                    <SelectItem value="Cross-FX">Cross-FX</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Pocket Currency" htmlFor="wd-pocket-ccy" required>
                <Select
                  value={pocketCurrency}
                  onValueChange={(v) => handlePocketCurrencyChange(v as CurrencyCode)}
                >
                  <SelectTrigger id="wd-pocket-ccy">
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

              <FormField label="Logical Funding Source" htmlFor="wd-source" required>
                <Select
                  value={fundingSource}
                  onValueChange={(v) =>
                    setFundingSource(v as LogicalFundingSource)
                  }
                >
                  <SelectTrigger id="wd-source">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Source 1">Source 1</SelectItem>
                    <SelectItem value="Source 2">Source 2</SelectItem>
                    <SelectItem value="Source 3">Source 3</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            <FormField
              label={`Debit Amount (${pocketCurrency})`}
              htmlFor="wd-amount"
              required
            >
              <Input
                id="wd-amount"
                type="number"
                step="0.01"
                value={pocketAmount}
                onChange={(e) => setPocketAmount(e.target.value)}
                placeholder="0.00"
                className="font-mono"
              />
            </FormField>

            {mode === "Cross-FX" ? (
              <div className="rounded-md border border-border bg-muted/20 p-3.5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormField label="Payout Currency" htmlFor="wd-payout-ccy" required>
                    <Select
                      value={payoutCurrency}
                      onValueChange={(v) =>
                        handlePayoutCurrencyChange(v as CurrencyCode)
                      }
                    >
                      <SelectTrigger id="wd-payout-ccy">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CURRENCY_CODES.filter((c) => c !== pocketCurrency).map(
                          (c) => (
                            <SelectItem key={c} value={c}>
                              {c}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>
                  </FormField>

                  <FormField
                    label={`Spot Rate (${pair})`}
                    htmlFor="wd-rate"
                    hint={refRate ? `Ref: ${refRate} (±${liveGuardrailPct}%)` : undefined}
                    required
                  >
                    <Input
                      id="wd-rate"
                      type="number"
                      step="0.0001"
                      value={enteredRate}
                      onChange={(e) => setEnteredRate(e.target.value)}
                      className="font-mono"
                    />
                  </FormField>

                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Payout Amount
                    </p>
                    <p className="text-sm font-mono font-semibold pt-1.5">
                      {effectivePayoutCurrency} {payoutAmountStr}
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
                  <FormField label="Override Reason" htmlFor="wd-override-reason" required>
                    <Input
                      id="wd-override-reason"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      placeholder="Reason for guardrail override"
                    />
                  </FormField>
                ) : null}
              </div>
            ) : null}

            {/* Availability Guard — two separate lines */}
            <div className="rounded-md border border-border bg-muted/30 p-3 space-y-1.5 text-xs">
              <p className="font-semibold text-foreground">Availability Guard</p>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  {customerHasFunds ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 text-red-700" />
                  )}
                  Customer Available ({pocketCurrency}):{" "}
                  <span className="font-mono font-medium">
                    {formatMoney(customerAvailable)}
                  </span>
                </span>
                <span
                  className={
                    customerHasFunds
                      ? "text-emerald-700 font-medium"
                      : "text-red-700 font-semibold"
                  }
                >
                  {customerHasFunds
                    ? "OK"
                    : "Exceeds customer Available balance"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  {branchHasCash ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 text-red-700" />
                  )}
                  Branch Usable Physical Cash ({effectivePayoutCurrency}):{" "}
                  <span className="font-mono font-medium">
                    {formatMoney(branchUsableCash)}
                  </span>
                </span>
                <span
                  className={
                    branchHasCash
                      ? "text-emerald-700 font-medium"
                      : "text-red-700 font-semibold"
                  }
                >
                  {branchHasCash
                    ? "OK"
                    : "Exceeds branch Usable Physical Cash"}
                </span>
              </div>
            </div>

            <FormField label="Narration (optional)" htmlFor="wd-narration">
              <Input
                id="wd-narration"
                value={narration}
                onChange={(e) => setNarration(e.target.value)}
                placeholder="Optional note"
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
              <Button type="submit">Confirm Withdrawal</Button>
            </DialogFooter>
          </form>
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
        title="Authorize Cash Withdrawal"
        reason="Enter responsible Staff PIN to hand over cash and debit customer pocket."
        onVerified={finalizeWithdrawal}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* M3 — Instant Walk-In Counter Swap Modal                                    */
/* -------------------------------------------------------------------------- */

function WalkInSwapModal({
  open,
  onOpenChange,
  onCompleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCompleted: (txn: LedgerTransaction) => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const role = useRoleStore((s) => s.role);
  const addTransaction = useLedgerStore((s) => s.addTransaction);

  const [fullName, setFullName] = useState("");
  const [contactOrWhatsapp, setContactOrWhatsapp] = useState("");
  const [idType, setIdType] = useState<IdentityDocType>("Passport");
  const [idOtherDesc, setIdOtherDesc] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [giveCurrency, setGiveCurrency] = useState<CurrencyCode>("AED");
  const [targetCurrency, setTargetCurrency] = useState<CurrencyCode>("PKR");
  const [amount, setAmount] = useState("");
  const [enteredRate, setEnteredRate] = useState("77.00");
  const [overrideReason, setOverrideReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [managerPinOpen, setManagerPinOpen] = useState(false);
  const [staffPinOpen, setStaffPinOpen] = useState(false);

  const pair = getDirectedPair(giveCurrency, targetCurrency);
  const refRate = pair ? getReferenceRate(pair) : null;
  const guardrail = pair ? isRateWithinGuardrail(pair, enteredRate) : null;
  const needsOverride = Boolean(
    pair && guardrail?.valid && !guardrail.withinGuardrail,
  );
  const convertedAmount = convertCurrencyAmount(amount, enteredRate);

  const handleGiveChange = (next: CurrencyCode) => {
    setGiveCurrency(next);
    const nextTarget =
      next === targetCurrency
        ? CURRENCY_CODES.find((c) => c !== next) ?? "PKR"
        : targetCurrency;
    setTargetCurrency(nextTarget);
    const p = getDirectedPair(next, nextTarget);
    if (p) setEnteredRate(getReferenceRate(p));
  };

  const handleTargetChange = (nextTarget: CurrencyCode) => {
    setTargetCurrency(nextTarget);
    const p = getDirectedPair(giveCurrency, nextTarget);
    if (p) setEnteredRate(getReferenceRate(p));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!fullName.trim() || !contactOrWhatsapp.trim() || !idNumber.trim()) {
      setFormError(
        "Walk-In Swap requires Full Name, Contact/WhatsApp Number, and ID Number.",
      );
      return;
    }
    if (idType === "Other" && !idOtherDesc.trim()) {
      setFormError("Describe the identity document when type is Other.");
      return;
    }
    if (!isPositiveAmount(amount)) {
      setFormError("Enter a swap amount greater than 0.");
      return;
    }
    if (!pair || !guardrail?.valid) {
      setFormError("Enter a valid positive exchange rate.");
      return;
    }
    if (needsOverride && !overrideReason.trim()) {
      setFormError("Rate is outside guardrail; enter an override reason.");
      return;
    }

    if (needsOverride) {
      setManagerPinOpen(true);
    } else {
      setStaffPinOpen(true);
    }
  };

  const finalizeSwap = () => {
    const giveAmt = new Decimal(amount).toFixed(2);
    const cashRes = useCashStore.getState().applyPostings(activeBranchId, [
      {
        location: { kind: "acting_drawer" },
        currency: giveCurrency,
        delta: giveAmt,
        source: 1,
      },
      {
        location: { kind: "usable_cash_out" },
        currency: targetCurrency,
        delta: `-${new Decimal(convertedAmount).toFixed(2)}`,
        source: 1,
      },
    ]);
    if (!cashRes.ok) {
      setFormError(cashRes.error);
      return;
    }
    const txn = addTransaction(activeBranchId, {
      postings: cashRes.concretePostings,
      type: "Walk-In Swap",
      branch: activeBranchId,
      createdBy: `${role} (${activeBranchId})`,
      walkInParty: {
        fullName: fullName.trim(),
        contactOrWhatsapp: contactOrWhatsapp.trim(),
        idType,
        idOtherDescription: idType === "Other" ? idOtherDesc.trim() : undefined,
        maskedIdNumber: maskIdNumber(idNumber),
      },
      primaryAmount: createMoney(giveAmt, giveCurrency),
      secondaryAmount: createMoney(convertedAmount, targetCurrency),
      pair: pair ?? undefined,
      rateUsed: enteredRate,
      guardrailOverride: needsOverride,
      overrideReason: needsOverride ? overrideReason.trim() : undefined,
      noteCondition: "Normal",
      narration: `Walk-in counter swap ${giveCurrency} -> ${targetCurrency}`,
    });

    toast.success(`Walk-In Swap completed (${txn.ref})`, {
      description: `${giveCurrency} ${giveAmt} -> ${targetCurrency} ${convertedAmount} (no customer pocket changed).`,
    });
    setFullName("");
    setContactOrWhatsapp("");
    setIdNumber("");
    setAmount("");
    setOverrideReason("");
    onCompleted(txn);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Instant Walk-In Counter Swap</DialogTitle>
            <DialogDescription>
              Mandatory traceability capture. Affects no customer Katha pocket.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Full Name" htmlFor="sw-name" required>
                <Input
                  id="sw-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Guest full name"
                />
              </FormField>
              <FormField
                label="Contact or WhatsApp Number"
                htmlFor="sw-contact"
                required
              >
                <Input
                  id="sw-contact"
                  value={contactOrWhatsapp}
                  onChange={(e) => setContactOrWhatsapp(e.target.value)}
                  placeholder="+97150..."
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="ID Type" htmlFor="sw-id-type" required>
                <Select
                  value={idType}
                  onValueChange={(v) => setIdType(v as IdentityDocType)}
                >
                  <SelectTrigger id="sw-id-type">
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
              <FormField label="ID Number" htmlFor="sw-id-num" required>
                <Input
                  id="sw-id-num"
                  value={idNumber}
                  onChange={(e) => setIdNumber(e.target.value)}
                  placeholder="Document number"
                />
              </FormField>
            </div>

            {idType === "Other" ? (
              <FormField label="Other ID Description" htmlFor="sw-other" required>
                <Input
                  id="sw-other"
                  value={idOtherDesc}
                  onChange={(e) => setIdOtherDesc(e.target.value)}
                  placeholder="Describe ID document"
                />
              </FormField>
            ) : null}

            <DocumentCapturePlaceholder label="Guest ID Photo" />

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <FormField label="Give Currency" htmlFor="sw-give-ccy" required>
                <Select
                  value={giveCurrency}
                  onValueChange={(v) => handleGiveChange(v as CurrencyCode)}
                >
                  <SelectTrigger id="sw-give-ccy">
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

              <FormField label="Amount" htmlFor="sw-amt" required>
                <Input
                  id="sw-amt"
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="font-mono"
                />
              </FormField>

              <FormField label="Target Currency" htmlFor="sw-target-ccy" required>
                <Select
                  value={targetCurrency}
                  onValueChange={(v) => handleTargetChange(v as CurrencyCode)}
                >
                  <SelectTrigger id="sw-target-ccy">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCY_CODES.filter((c) => c !== giveCurrency).map(
                      (c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField
                label={`Rate (${pair})`}
                htmlFor="sw-rate"
                hint={refRate ? `Ref: ${refRate}` : undefined}
                required
              >
                <Input
                  id="sw-rate"
                  type="number"
                  step="0.0001"
                  value={enteredRate}
                  onChange={(e) => setEnteredRate(e.target.value)}
                  className="font-mono"
                />
              </FormField>
            </div>

            <div className="flex items-center justify-between rounded-md border border-border bg-muted/20 px-3 py-2 text-xs">
              <span>Converted Payout:</span>
              <span className="font-mono font-semibold">
                {targetCurrency} {convertedAmount}
              </span>
            </div>

            {needsOverride ? (
              <FormField label="Override Reason" htmlFor="sw-override-reason" required>
                <Input
                  id="sw-override-reason"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="Reason for guardrail override"
                />
              </FormField>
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
              <Button type="submit">Confirm Walk-In Swap</Button>
            </DialogFooter>
          </form>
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
        title="Authorize Walk-In Swap"
        reason="Enter responsible Staff PIN to complete counter exchange."
        onVerified={finalizeSwap}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* M4 — Katha-to-Katha Peer Transfer Modal                                    */
/* -------------------------------------------------------------------------- */

function KathaTransferModal({
  open,
  onOpenChange,
  onCompleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCompleted: (txn: LedgerTransaction) => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const branch = BRANCH_REGISTRY[activeBranchId];
  const role = useRoleStore((s) => s.role);
  const customers = useCustomersStore(
    (s) => s.customersByBranch[activeBranchId],
  );
  const debitPocket = useCustomersStore((s) => s.debitPocket);
  const creditPocket = useCustomersStore((s) => s.creditPocket);
  const addTransaction = useLedgerStore((s) => s.addTransaction);

  const [senderId, setSenderId] = useState(customers[0]?.id ?? "");
  const [receiverId, setReceiverId] = useState(customers[1]?.id ?? "");
  const [currency, setCurrency] = useState<CurrencyCode>(branch.primaryCurrency);
  const [amount, setAmount] = useState("");
  const [narration, setNarration] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [staffPinOpen, setStaffPinOpen] = useState(false);

  const sender = customers.find((c) => c.id === senderId);
  const receiver = customers.find((c) => c.id === receiverId);
  const senderAvailable = sender
    ? sender.pockets[currency].available
    : createMoney("0.00", currency);

  const senderHasFunds =
    !isPositiveAmount(amount) ||
    new Decimal(amount).lte(new Decimal(senderAvailable.amount));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!sender || !receiver) {
      setFormError("Select both sender and receiver.");
      return;
    }
    if (sender.id === receiver.id) {
      setFormError("Sender and receiver must be different customers.");
      return;
    }
    if (!isPositiveAmount(amount)) {
      setFormError("Enter a transfer amount greater than 0.");
      return;
    }
    if (!senderHasFunds) {
      setFormError(
        `Blocked: Amount exceeds sender's Available ${currency} balance.`,
      );
      return;
    }
    setStaffPinOpen(true);
  };

  const finalizeTransfer = () => {
    if (!sender || !receiver) return;
    const amt = new Decimal(amount).toFixed(2);
    debitPocket(activeBranchId, sender.id, currency, amt);
    creditPocket(activeBranchId, receiver.id, currency, amt);

    const txn = addTransaction(activeBranchId, {
      type: "Katha-to-Katha Transfer",
      branch: activeBranchId,
      createdBy: `${role} (${activeBranchId})`,
      customerId: sender.id,
      customerName: sender.fullName,
      receiverCustomerId: receiver.id,
      receiverCustomerName: receiver.fullName,
      primaryAmount: createMoney(amt, currency),
      debitedAmount: createMoney(amt, currency),
      debitedCustomerId: sender.id,
      creditedAmount: createMoney(amt, currency),
      creditedCustomerId: receiver.id,
      noteCondition: "Normal",
      narration:
        narration.trim() ||
        `1:1 Peer transfer to ${receiver.fullName}`,
    });

    toast.success(`Katha-to-Katha transfer completed (${txn.ref})`, {
      description: `${currency} ${amt} transferred from ${sender.fullName} to ${receiver.fullName}.`,
    });
    setAmount("");
    setNarration("");
    onCompleted(txn);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Katha-to-Katha Peer Transfer</DialogTitle>
            <DialogDescription>
              1:1 same-currency subledger transfer. Zero physical cash movement.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SearchableCustomerSelect
                id="k2k-sender"
                label="Sender"
                customers={customers}
                value={senderId}
                onChange={setSenderId}
              />
              <SearchableCustomerSelect
                id="k2k-receiver"
                label="Receiver"
                customers={customers}
                value={receiverId}
                onChange={setReceiverId}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Currency (1:1 Same Currency)" htmlFor="k2k-ccy" required>
                <Select
                  value={currency}
                  onValueChange={(v) => setCurrency(v as CurrencyCode)}
                >
                  <SelectTrigger id="k2k-ccy">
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

              <FormField label={`Amount (${currency})`} htmlFor="k2k-amt" required>
                <Input
                  id="k2k-amt"
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="font-mono"
                />
              </FormField>
            </div>

            <div className="rounded-md border border-border bg-muted/30 px-3 py-2 text-xs flex items-center justify-between">
              <span>Sender Available ({currency}):</span>
              <span className="font-mono font-semibold">
                {formatMoney(senderAvailable)}
              </span>
            </div>

            <FormField label="Narration (optional)" htmlFor="k2k-narration">
              <Input
                id="k2k-narration"
                value={narration}
                onChange={(e) => setNarration(e.target.value)}
                placeholder="e.g. Trade debt settlement"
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
              <Button type="submit">Execute Peer Transfer</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={staffPinOpen}
        onOpenChange={setStaffPinOpen}
        variant="Staff PIN"
        title="Authorize Peer Transfer"
        reason="Enter responsible Staff PIN to transfer funds between customer pockets."
        onVerified={finalizeTransfer}
      />
    </>
  );
}

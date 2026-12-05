import { useMemo, useState, type FormEvent } from "react";
import Decimal from "decimal.js";
import { AlertCircle, CheckCircle2, Printer } from "lucide-react";
import { toast } from "sonner";
import { BRANCH_REGISTRY } from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { createMoney, formatMoney } from "@/lib/money";
import { computeUsablePhysicalCash, useCashStore } from "@/stores/cashStore";
import type { LedgerTransaction } from "@/mock/ledgers";
import {
  getBranchTodayIso,
  type LoanKind,
  type LoanRecord,
  type LoanRepayment,
} from "@/mock/loans";
import {
  convertCurrencyAmount,
  getDirectedPair,
  SPOT_GUARDRAIL_PCT,
} from "@/mock/rates";
import {
  getLiveReferenceRate as getReferenceRate,
  isLiveRateWithinGuardrail as isRateWithinGuardrail,
} from "@/stores/ratesStore";
import { useCustomerNotificationsStore } from "@/stores/customerNotificationsStore";
import { useCustomersStore } from "@/stores/customersStore";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useLoansStore } from "@/stores/loansStore";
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
import {
  FormField,
  MoneyDisplay,
  PinPrompt,
  PrintDialog,
  PrintSheet,
} from "@/components/sarafi";

function isPositiveAmount(val: string): boolean {
  try {
    const d = new Decimal(val);
    return d.isFinite() && d.gt(0);
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/* Compulsory Loan Agreement ORIGINAL Dialog (No Skip, Both Halves)           */
/* -------------------------------------------------------------------------- */

export function LoanAgreementDialog({
  loan,
  onClose,
}: {
  loan: LoanRecord | null;
  onClose: () => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const branch = BRANCH_REGISTRY[activeBranchId];
  const markAgreementPrinted = useLoansStore((s) => s.markAgreementPrinted);
  const recordPrintAttempt = useLedgerStore((s) => s.recordPrintAttempt);

  if (!loan) return null;

  const handlePrintOriginal = () => {
    const res = recordPrintAttempt(
      activeBranchId,
      loan.ref,
      "Loan Agreement",
      `Staff (${activeBranchId})`,
    );
    if (res.queued) {
      toast.warning("Printer jam simulated — Loan Agreement added to Print Retry Queue");
    } else {
      markAgreementPrinted(activeBranchId, loan.id);
      toast.success(`Loan Agreement ORIGINAL printed (${loan.ref})`);
      window.print();
    }
    onClose();
  };

  return (
    <Dialog
      open={Boolean(loan)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
        <DialogHeader className="no-print">
          <DialogTitle>Loan Agreement (Compulsory ORIGINAL) — {loan.ref}</DialogTitle>
          <DialogDescription>
            Both Customer Copy and Office Copy are included on the A4 sheet. Interest-free principal only.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto rounded-md border border-border bg-slate-100 p-4">
          <PrintSheet
            title="Loan Agreement"
            referenceCode={loan.ref}
            branchLabel={branch.label}
            timestamp={loan.originalDueDate}
            watermark="ORIGINAL"
            printCustomerCopy
            printOfficeCopy
          >
            <div className="grid grid-cols-2 gap-y-1.5 gap-x-4">
              <span className="text-slate-500">Borrower:</span>
              <span className="font-medium">
                {loan.customerName} ({loan.customerId})
              </span>
              <span className="text-slate-500">Kind:</span>
              <span className="font-medium">{loan.kind}</span>
              <span className="text-slate-500">Principal (Interest-Free):</span>
              <MoneyDisplay value={loan.originalPrincipal} className="font-semibold" />
              <span className="text-slate-500">Fixed Due Date:</span>
              <span className="font-mono font-semibold">{loan.originalDueDate}</span>
              <span className="text-slate-500">Terms:</span>
              <span>Zero interest, zero fees, zero penalties.</span>
            </div>
          </PrintSheet>
        </div>

        <DialogFooter className="no-print">
          <Button type="button" className="gap-1.5" onClick={handlePrintOriginal}>
            <Printer className="h-4 w-4" />
            Print ORIGINAL
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* M5 — Create Loan Receivable / Urgent Advance                               */
/* -------------------------------------------------------------------------- */

export function CreateLoanModal({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (loan: LoanRecord) => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const branch = BRANCH_REGISTRY[activeBranchId];
  const role = useRoleStore((s) => s.role);
  const customers = useCustomersStore(
    (s) => s.customersByBranch[activeBranchId],
  );
  const createLoan = useLoansStore((s) => s.createLoan);
  const addTransaction = useLedgerStore((s) => s.addTransaction);

  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [customerFilter, setCustomerFilter] = useState("");
  const [kind, setKind] = useState<LoanKind>("Loan Receivable");
  const [currency, setCurrency] = useState<CurrencyCode>(branch.primaryCurrency);
  const [principal, setPrincipal] = useState("");
  const [dueDate, setDueDate] = useState(() => getBranchTodayIso(activeBranchId));
  const [narration, setNarration] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [staffPinOpen, setStaffPinOpen] = useState(false);
  const [managerPinOpen, setManagerPinOpen] = useState(false);

  const todayIso = getBranchTodayIso(activeBranchId);
  const liveCashState = useCashStore(
    (s) => s.positions[activeBranchId][currency],
  );
  const usableCash = computeUsablePhysicalCash(liveCashState);
  const cashOk =
    !isPositiveAmount(principal) ||
    new Decimal(principal).lte(new Decimal(usableCash.amount));

  const filteredCustomers = useMemo(() => {
    const q = customerFilter.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) || c.id.toLowerCase().includes(q),
    );
  }, [customers, customerFilter]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cust = customers.find((c) => c.id === customerId);
    if (!cust) {
      setFormError("Select a customer.");
      return;
    }
    if (!isPositiveAmount(principal)) {
      setFormError("Enter a principal amount greater than 0.");
      return;
    }
    if (!cashOk) {
      setFormError(
        `Blocked: Disbursement exceeds branch Usable Physical Cash (${formatMoney(
          usableCash,
        )}).`,
      );
      return;
    }
    if (!dueDate || dueDate < todayIso) {
      setFormError("Due date must be today or later.");
      return;
    }
    setStaffPinOpen(true);
  };

  const finalizeLoan = () => {
    const cust = customers.find((c) => c.id === customerId);
    if (!cust) return;
    const amt = new Decimal(principal).toFixed(2);
    const cashRes = useCashStore.getState().applyPostings(activeBranchId, [
      {
        location: { kind: "usable_cash_out" },
        currency,
        delta: `-${amt}`,
        source: 1,
      },
    ]);
    if (!cashRes.ok) {
      setFormError(cashRes.error);
      return;
    }
    const loan = createLoan(activeBranchId, {
      customerId: cust.id,
      customerName: cust.fullName,
      kind,
      currency,
      principalStr: amt,
      dueDate,
      narration: narration.trim() || "Interest-free principal advance",
    });

    addTransaction(activeBranchId, {
      type: "Loan Disbursement",
      branch: activeBranchId,
      createdBy: `${role} (${activeBranchId})`,
      customerId: cust.id,
      customerName: cust.fullName,
      primaryAmount: createMoney(amt, currency),
      noteCondition: "Normal",
      narration: `${loan.ref} — ${kind} disbursed (cash at counter)`,
      postings: cashRes.concretePostings,
    });

    toast.success(`Loan created (${loan.ref})`, {
      description: `${currency} ${amt} due ${dueDate}. Print Loan Agreement ORIGINAL.`,
    });
    setPrincipal("");
    setNarration("");
    onCreated(loan);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Loan Receivable / Urgent Advance</DialogTitle>
            <DialogDescription>
              Interest-free principal only. Disbursed as counter cash; requires Staff PIN then Manager PIN.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label="Customer" htmlFor="ln-cust" required>
              <div className="space-y-1.5">
                <Input
                  placeholder="Filter customer..."
                  value={customerFilter}
                  onChange={(e) => setCustomerFilter(e.target.value)}
                  className="h-8 text-xs"
                />
                <Select value={customerId} onValueChange={setCustomerId}>
                  <SelectTrigger id="ln-cust">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredCustomers.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.fullName} ({c.id})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Kind" htmlFor="ln-kind" required>
                <Select
                  value={kind}
                  onValueChange={(v) => setKind(v as LoanKind)}
                >
                  <SelectTrigger id="ln-kind">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Loan Receivable">Loan Receivable</SelectItem>
                    <SelectItem value="Due Item">Due Item</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Currency" htmlFor="ln-ccy" required>
                <Select
                  value={currency}
                  onValueChange={(v) => setCurrency(v as CurrencyCode)}
                >
                  <SelectTrigger id="ln-ccy">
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
              <FormField label={`Principal (${currency})`} htmlFor="ln-amt" required>
                <Input
                  id="ln-amt"
                  type="number"
                  step="0.01"
                  value={principal}
                  onChange={(e) => setPrincipal(e.target.value)}
                  placeholder="0.00"
                  className="font-mono"
                />
              </FormField>

              <FormField label="Fixed Due Date" htmlFor="ln-due" required>
                <Input
                  id="ln-due"
                  type="date"
                  min={todayIso}
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="font-mono"
                />
              </FormField>
            </div>

            <div className="rounded-md border border-border bg-muted/30 px-3 py-2 text-xs flex items-center justify-between">
              <span>Branch Usable Physical Cash ({currency}):</span>
              <span className="font-mono font-semibold">
                {formatMoney(usableCash)}
              </span>
            </div>

            <FormField label="Purpose / Narration" htmlFor="ln-narr">
              <Input
                id="ln-narr"
                value={narration}
                onChange={(e) => setNarration(e.target.value)}
                placeholder="Interest-free principal advance"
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
              <Button type="submit">Create &amp; Disburse</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={staffPinOpen}
        onOpenChange={setStaffPinOpen}
        variant="Staff PIN"
        title="Step 1: Staff PIN"
        reason="Confirm physical handler Staff PIN for counter disbursement."
        onVerified={() => setManagerPinOpen(true)}
      />

      <PinPrompt
        open={managerPinOpen}
        onOpenChange={setManagerPinOpen}
        variant="Manager PIN"
        title="Step 2: Manager PIN"
        reason="Branch Manager PIN required to approve loan disbursement."
        onVerified={finalizeLoan}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* M6 — Record Loan Repayment                                                 */
/* -------------------------------------------------------------------------- */

export function RecordRepaymentModal({
  open,
  onOpenChange,
  initialLoan,
  onReceiptReady,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialLoan: LoanRecord | null;
  onReceiptReady: (txn: LedgerTransaction) => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const role = useRoleStore((s) => s.role);
  const loans = useLoansStore((s) => s.loansByBranch[activeBranchId]).filter(
    (l) => Number(l.remainingPrincipal.amount) > 0,
  );
  const recordRepayment = useLoansStore((s) => s.recordRepayment);
  const addTransaction = useLedgerStore((s) => s.addTransaction);

  const [selectedLoanId, setSelectedLoanId] = useState(
    initialLoan?.id ?? loans[0]?.id ?? "",
  );
  const loan = loans.find((l) => l.id === selectedLoanId) ?? loans[0] ?? null;

  const [paidCurrency, setPaidCurrency] = useState<CurrencyCode>(
    loan?.currency ?? "AED",
  );
  const [paidAmount, setPaidAmount] = useState("");
  const [enteredRate, setEnteredRate] = useState("0.0128");
  const [overrideReason, setOverrideReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [managerPinOpen, setManagerPinOpen] = useState(false);
  const [staffPinOpen, setStaffPinOpen] = useState(false);

  const isCrossCurrency = Boolean(loan && paidCurrency !== loan.currency);
  const pair =
    loan && isCrossCurrency
      ? getDirectedPair(paidCurrency, loan.currency)
      : null;
  const refRate = pair ? getReferenceRate(pair) : null;
  const guardrail = pair ? isRateWithinGuardrail(pair, enteredRate) : null;
  const needsOverride = Boolean(
    pair && guardrail?.valid && !guardrail.withinGuardrail,
  );

  const appliedLoanAmountStr = useMemo(() => {
    if (!loan || !isPositiveAmount(paidAmount)) return "0.00";
    if (!isCrossCurrency) return new Decimal(paidAmount).toFixed(2);
    return convertCurrencyAmount(paidAmount, enteredRate);
  }, [loan, isCrossCurrency, paidAmount, enteredRate]);

  const overRemaining =
    loan &&
    isPositiveAmount(appliedLoanAmountStr) &&
    new Decimal(appliedLoanAmountStr).gt(
      new Decimal(loan.remainingPrincipal.amount),
    );

  const handleLoanSelect = (id: string) => {
    setSelectedLoanId(id);
    const nextLoan = loans.find((l) => l.id === id);
    if (nextLoan) {
      setPaidCurrency(nextLoan.currency);
    }
  };

  const handlePaidCurrencyChange = (nextCcy: CurrencyCode) => {
    setPaidCurrency(nextCcy);
    if (loan && nextCcy !== loan.currency) {
      const p = getDirectedPair(nextCcy, loan.currency);
      if (p) setEnteredRate(getReferenceRate(p));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!loan) {
      setFormError("No open loan selected.");
      return;
    }
    if (!isPositiveAmount(paidAmount)) {
      setFormError("Enter a repayment amount greater than 0.");
      return;
    }
    if (isCrossCurrency) {
      if (!pair || !guardrail?.valid) {
        setFormError("Enter a valid positive exchange rate.");
        return;
      }
      if (needsOverride && !overrideReason.trim()) {
        setFormError("Rate is outside guardrail; enter an override reason.");
        return;
      }
    }
    if (overRemaining) {
      setFormError(
        `Blocked: Applied amount (${loan.currency} ${appliedLoanAmountStr}) exceeds remaining principal (${formatMoney(
          loan.remainingPrincipal,
        )}).`,
      );
      return;
    }

    if (needsOverride) {
      setManagerPinOpen(true);
    } else {
      setStaffPinOpen(true);
    }
  };

  const finalizeRepayment = () => {
    if (!loan) return;
    const paidStr = new Decimal(paidAmount).toFixed(2);
    const linkRef = isCrossCurrency ? `FXL-${Date.now()}` : undefined;

    const cashRes = useCashStore.getState().applyPostings(activeBranchId, [
      {
        location: { kind: "acting_drawer" },
        currency: paidCurrency,
        delta: paidStr,
        source: 1,
      },
    ]);

    if (isCrossCurrency && pair) {
      addTransaction(activeBranchId, {
        type: "FX Conversion",
        branch: activeBranchId,
        createdBy: `${role} (${activeBranchId})`,
        customerId: loan.customerId,
        customerName: loan.customerName,
        primaryAmount: createMoney(paidStr, paidCurrency),
        secondaryAmount: createMoney(appliedLoanAmountStr, loan.currency),
        pair,
        rateUsed: enteredRate,
        guardrailOverride: needsOverride,
        overrideReason: needsOverride ? overrideReason.trim() : undefined,
        noteCondition: "Normal",
        linkRef,
        narration: `Linked FX conversion for ${loan.ref} repayment (${linkRef})`,
      });
    }

    const rep = recordRepayment(activeBranchId, {
      loanId: loan.id,
      amountInLoanCurrencyStr: appliedLoanAmountStr,
      paidCurrency,
      paidAmountStr: paidStr,
      fxLinkRef: linkRef,
    });

    const repTxn = addTransaction(activeBranchId, {
      type: "Loan Repayment",
      branch: activeBranchId,
      createdBy: `${role} (${activeBranchId})`,
      customerId: loan.customerId,
      customerName: loan.customerName,
      primaryAmount: createMoney(appliedLoanAmountStr, loan.currency),
      noteCondition: "Normal",
      linkRef,
      narration: `Repayment ${rep.receiptRef} for ${loan.ref}${
        rep.internalClearing !== "Local" ? ` (${rep.internalClearing})` : ""
      }`,
      postings: cashRes.ok ? cashRes.concretePostings : undefined,
    });

    toast.success(`Repayment recorded (${rep.receiptRef})`, {
      description: `${loan.currency} ${appliedLoanAmountStr} applied to ${loan.ref}.`,
    });
    setPaidAmount("");
    setOverrideReason("");
    onReceiptReady(repTxn);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Record Loan Repayment</DialogTitle>
            <DialogDescription>
              Explicit loan link. Cross-currency repayments execute a separate linked FX conversion step.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label="Select Loan" htmlFor="rep-loan" required>
              <Select
                value={loan?.id ?? ""}
                onValueChange={handleLoanSelect}
              >
                <SelectTrigger id="rep-loan">
                  <SelectValue placeholder="Select open loan..." />
                </SelectTrigger>
                <SelectContent>
                  {loans.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.ref} · {l.customerName} · Remaining:{" "}
                      {formatMoney(l.remainingPrincipal)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            {loan ? (
              <div className="rounded-md border border-border bg-muted/30 p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Loan originated at:</span>
                  <span className="font-semibold">{loan.originBranch}</span>
                </div>
                {loan.originBranch !== activeBranchId ? (
                  <p className="text-amber-800 font-medium">
                    Internal clearing pending with {loan.originBranch}
                  </p>
                ) : null}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Remaining Principal:</span>
                  <MoneyDisplay
                    value={loan.remainingPrincipal}
                    className="font-semibold"
                  />
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Currency Paid" htmlFor="rep-ccy" required>
                <Select
                  value={paidCurrency}
                  onValueChange={(v) =>
                    handlePaidCurrencyChange(v as CurrencyCode)
                  }
                >
                  <SelectTrigger id="rep-ccy">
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
                label={`Amount Paid (${paidCurrency})`}
                htmlFor="rep-amt"
                required
              >
                <Input
                  id="rep-amt"
                  type="number"
                  step="0.01"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  placeholder="0.00"
                  className="font-mono"
                />
              </FormField>
            </div>

            {isCrossCurrency && loan && pair ? (
              <div className="rounded-md border border-border bg-muted/20 p-3.5 space-y-3">
                <p className="text-xs font-semibold text-foreground">
                  Mandatory Separate FX Conversion ({pair})
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField
                    label={`Entered Rate (${pair})`}
                    htmlFor="rep-rate"
                    hint={refRate ? `Ref: ${refRate} (±${SPOT_GUARDRAIL_PCT}%)` : undefined}
                    required
                  >
                    <Input
                      id="rep-rate"
                      type="number"
                      step="0.0001"
                      value={enteredRate}
                      onChange={(e) => setEnteredRate(e.target.value)}
                      className="font-mono"
                    />
                  </FormField>

                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Converted Credit to Loan ({loan.currency})
                    </p>
                    <p className="text-sm font-mono font-semibold pt-1.5">
                      {loan.currency} {appliedLoanAmountStr}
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
                  <FormField label="Override Reason" htmlFor="rep-override-reason" required>
                    <Input
                      id="rep-override-reason"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      placeholder="Reason for spot rate override"
                    />
                  </FormField>
                ) : null}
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
              <Button type="submit">Confirm Repayment</Button>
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
        title="Authorize Loan Repayment"
        reason="Enter Staff PIN to apply repayment."
        onVerified={finalizeRepayment}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* M7 — Reallocate / Reverse Loan Repayment                                   */
/* -------------------------------------------------------------------------- */

export function ReverseReallocateRepaymentModal({
  open,
  onOpenChange,
  loan,
  repayment,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loan: LoanRecord | null;
  repayment: LoanRepayment | null;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const role = useRoleStore((s) => s.role);
  const branchLoans = useLoansStore((s) => s.loansByBranch[activeBranchId]);
  const reverseOrReallocateRepayment = useLoansStore(
    (s) => s.reverseOrReallocateRepayment,
  );
  const addTransaction = useLedgerStore((s) => s.addTransaction);

  const [mode, setMode] = useState<"Reverse" | "Reallocate">("Reverse");
  const [targetLoanId, setTargetLoanId] = useState("");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);

  const eligibleTargetLoans = useMemo(() => {
    if (!loan) return [];
    return branchLoans.filter(
      (l) =>
        l.id !== loan.id &&
        l.customerId === loan.customerId &&
        l.currency === loan.currency &&
        Number(l.remainingPrincipal.amount) > 0,
    );
  }, [branchLoans, loan]);

  const effectiveTargetId = targetLoanId || eligibleTargetLoans[0]?.id || "";

  if (!loan || !repayment) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!reason.trim()) {
      setFormError("Mandatory reason is required.");
      return;
    }
    if (mode === "Reallocate" && !effectiveTargetId) {
      setFormError(
        "No other open loan in the same currency for this customer.",
      );
      return;
    }
    setPinOpen(true);
  };

  const handleVerified = () => {
    const res = reverseOrReallocateRepayment(
      activeBranchId,
      loan.id,
      repayment.id,
      mode,
      reason.trim(),
      mode === "Reallocate" ? effectiveTargetId : undefined,
    );

    if (!res.immediate) {
      toast.info(`${mode} submitted with status Pending HQ approval`, {
        description: `Prior-day or cross-branch repayment ${res.receiptRef} requires HQ approval.`,
      });
    } else {
      addTransaction(activeBranchId, {
        type: "Reversal",
        branch: activeBranchId,
        createdBy: `${role} (${activeBranchId})`,
        customerId: loan.customerId,
        customerName: loan.customerName,
        primaryAmount: createMoney(
          new Decimal(repayment.amount.amount).neg().toFixed(2),
          repayment.amount.currency,
        ),
        contraOfRef: repayment.receiptRef,
        noteCondition: "Normal",
        narration: `Reversal of ${repayment.receiptRef}: ${reason.trim()}`,
      });
      if (mode === "Reallocate") {
        const target = eligibleTargetLoans.find(
          (l) => l.id === effectiveTargetId,
        );
        addTransaction(activeBranchId, {
          type: "Loan Repayment",
          branch: activeBranchId,
          createdBy: `${role} (${activeBranchId})`,
          customerId: loan.customerId,
          customerName: loan.customerName,
          primaryAmount: repayment.amount,
          contraOfRef: repayment.receiptRef,
          noteCondition: "Normal",
          narration: `Reallocated ${repayment.receiptRef} to ${
            target?.ref ?? ""
          }: ${reason.trim()}`,
        });
      }
      toast.success(`Repayment ${mode === "Reverse" ? "reversed" : "reallocated"}`);
    }

    setReason("");
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Reverse / Reallocate — {repayment.receiptRef}
            </DialogTitle>
            <DialogDescription>
              Audited contra-correction referencing {repayment.receiptRef}. Never deletes original rows.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label="Action" htmlFor="m7-mode" required>
              <Select
                value={mode}
                onValueChange={(v) => setMode(v as "Reverse" | "Reallocate")}
              >
                <SelectTrigger id="m7-mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Reverse">Reverse Repayment</SelectItem>
                  <SelectItem value="Reallocate">
                    Reallocate to Another Loan
                  </SelectItem>
                </SelectContent>
              </Select>
            </FormField>

            {mode === "Reallocate" ? (
              <FormField label="Target Loan" htmlFor="m7-target" required>
                <Select
                  value={effectiveTargetId}
                  onValueChange={setTargetLoanId}
                >
                  <SelectTrigger id="m7-target">
                    <SelectValue placeholder="No eligible target loan..." />
                  </SelectTrigger>
                  <SelectContent>
                    {eligibleTargetLoans.map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                        {l.ref} (Remaining: {formatMoney(l.remainingPrincipal)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            ) : null}

            <FormField label="Mandatory Reason" htmlFor="m7-reason" required>
              <Input
                id="m7-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for reversal / reallocation"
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
              <Button type="submit">Confirm with Manager PIN</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="Manager PIN"
        title="Authorize Repayment Correction"
        reason={`Enter Branch Manager PIN to ${mode.toLowerCase()} ${repayment.receiptRef}.`}
        onVerified={handleVerified}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* M8 — Request Due-Date Extension                                            */
/* -------------------------------------------------------------------------- */

export function RequestExtensionModal({
  open,
  onOpenChange,
  loan,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loan: LoanRecord | null;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const requestExtension = useLoansStore((s) => s.requestExtension);

  const [newDueDate, setNewDueDate] = useState("");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);

  if (!loan) return null;
  const effectiveCurrentDue = loan.revisedDueDate ?? loan.originalDueDate;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!newDueDate || newDueDate <= effectiveCurrentDue) {
      setFormError(
        `New due date must be after ${effectiveCurrentDue}.`,
      );
      return;
    }
    if (!reason.trim()) {
      setFormError("Reason is required.");
      return;
    }
    setPinOpen(true);
  };

  const handleVerified = () => {
    requestExtension(activeBranchId, loan.id, newDueDate, reason.trim());
    toast.success(`Extension requested for ${loan.ref}`, {
      description: "Status set to Extension Pending HQ.",
    });
    setNewDueDate("");
    setReason("");
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Request Due-Date Extension — {loan.ref}</DialogTitle>
            <DialogDescription>
              Preserves Original Due Date ({loan.originalDueDate}). Requires HQ approval.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label="New Due Date" htmlFor="ext-date" required>
              <Input
                id="ext-date"
                type="date"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                className="font-mono"
              />
            </FormField>

            <FormField label="Reason" htmlFor="ext-reason" required>
              <Input
                id="ext-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Customer extension reason"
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
              <Button type="submit">Submit with Staff PIN</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="Staff PIN"
        title="Submit Extension Request"
        reason={`Enter Staff PIN to submit due-date extension for ${loan.ref} to HQ.`}
        onVerified={handleVerified}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* M9 — VIP Overdraft / Quota Draw                                            */
/* -------------------------------------------------------------------------- */

export function QuotaDrawModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const role = useRoleStore((s) => s.role);
  const allCustomers = useCustomersStore(
    (s) => s.customersByBranch[activeBranchId],
  );
  const quotaCustomers = allCustomers.filter(
    (c) => c.creditQuota && c.creditQuota.length > 0,
  );
  const drawQuotaImmediate = useCustomersStore((s) => s.drawQuotaImmediate);
  const addTransaction = useLedgerStore((s) => s.addTransaction);
  const addHqRequest = useLoansStore((s) => s.addHqRequest);

  const [requestMode, setRequestMode] = useState<"quota" | "overdraft">("quota");
  const selectableCustomers =
    requestMode === "quota" ? quotaCustomers : allCustomers;

  const [customerId, setCustomerId] = useState(
    selectableCustomers[0]?.id ?? "",
  );
  const customer =
    selectableCustomers.find((c) => c.id === customerId) ??
    selectableCustomers[0] ??
    null;

  const [currency, setCurrency] = useState<CurrencyCode>(
    customer?.creditQuota?.[0]?.currency ?? "AED",
  );
  const [drawAmount, setDrawAmount] = useState("");
  const [overdraftReason, setOverdraftReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);

  const activeQuotaLine = customer?.creditQuota?.find(
    (q) => q.currency === currency,
  );
  const amountValid = isPositiveAmount(drawAmount);
  const withinAvail =
    activeQuotaLine &&
    (!amountValid ||
      new Decimal(drawAmount).lte(new Decimal(activeQuotaLine.available.amount)));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!customer) {
      setFormError("Select a customer.");
      return;
    }
    if (!amountValid) {
      setFormError("Enter an amount greater than 0.");
      return;
    }
    if (requestMode === "quota") {
      if (!activeQuotaLine) {
        setFormError("Select a customer with an approved quota in this currency.");
        return;
      }
      if (!withinAvail) {
        setFormError(
          `Blocked: Draw exceeds Available quota (${formatMoney(
            activeQuotaLine.available,
          )}).`,
        );
        return;
      }
    } else if (!overdraftReason.trim()) {
      setFormError("Reason is required for VIP Overdraft requests.");
      return;
    }
    setPinOpen(true);
  };

  const handleVerified = () => {
    if (!customer) return;
    const amt = new Decimal(drawAmount).toFixed(2);
    if (requestMode === "quota") {
      if (!activeQuotaLine) return;
      drawQuotaImmediate(activeBranchId, customer.id, currency, amt);
      const txn = addTransaction(activeBranchId, {
        type: "Quota Draw",
        branch: activeBranchId,
        createdBy: `${role} (${activeBranchId})`,
        customerId: customer.id,
        customerName: customer.fullName,
        primaryAmount: createMoney(amt, currency),
        noteCondition: "Normal",
        narration: `Quota Draw within approved facility (${currency} ${amt})`,
      });
      useCustomerNotificationsStore.getState().notifyCustomerEvent({
        customerId: customer.id,
        mailboxType: "Transaction notification",
        title: `Quota Draw Completed (${currency} ${amt})`,
        detail: `${txn.ref}: ${currency} ${amt} drawn from your approved quota and credited to your ${currency} pocket.`,
        recordId: txn.ref,
      });
      toast.success("Quota draw completed", {
        description: `${currency} ${amt} moved Available -> Used and credited to ${customer.fullName}'s pocket.`,
      });
    } else {
      addHqRequest({
        type: "VIP Overdraft",
        branchId: activeBranchId,
        targetRef: customer.id,
        summary: `VIP Overdraft ${currency} ${amt} for ${customer.fullName}: ${overdraftReason.trim()}`,
        payload: {
          customerId: customer.id,
          customerName: customer.fullName,
          currency,
          amount: amt,
          reason: overdraftReason.trim(),
        },
      });
      toast.success("VIP Overdraft submitted (Pending HQ approval)", {
        description: `${currency} ${amt} for ${customer.fullName} awaits HQ approval.`,
      });
    }
    setDrawAmount("");
    setOverdraftReason("");
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>VIP Overdraft / Quota Draw</DialogTitle>
            <DialogDescription>
              Draws within approved quota complete immediately with Manager PIN (Available → Used). VIP Overdraft beyond quota or without facility requires HQ approval.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label="Request Type" htmlFor="qd-mode" required>
              <Select
                value={requestMode}
                onValueChange={(v) => {
                  const nextMode = v as "quota" | "overdraft";
                  setRequestMode(nextMode);
                  setFormError(null);
                  const list = nextMode === "quota" ? quotaCustomers : allCustomers;
                  if (list[0]) {
                    setCustomerId(list[0].id);
                    if (nextMode === "quota" && list[0].creditQuota?.[0]) {
                      setCurrency(list[0].creditQuota[0].currency);
                    }
                  }
                }}
              >
                <SelectTrigger id="qd-mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="quota">
                    Draw within approved quota
                  </SelectItem>
                  <SelectItem value="overdraft">
                    VIP Overdraft (beyond quota or no facility)
                  </SelectItem>
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              label={
                requestMode === "quota"
                  ? "Customer with Approved Facility"
                  : "Customer"
              }
              htmlFor="qd-cust"
              required
            >
              <Select
                value={customer?.id ?? ""}
                onValueChange={(id) => {
                  setCustomerId(id);
                  const next = selectableCustomers.find((c) => c.id === id);
                  if (requestMode === "quota" && next?.creditQuota?.[0]) {
                    setCurrency(next.creditQuota[0].currency);
                  }
                }}
              >
                <SelectTrigger id="qd-cust">
                  <SelectValue placeholder="Select customer..." />
                </SelectTrigger>
                <SelectContent>
                  {selectableCustomers.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.fullName} ({c.id})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            {customer?.creditQuota ? (
              <div className="space-y-2">
                {customer.creditQuota.map((q) => (
                  <div
                    key={q.currency}
                    className="rounded-md border border-border bg-muted/20 p-3 text-xs grid grid-cols-4 gap-2"
                  >
                    <div>
                      <p className="text-muted-foreground">Approved</p>
                      <MoneyDisplay value={q.approved} className="font-medium" />
                    </div>
                    <div>
                      <p className="text-muted-foreground">Used</p>
                      <MoneyDisplay value={q.used} className="font-medium" />
                    </div>
                    <div>
                      <p className="text-muted-foreground">Reserved</p>
                      <MoneyDisplay value={q.reserved} className="font-medium" />
                    </div>
                    <div>
                      <p className="text-muted-foreground">Available</p>
                      <MoneyDisplay value={q.available} className="font-semibold" />
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Currency" htmlFor="qd-ccy" required>
                <Select
                  value={currency}
                  onValueChange={(v) => setCurrency(v as CurrencyCode)}
                >
                  <SelectTrigger id="qd-ccy">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(requestMode === "quota"
                      ? (customer?.creditQuota ?? []).map((q) => q.currency)
                      : CURRENCY_CODES
                    ).map((ccy) => (
                      <SelectItem key={ccy} value={ccy}>
                        {ccy}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField
                label={
                  requestMode === "quota"
                    ? `Draw Amount (${currency})`
                    : `Overdraft Amount (${currency})`
                }
                htmlFor="qd-amt"
                required
              >
                <Input
                  id="qd-amt"
                  type="number"
                  step="0.01"
                  value={drawAmount}
                  onChange={(e) => setDrawAmount(e.target.value)}
                  placeholder="0.00"
                  className="font-mono"
                />
              </FormField>
            </div>

            {requestMode === "overdraft" ? (
              <FormField label="Overdraft Reason" htmlFor="qd-reason" required>
                <Input
                  id="qd-reason"
                  value={overdraftReason}
                  onChange={(e) => setOverdraftReason(e.target.value)}
                  placeholder="Reason for HQ VIP Overdraft approval..."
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
              <Button type="submit">
                {requestMode === "quota"
                  ? "Draw Within Quota (Manager PIN)"
                  : "Submit VIP Overdraft for HQ"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant={requestMode === "quota" ? "Manager PIN" : "Staff PIN"}
        title={
          requestMode === "quota"
            ? "Manager PIN — Authorize Quota Draw"
            : "Authorize VIP Overdraft Request"
        }
        reason={
          requestMode === "quota"
            ? "Enter Manager PIN to atomically move Available → Used and credit pocket."
            : "Enter Staff PIN to submit VIP Overdraft for HQ approval."
        }
        onVerified={handleVerified}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* M10 — Local Reversal Request                                               */
/* -------------------------------------------------------------------------- */

export function LocalReversalModal({
  open,
  onOpenChange,
  txn,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  txn: LedgerTransaction | null;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const role = useRoleStore((s) => s.role);
  const customers = useCustomersStore(
    (s) => s.customersByBranch[activeBranchId],
  );
  const creditPocket = useCustomersStore((s) => s.creditPocket);
  const debitPocket = useCustomersStore((s) => s.debitPocket);
  const postContraReversal = useLedgerStore((s) => s.postContraReversal);
  const markReversalPendingHq = useLedgerStore((s) => s.markReversalPendingHq);
  const addHqRequest = useLoansStore((s) => s.addHqRequest);

  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);

  if (!txn) return null;

  const today = getBranchTodayIso(activeBranchId);
  const txnDate = txn.createdAtLabel.slice(0, 10);
  const isSameDayLocal = txnDate === today && txn.branch === activeBranchId;

  // Availability Guard check if reversing a credit would take pocket < 0
  const checkReversalAvailability = (): string | null => {
    if (!txn.creditedCustomerId || !txn.creditedAmount) return null;
    const cust = customers.find((c) => c.id === txn.creditedCustomerId);
    if (!cust) return null;
    const avail = cust.pockets[txn.creditedAmount.currency].available;
    if (
      new Decimal(avail.amount).lt(new Decimal(txn.creditedAmount.amount))
    ) {
      return `Blocked: Reversing ${formatMoney(
        txn.creditedAmount,
      )} would take ${cust.fullName}'s pocket below zero (Available: ${formatMoney(
        avail,
      )}).`;
    }
    return null;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!reason.trim()) {
      setFormError("Mandatory reason is required.");
      return;
    }
    if (isSameDayLocal) {
      const guardErr = checkReversalAvailability();
      if (guardErr) {
        setFormError(guardErr);
        return;
      }
    }
    setPinOpen(true);
  };

  const handleVerified = () => {
    if (!isSameDayLocal) {
      markReversalPendingHq(
        activeBranchId,
        txn.id,
        reason.trim(),
        `${role} (${activeBranchId})`,
      );
      addHqRequest({
        type: "Local Reversal",
        branchId: activeBranchId,
        targetRef: txn.ref,
        summary: `Prior-day reversal of ${txn.ref}: ${reason.trim()}`,
        payload: { txnRef: txn.ref, reason: reason.trim() },
      });
      toast.info(`Reversal submitted for ${txn.ref} (Pending HQ approval)`);
    } else {
      // Restore balances
      if (txn.creditedCustomerId && txn.creditedAmount) {
        debitPocket(
          activeBranchId,
          txn.creditedCustomerId,
          txn.creditedAmount.currency,
          txn.creditedAmount.amount,
        );
      }
      if (txn.debitedCustomerId && txn.debitedAmount) {
        creditPocket(
          activeBranchId,
          txn.debitedCustomerId,
          txn.debitedAmount.currency,
          txn.debitedAmount.amount,
        );
      }
      const contra = postContraReversal(
        activeBranchId,
        txn.id,
        reason.trim(),
        `${role} (${activeBranchId})`,
      );
      toast.success(`Contra-reversal posted (${contra?.ref ?? txn.ref})`);
    }
    setReason("");
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Request Reversal — {txn.ref}</DialogTitle>
            <DialogDescription>
              {isSameDayLocal
                ? "Same-day local reversal posts an audited contra-entry and restores pocket balances."
                : "Prior-day transaction reversal is submitted with status Pending HQ approval."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label="Reversal Reason" htmlFor="m10-reason" required>
              <Input
                id="m10-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for formal contra-reversal"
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
              <Button type="submit">Confirm with Manager PIN</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="Manager PIN"
        title="Authorize Contra-Reversal"
        reason={`Enter Branch Manager PIN to reverse ${txn.ref}.`}
        onVerified={handleVerified}
      />
    </>
  );
}

/* Re-export unused icon check guard */
export { CheckCircle2, AlertCircle, PrintDialog };

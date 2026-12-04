import { useMemo, useState } from "react";
import Decimal from "decimal.js";
import { toast } from "sonner";
import {
  DocumentCapturePlaceholder,
  FormField,
  PinPrompt,
} from "@/components/sarafi";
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
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { createMoney, formatMoney } from "@/lib/money";
import { getBranchTodayIso } from "@/mock/loans";
import { MOCK_BRANCH_STAFF } from "@/mock/session";
import {
  useCashStore,
  type LoanPayableRecord,
} from "@/stores/cashStore";
import { useCustomersStore } from "@/stores/customersStore";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useRoleStore } from "@/stores/roleStore";

function isPositiveAmount(val: string): boolean {
  try {
    const d = new Decimal(val);
    return d.isFinite() && d.gt(0);
  } catch {
    return false;
  }
}

/* ============================================================================
 * M1 — Drawer-to-Safe Sweep (Dual Different Staff PIN + Manager PIN)
 * ==========================================================================*/
export function SweepModal({
  open,
  onOpenChange,
  defaultCurrency,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCurrency: CurrencyCode;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const positions = useCashStore((s) => s.positions);
  const sweepCash = useCashStore((s) => s.sweepCash);

  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const cState = positions[activeBranchId][currency];
  const [drawerId, setDrawerId] = useState(cState.drawers[0]?.id ?? "d-1");
  const [direction, setDirection] = useState<"Drawer to Safe" | "Safe to Drawer">(
    "Drawer to Safe",
  );
  const [amount, setAmount] = useState("");
  const [staff1Id, setStaff1Id] = useState(MOCK_BRANCH_STAFF[0].id);
  const [staff2Id, setStaff2Id] = useState(MOCK_BRANCH_STAFF[1].id);
  const [err, setErr] = useState<string | null>(null);

  const [pinStep, setPinStep] = useState<0 | 1 | 2 | 3>(0);

  const drawer =
    cState.drawers.find((d) => d.id === drawerId) ?? cState.drawers[0];
  const sourceBalance =
    direction === "Drawer to Safe"
      ? drawer?.amount ?? createMoney("0.00", currency)
      : cState.mainSafe;

  const staff1 =
    MOCK_BRANCH_STAFF.find((s) => s.id === staff1Id) ?? MOCK_BRANCH_STAFF[0];
  const staff2 =
    MOCK_BRANCH_STAFF.find((s) => s.id === staff2Id) ?? MOCK_BRANCH_STAFF[1];
  const manager =
    MOCK_BRANCH_STAFF.find((s) => s.role === "Branch Manager") ??
    MOCK_BRANCH_STAFF[3];

  const handleStart = () => {
    setErr(null);
    if (!drawer) {
      setErr("Select a drawer.");
      return;
    }
    if (!isPositiveAmount(amount)) {
      setErr("Enter a sweep amount greater than 0.");
      return;
    }
    if (new Decimal(amount).gt(new Decimal(sourceBalance.amount))) {
      setErr(`Exceeds source balance (${formatMoney(sourceBalance)}).`);
      return;
    }
    if (staff1Id === staff2Id) {
      setErr("Dual control requires two DIFFERENT staff members.");
      return;
    }
    setPinStep(1);
  };

  const handleManagerVerified = () => {
    if (!drawer) return;
    const res = sweepCash({
      branchId: activeBranchId,
      currency,
      drawerId: drawer.id,
      direction,
      amountStr: amount,
      staff1Name: staff1.name,
      staff2Name: staff2.name,
      managerName: manager.name,
    });
    if (!res.ok) {
      setErr(res.error);
      setPinStep(0);
      return;
    }
    toast.success(`${direction} completed (${res.movement.ref})`, {
      description: `${currency} ${new Decimal(amount).toFixed(2)}`,
    });
    setAmount("");
    setPinStep(0);
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Drawer-to-Safe Sweep</DialogTitle>
            <DialogDescription>
              Moves physical cash between Drawer and Main Safe without changing Usable Physical Cash or Logical Allocation.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Currency" htmlFor="sw-ccy" required>
                <Select
                  value={currency}
                  onValueChange={(v) => setCurrency(v as CurrencyCode)}
                >
                  <SelectTrigger id="sw-ccy">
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

              <FormField label="Direction" htmlFor="sw-dir" required>
                <Select
                  value={direction}
                  onValueChange={(v) =>
                    setDirection(v as "Drawer to Safe" | "Safe to Drawer")
                  }
                >
                  <SelectTrigger id="sw-dir">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Drawer to Safe">Drawer to Safe</SelectItem>
                    <SelectItem value="Safe to Drawer">Safe to Drawer</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Drawer" htmlFor="sw-drawer" required>
                <Select value={drawer?.id ?? ""} onValueChange={setDrawerId}>
                  <SelectTrigger id="sw-drawer">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {cState.drawers.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.tellerName} ({formatMoney(d.amount)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField
                label={`Amount (${currency})`}
                htmlFor="sw-amt"
                hint={`Source available: ${formatMoney(sourceBalance)}`}
                required
              >
                <Input
                  id="sw-amt"
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="font-mono"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="First Staff Member" htmlFor="sw-staff1" required>
                <Select value={staff1Id} onValueChange={setStaff1Id}>
                  <SelectTrigger id="sw-staff1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MOCK_BRANCH_STAFF.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} ({s.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Second Staff Member (Different)" htmlFor="sw-staff2" required>
                <Select value={staff2Id} onValueChange={setStaff2Id}>
                  <SelectTrigger id="sw-staff2">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MOCK_BRANCH_STAFF.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} ({s.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </div>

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
            <Button type="button" onClick={handleStart}>
              Start Dual Staff + Manager PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinStep === 1}
        onOpenChange={(o) => !o && setPinStep(0)}
        variant="Staff PIN"
        title={`First Staff PIN — ${staff1.name}`}
        reason={`Confirm ${direction} of ${currency} ${amount || "0.00"}.`}
        onVerified={() => setPinStep(2)}
      />

      <PinPrompt
        open={pinStep === 2}
        onOpenChange={(o) => !o && setPinStep(0)}
        variant="Staff PIN"
        title={`Second Staff PIN — ${staff2.name}`}
        reason={`Second independent staff verification (must differ from ${staff1.name}).`}
        onVerified={() => setPinStep(3)}
      />

      <PinPrompt
        open={pinStep === 3}
        onOpenChange={(o) => !o && setPinStep(0)}
        variant="Manager PIN"
        title={`Manager PIN — ${manager.name}`}
        reason="Final Manager authorization for Vault Sweep."
        onVerified={handleManagerVerified}
      />
    </>
  );
}

/* ============================================================================
 * M2 — Vault-to-Bank / CIT (Case 31)
 * ==========================================================================*/
type V2bMode = "deposit" | "cit_dispatch" | "cit_confirm";

export function VaultToBankCitModal({
  open,
  onOpenChange,
  defaultCurrency,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCurrency: CurrencyCode;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const role = useRoleStore((s) => s.role);
  const positions = useCashStore((s) => s.positions);
  const vaultToBankDeposit = useCashStore((s) => s.vaultToBankDeposit);
  const dispatchCit = useCashStore((s) => s.dispatchCit);
  const confirmCitToBank = useCashStore((s) => s.confirmCitToBank);

  const [mode, setMode] = useState<V2bMode>("deposit");
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const cState = positions[activeBranchId][currency];
  const openCits = cState.cit.filter((c) => c.status === "In Transit");

  const [bankId, setBankId] = useState(cState.bankAccounts[0]?.id ?? "b-1");
  const [citId, setCitId] = useState(openCits[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);

  const chosenBank =
    cState.bankAccounts.find((b) => b.id === bankId) ?? cState.bankAccounts[0];
  const chosenCit = openCits.find((c) => c.id === citId) ?? openCits[0];

  const handleSubmit = () => {
    setErr(null);
    if (mode === "cit_confirm") {
      if (!chosenCit) {
        setErr(`No open CIT items in ${currency}.`);
        return;
      }
      if (!chosenBank) {
        setErr("Select destination bank account.");
        return;
      }
    } else {
      if (!isPositiveAmount(amount)) {
        setErr("Enter an amount greater than 0.");
        return;
      }
      if (new Decimal(amount).gt(new Decimal(cState.mainSafe.amount))) {
        setErr(`Exceeds Main Safe balance (${formatMoney(cState.mainSafe)}).`);
        return;
      }
      if (mode === "deposit" && !chosenBank) {
        setErr("Select destination bank account.");
        return;
      }
    }
    setPinOpen(true);
  };

  const finalize = () => {
    const actor = `${role} (${activeBranchId})`;
    if (mode === "deposit" && chosenBank) {
      const res = vaultToBankDeposit({
        branchId: activeBranchId,
        currency,
        bankAccountId: chosenBank.id,
        amountStr: amount,
        staff: actor,
      });
      if (!res.ok) {
        setErr(res.error);
        return;
      }
      toast.success(`Deposited to ${chosenBank.accountName}`);
    } else if (mode === "cit_dispatch") {
      const res = dispatchCit({
        branchId: activeBranchId,
        currency,
        amountStr: amount,
        staff: actor,
      });
      if (!res.ok) {
        setErr(res.error);
        return;
      }
      toast.success(`CIT dispatched (${res.cit.ref})`);
    } else if (mode === "cit_confirm" && chosenCit && chosenBank) {
      const res = confirmCitToBank({
        branchId: activeBranchId,
        currency,
        citId: chosenCit.id,
        bankAccountId: chosenBank.id,
        staff: actor,
      });
      if (!res.ok) {
        setErr(res.error);
        return;
      }
      toast.success(`CIT ${chosenCit.ref} confirmed into ${chosenBank.accountName}`);
    }
    setAmount("");
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Vault-to-Bank / CIT (Case 31)</DialogTitle>
            <DialogDescription>
              Deposit Safe cash to a branch-owned bank account, dispatch CIT, or confirm CIT delivered to bank.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            <FormField label="Operation" htmlFor="v2b-mode" required>
              <Select
                value={mode}
                onValueChange={(v) => {
                  setErr(null);
                  setMode(v as V2bMode);
                }}
              >
                <SelectTrigger id="v2b-mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="deposit">
                    Deposit Safe cash to a branch-owned bank account
                  </SelectItem>
                  <SelectItem value="cit_dispatch">Dispatch to CIT</SelectItem>
                  <SelectItem value="cit_confirm">
                    Confirm CIT delivered to bank
                  </SelectItem>
                </SelectContent>
              </Select>
            </FormField>

            <FormField label="Currency" htmlFor="v2b-ccy" required>
              <Select
                value={currency}
                onValueChange={(v) => setCurrency(v as CurrencyCode)}
              >
                <SelectTrigger id="v2b-ccy">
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

            {mode === "cit_confirm" ? (
              <FormField label="Open CIT Item" htmlFor="v2b-cit" required>
                <Select value={chosenCit?.id ?? ""} onValueChange={setCitId}>
                  <SelectTrigger id="v2b-cit">
                    <SelectValue placeholder="No open CIT items" />
                  </SelectTrigger>
                  <SelectContent>
                    {openCits.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.ref} — {formatMoney(c.amount)} ({c.status})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            ) : (
              <FormField
                label={`Amount (${currency})`}
                htmlFor="v2b-amt"
                hint={`Main Safe available: ${formatMoney(cState.mainSafe)}`}
                required
              >
                <Input
                  id="v2b-amt"
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="font-mono"
                />
              </FormField>
            )}

            {mode === "deposit" || mode === "cit_confirm" ? (
              <FormField
                label={`Branch-Owned Bank Account (${currency})`}
                htmlFor="v2b-bank"
                required
              >
                <Select
                  value={chosenBank?.id ?? ""}
                  onValueChange={setBankId}
                >
                  <SelectTrigger id="v2b-bank">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {cState.bankAccounts.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.accountName} ({formatMoney(b.usableBankBalance)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            ) : null}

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
              Confirm (Manager PIN)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="Manager PIN"
        title="Authorize Vault-to-Bank / CIT"
        reason="Manager PIN required for vault cash movement or CIT confirmation."
        onVerified={finalize}
      />
    </>
  );
}

/* ============================================================================
 * M3 — Damaged Note Special Purchase / Mixed Bundle (Case 13)
 * ==========================================================================*/
export function DamagedPurchaseModal({
  open,
  onOpenChange,
  defaultCurrency,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCurrency: CurrencyCode;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const role = useRoleStore((s) => s.role);
  const customers = useCustomersStore(
    (s) => s.customersByBranch[activeBranchId],
  );
  const creditPocket = useCustomersStore((s) => s.creditPocket);
  const applyPostings = useCashStore((s) => s.applyPostings);
  const addMovement = useCashStore((s) => s.addMovement);

  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "walkin");
  const [faceValue, setFaceValue] = useState("");
  const [agreedPrice, setAgreedPrice] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [notes, setNotes] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);

  const selectedCustomer = customers.find((c) => c.id === customerId);

  const handleSubmit = () => {
    setErr(null);
    if (!isPositiveAmount(faceValue) || !isPositiveAmount(agreedPrice)) {
      setErr("Face value and agreed price must be greater than 0.");
      return;
    }
    if (new Decimal(agreedPrice).gt(new Decimal(faceValue))) {
      setErr("Agreed price cannot exceed face value.");
      return;
    }
    setPinOpen(true);
  };

  const finalize = () => {
    const faceStr = new Decimal(faceValue).toFixed(2);
    const priceStr = new Decimal(agreedPrice).toFixed(2);
    const actor = `${role} (${activeBranchId})`;

    // Damaged value goes to Damaged bucket only (excluded from Usable Physical Cash)
    const postings = [
      {
        location: {
          kind: "damaged_bucket" as const,
          noteCondition: "Damaged" as const,
          carryingValue: priceStr,
          notes: `${quantity} note(s) · ${notes.trim() || "Damaged Note Special Purchase"}`,
        },
        currency,
        delta: faceStr,
        source: (selectedCustomer ? 2 : 1) as 1 | 2,
      },
    ];

    // Walk-in cash payout from drawer; Katha customer credited to pocket
    if (!selectedCustomer) {
      const res = applyPostings(activeBranchId, [
        ...postings,
        {
          location: { kind: "usable_cash_out" },
          currency,
          delta: `-${priceStr}`,
          source: 1,
        },
      ]);
      if (!res.ok) {
        setErr(res.error);
        return;
      }
    } else {
      applyPostings(activeBranchId, postings);
      creditPocket(activeBranchId, selectedCustomer.id, currency, priceStr);
    }

    addMovement({
      branch: activeBranchId,
      currency,
      type: "Damaged Note Purchase",
      fromLocation: selectedCustomer
        ? selectedCustomer.fullName
        : "Walk-In Counter",
      toLocation: "Damaged / Restricted Bucket",
      amount: createMoney(faceStr, currency),
      sourceTag: selectedCustomer ? "Source 2 (Katha)" : "Source 1 (Cash)",
      staff: actor,
      status: "Completed",
      detail: `Face: ${currency} ${faceStr} · Agreed Price: ${currency} ${priceStr} · Qty: ${quantity}`,
    });

    toast.success("Damaged note purchase recorded", {
      description: `Quarantined ${currency} ${faceStr} in Damaged bucket.`,
    });
    setFaceValue("");
    setAgreedPrice("");
    setNotes("");
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Damaged Note Special Purchase (Case 13)</DialogTitle>
            <DialogDescription>
              Quarantines damaged notes in the Damaged Bucket (non-usable). Zero gain is booked at receipt.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Settlement Party" htmlFor="dmg-cust" required>
                <Select value={customerId} onValueChange={setCustomerId}>
                  <SelectTrigger id="dmg-cust">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.fullName} (Credit Katha)
                      </SelectItem>
                    ))}
                    <SelectItem value="walkin">
                      Walk-In Settlement (Pay Cash)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Currency" htmlFor="dmg-ccy" required>
                <Select
                  value={currency}
                  onValueChange={(v) => setCurrency(v as CurrencyCode)}
                >
                  <SelectTrigger id="dmg-ccy">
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <FormField label={`Face Value (${currency})`} htmlFor="dmg-face" required>
                <Input
                  id="dmg-face"
                  type="number"
                  step="0.01"
                  value={faceValue}
                  onChange={(e) => setFaceValue(e.target.value)}
                  className="font-mono"
                />
              </FormField>
              <FormField label={`Agreed Price (${currency})`} htmlFor="dmg-price" required>
                <Input
                  id="dmg-price"
                  type="number"
                  step="0.01"
                  value={agreedPrice}
                  onChange={(e) => setAgreedPrice(e.target.value)}
                  className="font-mono"
                />
              </FormField>
              <FormField label="Note Quantity" htmlFor="dmg-qty" required>
                <Input
                  id="dmg-qty"
                  type="number"
                  min="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="font-mono"
                />
              </FormField>
            </div>

            <DocumentCapturePlaceholder label="Damaged Note Photo" />

            <FormField label="Condition Notes" htmlFor="dmg-notes">
              <Textarea
                id="dmg-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Describe tear / stain condition..."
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
              Authorize Purchase (Manager PIN)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="Manager PIN"
        title="Authorize Damaged Note Purchase"
        reason="Manager PIN required for damaged note special purchase."
        onVerified={finalize}
      />
    </>
  );
}

/* ============================================================================
 * M4 — Counterfeit Confiscation (Case 14)
 * ==========================================================================*/
export function CounterfeitConfiscationModal({
  open,
  onOpenChange,
  defaultCurrency,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCurrency: CurrencyCode;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const role = useRoleStore((s) => s.role);
  const recordCounterfeit = useCashStore((s) => s.recordCounterfeit);

  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [faceValue, setFaceValue] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [reason, setReason] = useState("");
  const [photoCaptured, setPhotoCaptured] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);

  const handleSubmit = () => {
    setErr(null);
    if (!serialNumber.trim()) {
      setErr("Serial number is required.");
      return;
    }
    if (!isPositiveAmount(faceValue)) {
      setErr("Face value must be greater than 0.");
      return;
    }
    if (!photoCaptured) {
      setErr("Capture or upload a counterfeit note photo first.");
      return;
    }
    setPinOpen(true);
  };

  const finalize = () => {
    recordCounterfeit({
      branchId: activeBranchId,
      currency,
      faceValueStr: faceValue,
      serialNumber: serialNumber.trim(),
      notes: reason.trim() || "Suspected counterfeit note confiscated",
      staff: `${role} (${activeBranchId})`,
    });
    toast.warning(`Counterfeit quarantined (Serial: ${serialNumber.trim()})`);
    setFaceValue("");
    setSerialNumber("");
    setReason("");
    setPhotoCaptured(false);
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Counterfeit Confiscation (Case 14)</DialogTitle>
            <DialogDescription>
              Quarantines confiscated counterfeit notes with serial number. Zero impact on Usable Physical Cash or customer balances.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Currency" htmlFor="cf-ccy" required>
                <Select
                  value={currency}
                  onValueChange={(v) => setCurrency(v as CurrencyCode)}
                >
                  <SelectTrigger id="cf-ccy">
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

              <FormField label={`Face Value (${currency})`} htmlFor="cf-face" required>
                <Input
                  id="cf-face"
                  type="number"
                  step="0.01"
                  value={faceValue}
                  onChange={(e) => setFaceValue(e.target.value)}
                  className="font-mono"
                />
              </FormField>
            </div>

            <FormField label="Serial Number" htmlFor="cf-serial" required>
              <Input
                id="cf-serial"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                placeholder="e.g. AB1234567"
                className="font-mono"
              />
            </FormField>

            <DocumentCapturePlaceholder
              label={
                photoCaptured
                  ? "Counterfeit Photo (Captured)"
                  : "Counterfeit Note Photo (Required)"
              }
              onCaptured={() => setPhotoCaptured(true)}
            />

            <FormField label="Confiscation Reason" htmlFor="cf-reason">
              <Textarea
                id="cf-reason"
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="UV / watermark mismatch details..."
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
              Quarantine Note (Manager PIN)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="Manager PIN"
        title="Authorize Counterfeit Confiscation"
        reason="Manager PIN required to quarantine counterfeit evidence."
        onVerified={finalize}
      />
    </>
  );
}

/* ============================================================================
 * M5 — Record Loan Payable (Case 43 — Source 3, Pending HQ approval)
 * ==========================================================================*/
export function RecordLoanPayableModal({
  open,
  onOpenChange,
  defaultCurrency,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCurrency: CurrencyCode;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const role = useRoleStore((s) => s.role);
  const positions = useCashStore((s) => s.positions);
  const createLoanPayableRequest = useCashStore(
    (s) => s.createLoanPayableRequest,
  );
  const customers = useCustomersStore(
    (s) => s.customersByBranch[activeBranchId],
  );

  const [lenderMode, setLenderMode] = useState<"customer" | "external">(
    "customer",
  );
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [externalLender, setExternalLender] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState(() => getBranchTodayIso(activeBranchId));
  const [receivingLoc, setReceivingLoc] = useState("main_safe");
  const [err, setErr] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);

  const cState = positions[activeBranchId][currency];
  const lenderName =
    lenderMode === "customer"
      ? customers.find((c) => c.id === customerId)?.fullName ?? ""
      : externalLender.trim();

  const handleSubmit = () => {
    setErr(null);
    if (!lenderName) {
      setErr("Lender name is required.");
      return;
    }
    if (!isPositiveAmount(amount)) {
      setErr("Enter a loan amount greater than 0.");
      return;
    }
    if (!dueDate) {
      setErr("Due date is required.");
      return;
    }
    setPinOpen(true);
  };

  const finalize = () => {
    const isBank = receivingLoc.startsWith("bank:");
    const bankId = isBank ? receivingLoc.slice(5) : undefined;
    const bankName = isBank
      ? cState.bankAccounts.find((b) => b.id === bankId)?.accountName ??
        "Branch Bank Account"
      : "Main Safe";

    const created = createLoanPayableRequest({
      branchId: activeBranchId,
      lender: lenderName,
      currency,
      amountStr: amount,
      dueDate,
      receivingLocationKind: isBank ? "bank" : "main_safe",
      receivingLocationId: bankId,
      receivingLocationLabel: bankName,
      staff: `${role} (${activeBranchId})`,
    });

    toast.info(`Loan Payable ${created.ref} submitted`, {
      description: "Status: Pending HQ approval (Katha pocket untouched).",
    });
    setAmount("");
    setExternalLender("");
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Record Loan Payable (Source 3 — Case 43)</DialogTitle>
            <DialogDescription>
              Submits business borrowing for HQ approval. Lender&apos;s Katha pocket is never touched.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            <FormField label="Lender Type" htmlFor="lp-lender-type" required>
              <Select
                value={lenderMode}
                onValueChange={(v) =>
                  setLenderMode(v as "customer" | "external")
                }
              >
                <SelectTrigger id="lp-lender-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="customer">Registered Customer</SelectItem>
                  <SelectItem value="external">External Lender</SelectItem>
                </SelectContent>
              </Select>
            </FormField>

            {lenderMode === "customer" ? (
              <FormField label="Select Customer Lender" htmlFor="lp-cust" required>
                <Select value={customerId} onValueChange={setCustomerId}>
                  <SelectTrigger id="lp-cust">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.fullName} ({c.id})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            ) : (
              <FormField label="External Lender Name" htmlFor="lp-ext" required>
                <Input
                  id="lp-ext"
                  value={externalLender}
                  onChange={(e) => setExternalLender(e.target.value)}
                />
              </FormField>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Currency" htmlFor="lp-ccy" required>
                <Select
                  value={currency}
                  onValueChange={(v) => {
                    setCurrency(v as CurrencyCode);
                    setReceivingLoc("main_safe");
                  }}
                >
                  <SelectTrigger id="lp-ccy">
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

              <FormField label={`Amount (${currency})`} htmlFor="lp-amt" required>
                <Input
                  id="lp-amt"
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="font-mono"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Due Date" htmlFor="lp-due" required>
                <Input
                  id="lp-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="font-mono"
                />
              </FormField>

              <FormField label="Receiving Location" htmlFor="lp-loc" required>
                <Select value={receivingLoc} onValueChange={setReceivingLoc}>
                  <SelectTrigger id="lp-loc">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="main_safe">Main Safe ({currency})</SelectItem>
                    {cState.bankAccounts.map((b) => (
                      <SelectItem key={b.id} value={`bank:${b.id}`}>
                        {b.accountName} ({currency})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </div>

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
              Submit for HQ Approval (Manager PIN)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="Manager PIN"
        title="Authorize Loan Payable Submission"
        reason="Manager PIN required before submitting Loan Payable to HQ."
        onVerified={finalize}
      />
    </>
  );
}

/* ============================================================================
 * M6 — Repay Loan Payable (Source 3 — Case 43)
 * ==========================================================================*/
export function RepayLoanPayableModal({
  loanPayable,
  onClose,
}: {
  loanPayable: LoanPayableRecord | null;
  onClose: () => void;
}) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const role = useRoleStore((s) => s.role);
  const positions = useCashStore((s) => s.positions);
  const repayLoanPayable = useCashStore((s) => s.repayLoanPayable);

  const [amount, setAmount] = useState(
    loanPayable?.outstandingAmount.amount ?? "",
  );
  const [payingLoc, setPayingLoc] = useState("main_safe");
  const [err, setErr] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);

  const cState = loanPayable
    ? positions[activeBranchId][loanPayable.currency]
    : null;

  const availableInLoc = useMemo(() => {
    if (!cState || !loanPayable) return createMoney("0.00", "AED");
    if (payingLoc === "main_safe") return cState.mainSafe;
    const bankId = payingLoc.slice(5);
    return (
      cState.bankAccounts.find((b) => b.id === bankId)?.usableBankBalance ??
      createMoney("0.00", loanPayable.currency)
    );
  }, [cState, loanPayable, payingLoc]);

  if (!loanPayable || !cState) return null;

  const handleSubmit = () => {
    setErr(null);
    if (!isPositiveAmount(amount)) {
      setErr("Enter a repayment amount greater than 0.");
      return;
    }
    if (
      new Decimal(amount).gt(new Decimal(loanPayable.outstandingAmount.amount))
    ) {
      setErr(
        `Exceeds outstanding balance (${formatMoney(
          loanPayable.outstandingAmount,
        )}).`,
      );
      return;
    }
    if (new Decimal(amount).gt(new Decimal(availableInLoc.amount))) {
      setErr(
        `Exceeds selected location balance (${formatMoney(availableInLoc)}).`,
      );
      return;
    }
    setPinOpen(true);
  };

  const finalize = () => {
    const isBank = payingLoc.startsWith("bank:");
    const bankId = isBank ? payingLoc.slice(5) : undefined;
    const label = isBank
      ? cState.bankAccounts.find((b) => b.id === bankId)?.accountName ??
        "Branch Bank Account"
      : "Main Safe";

    const res = repayLoanPayable({
      id: loanPayable.id,
      amountStr: amount,
      payingLocationKind: isBank ? "bank" : "main_safe",
      payingBankAccountId: bankId,
      payingLocationLabel: label,
      staff: `${role} (${activeBranchId})`,
    });
    if (!res.ok) {
      setErr(res.error);
      return;
    }
    toast.success(`Loan Payable ${loanPayable.ref} updated (${res.record.status})`);
    onClose();
  };

  return (
    <>
      <Dialog open={Boolean(loanPayable)} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Repay Loan Payable — {loanPayable.ref}</DialogTitle>
            <DialogDescription>
              Lender: {loanPayable.lender} · Outstanding:{" "}
              {formatMoney(loanPayable.outstandingAmount)}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            <FormField
              label={`Repayment Amount (${loanPayable.currency})`}
              htmlFor="rep-lp-amt"
              hint={`Outstanding: ${formatMoney(loanPayable.outstandingAmount)}`}
              required
            >
              <Input
                id="rep-lp-amt"
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="font-mono"
              />
            </FormField>

            <FormField
              label="Paying Location"
              htmlFor="rep-lp-loc"
              hint={`Available: ${formatMoney(availableInLoc)}`}
              required
            >
              <Select value={payingLoc} onValueChange={setPayingLoc}>
                <SelectTrigger id="rep-lp-loc">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="main_safe">
                    Main Safe ({formatMoney(cState.mainSafe)})
                  </SelectItem>
                  {cState.bankAccounts.map((b) => (
                    <SelectItem key={b.id} value={`bank:${b.id}`}>
                      {b.accountName} ({formatMoney(b.usableBankBalance)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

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
            <Button type="button" onClick={handleSubmit}>
              Confirm Repayment (Manager PIN)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="Manager PIN"
        title="Authorize Loan Payable Repayment"
        reason="Manager PIN required to repay Source 3 Loan Payable."
        onVerified={finalize}
      />
    </>
  );
}

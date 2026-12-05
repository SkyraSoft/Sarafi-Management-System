import { useEffect, useMemo, useState } from "react";
import Decimal from "decimal.js";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { BRANCH_IDS, BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import {
  EXPENSE_CATEGORY_LIST,
  MAJOR_EXPENSE_THRESHOLD,
  type ExpenseCategory,
  type ExpenseSourceType,
} from "@/mock/expenses";
import { useCashStore } from "@/stores/cashStore";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useExpensesStore } from "@/stores/expensesStore";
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
import { DocumentCapturePlaceholder } from "./DocumentCapturePlaceholder";
import { FormField } from "./FormField";
import { PinPrompt } from "./PinPrompt";

export interface RecordExpenseModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  allowBranchSelection?: boolean;
  actorTag?: string;
}

interface SourceOption {
  value: string;
  sourceType: ExpenseSourceType;
  sourceId: string;
  sourceLabel: string;
  displayLabel: string;
}

export function RecordExpenseModal({
  open,
  onOpenChange,
  allowBranchSelection = false,
  actorTag,
}: RecordExpenseModalProps) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const [selectedBranchId, setSelectedBranchId] = useState<BranchId>(activeBranchId);
  const effectiveBranchId = allowBranchSelection ? selectedBranchId : activeBranchId;
  const role = useRoleStore((s) => s.role);
  const branch = BRANCH_REGISTRY[effectiveBranchId];
  const recordExpense = useExpensesStore((s) => s.recordExpense);

  const [category, setCategory] = useState<ExpenseCategory>("Utilities");
  const [description, setDescription] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>(branch.primaryCurrency);
  const [amountStr, setAmountStr] = useState("");
  const [sourceKey, setSourceKey] = useState("drawer:d-1");
  const [receiptUploaded, setReceiptUploaded] = useState(false);
  const [receiptFileName, setReceiptFileName] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);

  const cashPos = useCashStore(
    (s) => s.positions[effectiveBranchId][currency],
  );

  const sourceOptions = useMemo<SourceOption[]>(() => {
    const opts: SourceOption[] = [];
    for (const d of cashPos.drawers) {
      opts.push({
        value: `drawer:${d.id}`,
        sourceType: "drawer",
        sourceId: d.id,
        sourceLabel: d.tellerName,
        displayLabel: `${d.tellerName} (${currency} ${d.amount.amount})`,
      });
    }
    opts.push({
      value: "main_safe:main_safe",
      sourceType: "main_safe",
      sourceId: "main_safe",
      sourceLabel: "Main Vault Safe",
      displayLabel: `Main Vault Safe (${currency} ${cashPos.mainSafe.amount})`,
    });
    for (const b of cashPos.bankAccounts) {
      opts.push({
        value: `bank:${b.id}`,
        sourceType: "bank",
        sourceId: b.id,
        sourceLabel: b.accountName,
        displayLabel: `${b.accountName} (${currency} ${b.usableBankBalance.amount})`,
      });
    }
    return opts;
  }, [cashPos, currency]);

  useEffect(() => {
    if (open) {
      setCurrency(branch.primaryCurrency);
      setCategory("Utilities");
      setDescription("");
      setAmountStr("");
      setReceiptUploaded(false);
      setReceiptFileName(undefined);
      setFormError(null);
      setPinOpen(false);
    }
  }, [open, branch.primaryCurrency]);

  useEffect(() => {
    if (!sourceOptions.some((o) => o.value === sourceKey) && sourceOptions[0]) {
      setSourceKey(sourceOptions[0].value);
    }
  }, [sourceOptions, sourceKey]);

  const parsedAmount = useMemo(() => {
    try {
      if (!amountStr.trim()) return null;
      const d = new Decimal(amountStr);
      return d.isFinite() ? d : null;
    } catch {
      return null;
    }
  }, [amountStr]);

  const threshold = MAJOR_EXPENSE_THRESHOLD[currency];
  const isMajor =
    parsedAmount !== null && parsedAmount.gt(new Decimal(threshold));

  const selectedSource =
    sourceOptions.find((o) => o.value === sourceKey) ?? sourceOptions[0];

  const handleContinue = () => {
    if (!description.trim()) {
      setFormError("Description is required.");
      return;
    }
    if (!parsedAmount || parsedAmount.lte(0)) {
      setFormError("Enter a valid positive amount.");
      return;
    }
    if (!selectedSource) {
      setFormError("Select a cash or bank source.");
      return;
    }
    setFormError(null);
    setPinOpen(true);
  };

  const handleVerified = () => {
    if (!selectedSource) return;
    const res = recordExpense({
      branchId: effectiveBranchId,
      category,
      description,
      currency,
      amountStr,
      sourceType: selectedSource.sourceType,
      sourceId: selectedSource.sourceId,
      sourceLabel: selectedSource.sourceLabel,
      recordedBy: actorTag ?? role,
      receiptUploaded,
      receiptFileName,
    });
    if (!res.ok) {
      setFormError(res.error);
      toast.error("Unable to record expense", { description: res.error });
      return;
    }
    if (res.record.status === "Pending HQ approval") {
      toast.warning("Major expense escalated to HQ", {
        description: `${res.record.id} (${currency} ${res.record.amount.amount}) is Pending HQ approval. No cash or bank balance was deducted.`,
      });
    } else {
      toast.success("Branch expense recorded", {
        description: `${res.record.id}: ${currency} ${res.record.amount.amount} deducted from ${selectedSource.sourceLabel}.`,
      });
    }
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Record Branch Expense / Bank Fee</DialogTitle>
            <DialogDescription>
              Log a branch operating expense or bank charge in {branch.label}.
              Routine expenses deduct immediately; major expenses above{" "}
              {currency} {threshold} require HQ approval first.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-1">
            {allowBranchSelection ? (
              <FormField label="Acting Location" required>
                <Select
                  value={effectiveBranchId}
                  onValueChange={(v) => setSelectedBranchId(v as BranchId)}
                >
                  <SelectTrigger aria-label="Acting location">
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Category" required>
                <Select
                  value={category}
                  onValueChange={(v) => setCategory(v as ExpenseCategory)}
                >
                  <SelectTrigger aria-label="Expense category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPENSE_CATEGORY_LIST.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Currency" required>
                <Select
                  value={currency}
                  onValueChange={(v) => setCurrency(v as CurrencyCode)}
                >
                  <SelectTrigger aria-label="Expense currency">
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

            <FormField label="Amount" required>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                aria-label="Expense amount"
              />
            </FormField>

            {isMajor ? (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    Major Expense — Escalates to Pending HQ approval
                  </p>
                  <p className="mt-0.5 text-amber-800">
                    Exceeds routine branch limit ({currency} {threshold}). No
                    cash or bank balance will be deducted until HQ approves.
                  </p>
                </div>
              </div>
            ) : null}

            <FormField label="Paid From (Cash Drawer / Vault / Bank)" required>
              <Select value={sourceKey} onValueChange={setSourceKey}>
                <SelectTrigger aria-label="Expense source">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sourceOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.displayLabel}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField label="Description" required>
              <Input
                placeholder="e.g., Monthly electricity bill or bank transfer fee"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                aria-label="Expense description"
              />
            </FormField>

            <div className="space-y-2">
              <DocumentCapturePlaceholder
                label="Bill / Receipt Upload (Optional)"
                hint="Capture or attach vendor bill / bank fee advice."
                onCaptured={(method) => {
                  setReceiptUploaded(true);
                  setReceiptFileName(`bill-${method.toLowerCase()}.jpg`);
                }}
              />
              {receiptUploaded ? (
                <div className="flex items-center gap-1.5 text-xs text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Attached: {receiptFileName}</span>
                </div>
              ) : null}
            </div>

            {formError ? (
              <p className="text-xs font-medium text-red-600">{formError}</p>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={handleContinue}>
              {isMajor ? "Submit for HQ Approval" : "Record Expense"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="Manager PIN"
        title="Manager PIN Required"
        reason={`Confirm ${category} expense of ${currency} ${amountStr || "0.00"} from ${selectedSource?.sourceLabel ?? "branch source"}.`}
        onVerified={handleVerified}
      />
    </>
  );
}

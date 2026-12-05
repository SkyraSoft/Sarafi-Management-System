import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import Decimal from "decimal.js";
import { ArrowRightLeft, FileText, Printer } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorState,
  FormField,
  MoneyDisplay,
  PageHeader,
  PinPrompt,
  PrintSheet,
  SectionCard,
  StatusPill,
} from "@/components/sarafi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  BRANCH_IDS,
  BRANCH_REGISTRY,
  type BranchId,
} from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { createMoney } from "@/lib/money";
import type { LedgerTransaction } from "@/mock/ledgers";
import { findCustomerGloballyById } from "@/stores/customerAuthStore";
import { useCustomersStore } from "@/stores/customersStore";
import { useHqRoleStore } from "@/stores/hqRoleStore";
import { useLedgerStore } from "@/stores/ledgerStore";

export function AdminPeerTransferPage() {
  const [searchParams] = useSearchParams();
  const isEmptyParam = searchParams.get("empty") === "1";
  const isErrorParam = searchParams.get("error") === "1";

  const role = useHqRoleStore((s) => s.role);
  const locationFilter = useHqRoleStore((s) => s.locationFilter);

  const customersByBranch = useCustomersStore((s) => s.customersByBranch);
  const debitPocket = useCustomersStore((s) => s.debitPocket);
  const creditPocket = useCustomersStore((s) => s.creditPocket);

  const transactionsByBranch = useLedgerStore((s) => s.transactionsByBranch);
  const addTransaction = useLedgerStore((s) => s.addTransaction);

  const [loading, setLoading] = useState(true);
  const [actingBranch, setActingBranch] = useState<BranchId>("UAE");

  const branchCustomers = useMemo(
    () => customersByBranch[actingBranch] ?? [],
    [customersByBranch, actingBranch],
  );

  const [senderId, setSenderId] = useState(branchCustomers[0]?.id ?? "");
  const [receiverId, setReceiverId] = useState(branchCustomers[1]?.id ?? "");
  const [currency, setCurrency] = useState<CurrencyCode>("AED");
  const [amountStr, setAmountStr] = useState("");
  const [narration, setNarration] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [voucherTxn, setVoucherTxn] = useState<LedgerTransaction | null>(null);

  useEffect(() => {
    if (locationFilter !== "All Locations") {
      setActingBranch(locationFilter);
    }
  }, [locationFilter]);

  useEffect(() => {
    const list = customersByBranch[actingBranch] ?? [];
    setSenderId(list[0]?.id ?? "");
    setReceiverId(list[1]?.id ?? list[0]?.id ?? "");
  }, [actingBranch, customersByBranch]);

  useEffect(() => {
    if (isEmptyParam || isErrorParam) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 380);
    return () => clearTimeout(t);
  }, [isEmptyParam, isErrorParam]);

  const recentTransfers = useMemo(() => {
    if (isEmptyParam) return [];
    const list: LedgerTransaction[] = [];
    const branches =
      locationFilter === "All Locations" ? BRANCH_IDS : [locationFilter];
    for (const bId of branches) {
      for (const t of transactionsByBranch[bId] ?? []) {
        if (t.type === "Katha-to-Katha Transfer") {
          list.push(t);
        }
      }
    }
    return list.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [transactionsByBranch, locationFilter, isEmptyParam]);

  const sender = findCustomerGloballyById(senderId);
  const receiver = findCustomerGloballyById(receiverId);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!sender || !receiver) {
      setFormError("Select both sender and receiver.");
      return;
    }
    if (sender.id === receiver.id) {
      setFormError("Sender and receiver must be different customers.");
      return;
    }
    let amt: Decimal;
    try {
      amt = new Decimal(amountStr);
    } catch {
      setFormError("Enter a valid positive amount.");
      return;
    }
    if (!amt.isFinite() || amt.lte(0)) {
      setFormError("Enter a valid positive amount.");
      return;
    }
    const avail = new Decimal(sender.pockets[currency].available.amount);
    if (amt.gt(avail)) {
      setFormError(
        `Insufficient ${currency} pocket balance (${avail.toFixed(2)} available).`,
      );
      return;
    }
    setFormError(null);
    setConfirmOpen(true);
  };

  const handleExecuteTransfer = () => {
    if (!sender || !receiver) return;
    const fixedAmt = new Decimal(amountStr).toFixed(2);
    debitPocket(actingBranch, sender.id, currency, fixedAmt);
    creditPocket(actingBranch, receiver.id, currency, fixedAmt);

    const txn = addTransaction(actingBranch, {
      type: "Katha-to-Katha Transfer",
      branch: actingBranch,
      noteCondition: "Normal",
      createdBy: `HQ Admin (${role})`,
      customerId: sender.id,
      customerName: sender.fullName,
      receiverCustomerId: receiver.id,
      receiverCustomerName: receiver.fullName,
      debitedCustomerId: sender.id,
      creditedCustomerId: receiver.id,
      primaryAmount: createMoney(fixedAmt, currency),
      narration:
        narration.trim() ||
        `HQ-assisted Katha-to-Katha transfer: ${sender.fullName} -> ${receiver.fullName}`,
    });

    toast.success("Katha-to-Katha transfer completed", {
      description: `${txn.ref}: ${currency} ${fixedAmt} (${sender.fullName} -> ${receiver.fullName})`,
    });
    setAmountStr("");
    setNarration("");
    setVoucherTxn(txn);
  };

  if (isErrorParam) {
    return (
      <ErrorState
        title="Unable to load Katha-to-Katha Peer Desk"
        description="Simulated error state (?error=1)."
        onRetry={() => window.location.assign("/admin/ledgers/peer-transfer")}
      />
    );
  }

  const columns: ColumnDef<LedgerTransaction, unknown>[] = [
    {
      accessorKey: "createdAtLabel",
      header: "Time",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {row.original.createdAtLabel}
        </span>
      ),
    },
    {
      accessorKey: "ref",
      header: "Ref",
      cell: ({ row }) => (
        <span className="font-mono text-xs font-medium">{row.original.ref}</span>
      ),
    },
    {
      accessorKey: "branch",
      header: "Acting Branch",
      cell: ({ row }) => (
        <Badge variant="outline" className="text-xs font-normal">
          {row.original.branch}
        </Badge>
      ),
    },
    {
      id: "parties",
      header: "Sender -> Receiver",
      cell: ({ row }) => (
        <span className="text-xs">
          {row.original.customerName} -&gt; {row.original.receiverCustomerName}
        </span>
      ),
    },
    {
      id: "amount",
      header: () => <span className="block text-right">Amount</span>,
      cell: ({ row }) => (
        <MoneyDisplay value={row.original.primaryAmount} alignRight />
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusPill preset={row.original.status} />,
    },
    {
      id: "voucher",
      header: "",
      cell: ({ row }) => (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 px-2 text-xs gap-1"
          onClick={() => setVoucherTxn(row.original)}
        >
          <FileText className="h-3 w-3" />
          Voucher
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="HQ-05 · Katha-to-Katha Peer Transfer Desk"
        description="Same-currency 1:1 customer subledger transfers with Availability Guard and HQ PIN (no OTP)."
      />

      {loading ? (
        <div className="space-y-4" aria-label="Loading K2K desk">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : (
        <>
          {/* S1: Peer Transfer Form */}
          <SectionCard
            title="1. Execute Peer Transfer"
            description="Select acting branch, sender, receiver, currency, and amount."
          >
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <FormField label="Acting location" required>
                  <Select
                    value={actingBranch}
                    onValueChange={(v) => setActingBranch(v as BranchId)}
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

                <FormField
                  label="Sender"
                  hint={
                    sender
                      ? `Available: ${currency} ${sender.pockets[currency].available.amount}`
                      : undefined
                  }
                  required
                >
                  <Select value={senderId} onValueChange={setSenderId}>
                    <SelectTrigger aria-label="K2K sender">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {branchCustomers.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.fullName} ({c.id})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField label="Receiver" required>
                  <Select value={receiverId} onValueChange={setReceiverId}>
                    <SelectTrigger aria-label="K2K receiver">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {branchCustomers.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.fullName} ({c.id})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <FormField label="Currency (1:1 Same-Currency)" required>
                  <Select
                    value={currency}
                    onValueChange={(v) => setCurrency(v as CurrencyCode)}
                  >
                    <SelectTrigger aria-label="K2K currency">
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

                <FormField label="Amount" required>
                  <Input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value)}
                    placeholder="0.00"
                    aria-label="K2K amount"
                  />
                </FormField>

                <FormField label="Narration">
                  <Input
                    value={narration}
                    onChange={(e) => setNarration(e.target.value)}
                    placeholder="Optional transfer note..."
                  />
                </FormField>
              </div>

              {formError ? (
                <p className="text-xs font-medium text-red-600">{formError}</p>
              ) : null}

              <Button type="submit" className="gap-1.5">
                <ArrowRightLeft className="h-4 w-4" />
                Review Peer Transfer
              </Button>
            </form>
          </SectionCard>

          {/* S2: Recent Peer Transfers */}
          <SectionCard title="2. Recent Peer Transfers (All Branches)">
            {recentTransfers.length === 0 ? (
              <EmptyState
                title="No peer transfers"
                description="No Katha-to-Katha transfers recorded in scope."
              />
            ) : (
              <DataTable<LedgerTransaction, unknown>
                columns={columns}
                data={recentTransfers}
                pageSize={8}
              />
            )}
          </SectionCard>
        </>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm Katha-to-Katha Peer Transfer"
        description={
          sender && receiver
            ? `Transfer ${currency} ${amountStr || "0.00"} from ${sender.fullName} to ${receiver.fullName} at ${actingBranch}?`
            : ""
        }
        confirmLabel="Proceed to HQ PIN"
        onConfirm={() => {
          setConfirmOpen(false);
          setPinOpen(true);
        }}
      />

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="HQ PIN"
        title="HQ PIN — Katha-to-Katha Transfer"
        reason={`Authorize 1:1 transfer of ${currency} ${amountStr} (${role}).`}
        onVerified={handleExecuteTransfer}
      />

      {/* Digital Voucher Preview */}
      <Dialog
        open={voucherTxn !== null}
        onOpenChange={(open) => {
          if (!open) setVoucherTxn(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Digital Transfer Voucher — {voucherTxn?.ref}</DialogTitle>
          </DialogHeader>
          {voucherTxn ? (
            <PrintSheet
              title="Digital Katha-to-Katha Voucher"
              referenceCode={voucherTxn.ref}
              branchLabel={BRANCH_REGISTRY[voucherTxn.branch].label}
              timestamp={voucherTxn.createdAtLabel}
              watermark="NONE"
              printCustomerCopy={true}
              printOfficeCopy={true}
            >
              <div className="text-xs space-y-1">
                <p>
                  <strong>Sender:</strong> {voucherTxn.customerName}
                </p>
                <p>
                  <strong>Receiver:</strong> {voucherTxn.receiverCustomerName}
                </p>
                <p>
                  <strong>Amount:</strong> {voucherTxn.primaryAmount.currency}{" "}
                  {voucherTxn.primaryAmount.amount}
                </p>
                <p>
                  <strong>Handled By:</strong> {voucherTxn.createdBy}
                </p>
              </div>
            </PrintSheet>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setVoucherTxn(null)}
            >
              Close
            </Button>
            <Button type="button" className="gap-1.5" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print Voucher
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

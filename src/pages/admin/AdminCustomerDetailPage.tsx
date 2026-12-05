import { useEffect, useMemo, useState } from "react";
import Decimal from "decimal.js";
import {
  CalendarClock,
  Eye,
  FileWarning,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  CurrencyChip,
  EmptyState,
  ErrorState,
  FormField,
  MoneyDisplay,
  PageHeader,
  PinPrompt,
  SectionCard,
  StatusPill,
} from "@/components/sarafi";
import { Badge } from "@/components/ui/badge";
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { createMoney } from "@/lib/money";
import {
  maskIdNumber,
  type CustomerBeneficiary,
  type KycDocumentRecord,
} from "@/mock/customers";
import type { LedgerTransaction } from "@/mock/ledgers";
import type { LoanRecord } from "@/mock/loans";
import { useCashStore } from "@/stores/cashStore";
import { findCustomerGloballyById } from "@/stores/customerAuthStore";
import { useCustomersStore } from "@/stores/customersStore";
import {
  useHqApprovals,
  useHqApprovalsStore,
} from "@/stores/hqApprovalsStore";
import { useHqRoleStore } from "@/stores/hqRoleStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useLoansStore } from "@/stores/loansStore";

export function AdminCustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const isEmptyParam = searchParams.get("empty") === "1";
  const isErrorParam = searchParams.get("error") === "1";

  const role = useHqRoleStore((s) => s.role);
  useCustomersStore((s) => s.customersByBranch);
  const configureCreditQuota = useCustomersStore(
    (s) => s.configureCreditQuota,
  );
  const markCustomerDefaulted = useCustomersStore(
    (s) => s.markCustomerDefaulted,
  );
  const addBeneficiary = useCustomersStore((s) => s.addBeneficiary);
  const updateBeneficiary = useCustomersStore((s) => s.updateBeneficiary);
  const resolveKycDocument = useCustomersStore((s) => s.resolveKycDocument);

  const loansByBranch = useLoansStore((s) => s.loansByBranch);
  const requestExtension = useLoansStore((s) => s.requestExtension);
  const writeOffLoan = useLoansStore((s) => s.writeOffLoan);
  const loanPayables = useCashStore((s) => s.loanPayables);
  const transactionsByBranch = useLedgerStore((s) => s.transactionsByBranch);

  const approvals = useHqApprovals();
  const resolveApprovalItem = useHqApprovalsStore((s) => s.resolveItem);

  const customer = findCustomerGloballyById(id ?? "C-UAE-101");

  const [loading, setLoading] = useState(true);

  // Configure Quota modal
  const [quotaOpen, setQuotaOpen] = useState(false);
  const [quotaCcy, setQuotaCcy] = useState<CurrencyCode>("AED");
  const [quotaLimit, setQuotaLimit] = useState("50000");
  const [quotaPinOpen, setQuotaPinOpen] = useState(false);

  // Extend Loan Due Date modal
  const [extendLoan, setExtendLoan] = useState<LoanRecord | null>(null);
  const [extendDate, setExtendDate] = useState("2026-12-28");
  const [extendReason, setExtendReason] = useState("");
  const [extendPinOpen, setExtendPinOpen] = useState(false);

  // Write-Off Console modal
  const [writeOffOpen, setWriteOffOpen] = useState(false);
  const [writeOffLoanId, setWriteOffLoanId] = useState("");
  const [writeOffMemo, setWriteOffMemo] = useState("");
  const [writeOffConfirmOpen, setWriteOffConfirmOpen] = useState(false);
  const [writeOffPinOpen, setWriteOffPinOpen] = useState(false);

  // Add / Edit Beneficiary modal
  const [benOpen, setBenOpen] = useState(false);
  const [editBen, setEditBen] = useState<CustomerBeneficiary | null>(null);
  const [benName, setBenName] = useState("");
  const [benType, setBenType] = useState<"Cash Pickup" | "Bank IBAN">(
    "Cash Pickup",
  );
  const [benDest, setBenDest] = useState("");

  // Document Viewer modal
  const [viewDoc, setViewDoc] = useState<KycDocumentRecord | null>(null);
  const [kycPinAction, setKycPinAction] = useState<{
    doc: KycDocumentRecord;
    approved: boolean;
  } | null>(null);

  // Transaction Timeline Drawer
  const [timelineTxn, setTimelineTxn] = useState<LedgerTransaction | null>(
    null,
  );

  useEffect(() => {
    if (isEmptyParam || isErrorParam) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 380);
    return () => clearTimeout(t);
  }, [isEmptyParam, isErrorParam, id]);

  const customerLoans = useMemo(() => {
    if (!customer || isEmptyParam) return [];
    return (loansByBranch[customer.branchId] ?? []).filter(
      (l) => l.customerId === customer.id,
    );
  }, [customer, loansByBranch, isEmptyParam]);

  const customerLoanPayables = useMemo(() => {
    if (!customer || isEmptyParam) return [];
    return loanPayables.filter(
      (lp) => lp.lender.toLowerCase() === customer.fullName.toLowerCase(),
    );
  }, [customer, loanPayables, isEmptyParam]);

  const customerTxns = useMemo(() => {
    if (!customer || isEmptyParam) return [];
    return (transactionsByBranch[customer.branchId] ?? []).filter(
      (t) =>
        t.customerId === customer.id ||
        t.receiverCustomerId === customer.id ||
        t.creditedCustomerId === customer.id ||
        t.debitedCustomerId === customer.id,
    );
  }, [customer, transactionsByBranch, isEmptyParam]);

  if (isErrorParam) {
    return (
      <ErrorState
        title="Unable to load customer profile"
        description="Simulated error state (?error=1)."
        onRetry={() => window.location.assign(`/admin/customers/${id ?? "C-UAE-101"}`)}
      />
    );
  }

  if (!customer) {
    return (
      <EmptyState
        title="Customer not found"
        description={`No customer record found for ${id}.`}
      />
    );
  }

  const activeWriteOffCandidates = customerLoans.filter(
    (l) => Number(l.remainingPrincipal.amount) > 0,
  );

  const handleSaveQuota = () => {
    const val = new Decimal(quotaLimit || "0");
    if (!val.isFinite() || val.lt(0)) {
      toast.error("Invalid quota limit");
      return;
    }
    configureCreditQuota(
      customer.branchId,
      customer.id,
      quotaCcy,
      val.toFixed(2),
    );
    toast.success("Credit quota updated", {
      description: `${quotaCcy} approved limit set to ${val.toFixed(2)} (reflected in BR-02 & CP-01).`,
    });
    setQuotaPinOpen(false);
    setQuotaOpen(false);
  };

  const handleApproveExtension = () => {
    if (!extendLoan) return;
    const existingApproval = approvals.find(
      (a) => a.type === "Loan Extension" && a.ref === extendLoan.ref,
    );
    if (existingApproval) {
      resolveApprovalItem(existingApproval, "approve", "HQ Admin", role);
    } else {
      requestExtension(
        customer.branchId,
        extendLoan.id,
        extendDate,
        extendReason || "Approved directly by HQ",
      );
      // Immediately approve the newly queued HQ extension request
      const latest = useLoansStore
        .getState()
        .pendingHqRequests.find(
          (r) =>
            r.type === "Extension" &&
            r.targetRef === extendLoan.ref &&
            r.status === "Pending HQ approval",
        );
      if (latest) {
        useLoansStore.getState().decideHqRequest(latest.id, "approve");
      }
    }
    toast.success("Loan due date extended (HQ)", {
      description: `${extendLoan.ref} extended to ${extendDate}; OriginalDueDate (${extendLoan.originalDueDate}) preserved.`,
    });
    setExtendPinOpen(false);
    setExtendLoan(null);
  };

  const handleConfirmWriteOff = () => {
    const targetId = writeOffLoanId || activeWriteOffCandidates[0]?.id;
    if (!targetId) return;
    const res = writeOffLoan(
      customer.branchId,
      targetId,
      writeOffMemo,
      `Main Admin (${role})`,
    );
    if (!res) {
      toast.error("No remaining principal to write off.");
      return;
    }
    markCustomerDefaulted(customer.branchId, customer.id);
    toast.success("Bad-debt write-off posted", {
      description: `Written off ${res.amountWrittenOff.currency} ${res.amountWrittenOff.amount}; customer flagged Defaulted with zero cash movement.`,
    });
    setWriteOffPinOpen(false);
    setWriteOffConfirmOpen(false);
    setWriteOffOpen(false);
    setWriteOffMemo("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`HQ-03 · ${customer.fullName} (${customer.id})`}
        description={`${customer.branchId} Branch · ${customer.email} · ${customer.idType}: ${maskIdNumber(customer.idNumber)}`}
        breadcrumbs={[
          { label: "HQ Customers", to: "/admin/customers" },
          { label: customer.id },
        ]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setQuotaOpen(true)}
            >
              Configure Credit Quota
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={
                role !== "Main Admin" || activeWriteOffCandidates.length === 0
              }
              className="gap-1.5"
              onClick={() => {
                setWriteOffLoanId(activeWriteOffCandidates[0]?.id ?? "");
                setWriteOffMemo("");
                setWriteOffOpen(true);
              }}
            >
              <FileWarning className="h-3.5 w-3.5" />
              Credit Settlement / Write-Off
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="space-y-4" aria-label="Loading customer deep dive">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : (
        <>
          {/* S1: Identity Header & Credit Quota Config */}
          <SectionCard
            title="1. Identity & Credit Quota Configuration"
            description="No blanket automatic freeze on overdue loans unless an approved facility policy applies."
          >
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {customer.statuses.map((st) => (
                  <StatusPill key={st} preset={st} />
                ))}
                <span className="text-muted-foreground ml-2">
                  Contact: {customer.contactNumber || "—"} · WhatsApp:{" "}
                  {customer.whatsappNumber || "—"}
                </span>
              </div>

              {!isEmptyParam &&
              customer.creditQuota &&
              customer.creditQuota.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {customer.creditQuota.map((q) => (
                    <div
                      key={q.currency}
                      className="rounded-lg border border-border p-3 space-y-1"
                    >
                      <CurrencyChip currency={q.currency} />
                      <div className="flex justify-between pt-1">
                        <span className="text-muted-foreground">Approved</span>
                        <MoneyDisplay value={q.approved} />
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Used</span>
                        <MoneyDisplay value={q.used} />
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Reserved</span>
                        <MoneyDisplay value={q.reserved} />
                      </div>
                      <div className="flex justify-between font-semibold pt-1 border-t border-border">
                        <span>Available</span>
                        <MoneyDisplay value={q.available} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">
                  No credit quota configured for this customer.
                </p>
              )}
              {customer.overdrafts && customer.overdrafts.length > 0 ? (
                <div className="mt-3 space-y-1.5 border-t border-border pt-3">
                  <p className="font-semibold text-foreground">
                    Approved Overdraft Exposure (No Interest, No Penalty)
                  </p>
                  {customer.overdrafts.map((od) => (
                    <div
                      key={od.id}
                      data-testid={`hq03-overdraft-${od.id}`}
                      className="flex items-center justify-between rounded border border-amber-200 bg-amber-50/40 px-3 py-1.5"
                    >
                      <span>
                        Overdraft · {od.reason} ({od.approvedAt})
                      </span>
                      <MoneyDisplay value={od.amount} className="font-semibold" />
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </SectionCard>

          {/* S2: AED, PKR & SAR Pocket Cards + Derived CreditExposure */}
          <SectionCard
            title="2. Katha Pockets & Derived CreditExposure (Per Currency)"
            description="AED, PKR, and SAR are never combined, totalled, or netted against each other."
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {CURRENCY_CODES.map((ccy) => {
                const pocket = isEmptyParam
                  ? {
                      available: createMoney("0.00", ccy),
                      reserved: createMoney("0.00", ccy),
                    }
                  : customer.pockets[ccy];
                const exposureSum = customerLoans
                  .filter((l) => l.currency === ccy)
                  .reduce(
                    (acc, l) =>
                      acc.add(new Decimal(l.remainingPrincipal.amount)),
                    new Decimal(0),
                  );
                const exposureMoney = createMoney(exposureSum.toFixed(2), ccy);

                return (
                  <div
                    key={ccy}
                    className="rounded-lg border border-border p-3 text-xs space-y-1.5"
                  >
                    <CurrencyChip currency={ccy} />
                    <div className="flex justify-between pt-1">
                      <span className="text-muted-foreground">Available</span>
                      <MoneyDisplay value={pocket.available} />
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Reserved</span>
                      <MoneyDisplay value={pocket.reserved} />
                    </div>
                    <div className="flex justify-between pt-1 border-t border-border font-medium">
                      <span className="text-muted-foreground">
                        Derived CreditExposure
                      </span>
                      <MoneyDisplay value={exposureMoney} />
                    </div>
                  </div>
                );
              })}
            </div>
          </SectionCard>

          {/* S3: Active LoanReceivable / LoanPayable & DueItem Schedule */}
          <SectionCard
            title="3. Active Loans & Business Borrowing (OriginalDueDate Preserved)"
            description="Audited principal obligations; write-offs preserve all original principal & repayment history."
          >
            <div className="space-y-4">
              {customerLoans.length === 0 ? (
                <EmptyState
                  title="No loans found"
                  description="No LoanReceivable records for this customer."
                />
              ) : (
                <div className="divide-y divide-border rounded-lg border border-border">
                  {customerLoans.map((l) => (
                    <div
                      key={l.id}
                      className="p-3 text-xs flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold">
                            {l.ref}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {l.kind}
                          </Badge>
                          {l.statusOverride ? (
                            <StatusPill preset={l.statusOverride} />
                          ) : null}
                        </div>
                        <p className="text-muted-foreground">
                          Original: {l.originalPrincipal.currency}{" "}
                          {l.originalPrincipal.amount} · Remaining:{" "}
                          <strong className="text-foreground">
                            {l.remainingPrincipal.currency}{" "}
                            {l.remainingPrincipal.amount}
                          </strong>
                        </p>
                        <p className="text-muted-foreground">
                          OriginalDueDate: {l.originalDueDate}
                          {l.revisedDueDate
                            ? ` · RevisedDueDate: ${l.revisedDueDate}`
                            : ""}
                        </p>
                        {l.timeline[0] ? (
                          <p className="text-[11px] text-muted-foreground">
                            Latest: {l.timeline[0].title}
                          </p>
                        ) : null}
                      </div>
                      {Number(l.remainingPrincipal.amount) > 0 ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs gap-1"
                          onClick={() => {
                            setExtendLoan(l);
                            setExtendReason("");
                          }}
                        >
                          <CalendarClock className="h-3.5 w-3.5" />
                          Approve / Extend Due Date
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}

              {customerLoanPayables.length > 0 ? (
                <div className="rounded-lg border border-teal-200 bg-teal-50/40 p-3 text-xs space-y-1">
                  <p className="font-semibold">
                    Source 3 LoanPayable (Owed to Customer as Lender)
                  </p>
                  {customerLoanPayables.map((lp) => (
                    <div key={lp.id} className="flex justify-between">
                      <span className="font-mono">{lp.ref}</span>
                      <MoneyDisplay value={lp.outstandingAmount} />
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </SectionCard>

          {/* S4: Saved Beneficiaries */}
          <SectionCard
            title="4. Saved Beneficiaries (Shared with BR-02 & CP-04)"
            actions={
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="gap-1"
                onClick={() => {
                  setEditBen(null);
                  setBenName("");
                  setBenType("Cash Pickup");
                  setBenDest("");
                  setBenOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Beneficiary
              </Button>
            }
          >
            {isEmptyParam || customer.beneficiaries.length === 0 ? (
              <EmptyState
                title="No saved beneficiaries"
                description="Add a Cash Pickup or Bank IBAN recipient."
              />
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border text-xs">
                {customer.beneficiaries.map((b) => (
                  <div
                    key={b.id}
                    className="p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-medium">{b.name}</p>
                      <p className="font-mono text-muted-foreground">
                        {b.type} · {b.cityOrMaskedIban}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {b.pendingCounterVerification ? (
                        <StatusPill
                          label="Pending counter verification"
                          variant="warning"
                        />
                      ) : (
                        <StatusPill label="Verified" variant="success" />
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs"
                        onClick={() => {
                          setEditBen(b);
                          setBenName(b.name);
                          setBenType(b.type);
                          setBenDest(b.cityOrMaskedIban);
                          setBenOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          {/* S5: Transaction & 3rd-Party Deposit History */}
          <SectionCard
            title="5. Transaction & 3rd-Party Deposit History"
            description="Click Timeline on any entry to inspect audit details."
          >
            {customerTxns.length === 0 ? (
              <EmptyState
                title="No transactions"
                description="No counter or ledger entries for this customer."
              />
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border text-xs">
                {customerTxns.slice(0, 15).map((t) => (
                  <div
                    key={t.id}
                    className="p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-medium">
                        {t.type} <span className="font-mono">({t.ref})</span>
                      </p>
                      <p className="text-muted-foreground">
                        {t.createdAtLabel} · {t.narration}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <MoneyDisplay value={t.primaryAmount} />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => setTimelineTxn(t)}
                      >
                        Timeline
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          {/* S6: KYC & Supporting Document Vault */}
          <SectionCard
            title="6. KYC & Supporting Document Vault"
            description="Inspect uploaded documents and approve or reject via HQ PIN."
          >
            {isEmptyParam || customer.kycDocuments.length === 0 ? (
              <EmptyState
                title="No KYC documents"
                description="No documents uploaded."
              />
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border text-xs">
                {customer.kycDocuments.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-medium">
                        {doc.docType} ·{" "}
                        <span className="font-mono">{doc.maskedNumber}</span>
                      </p>
                      <p className="text-muted-foreground">
                        Uploaded: {doc.uploadedDate}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusPill
                        label={doc.reviewStatus}
                        variant={
                          doc.reviewStatus === "Approved"
                            ? "success"
                            : doc.reviewStatus === "Under Review"
                              ? "warning"
                              : "danger"
                        }
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs gap-1"
                        onClick={() => setViewDoc(doc)}
                      >
                        <Eye className="h-3 w-3" />
                        View
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </>
      )}

      {/* Configure Credit Quota Modal */}
      <Dialog open={quotaOpen} onOpenChange={setQuotaOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Configure Credit Quota</DialogTitle>
            <DialogDescription>
              Set approved credit limit per currency for {customer.fullName}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <FormField label="Currency">
              <Select
                value={quotaCcy}
                onValueChange={(v) => setQuotaCcy(v as CurrencyCode)}
              >
                <SelectTrigger aria-label="Quota currency">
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
            <FormField label="Approved Limit">
              <Input
                type="number"
                step="0.01"
                value={quotaLimit}
                onChange={(e) => setQuotaLimit(e.target.value)}
                aria-label="Quota approved limit"
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setQuotaOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={() => setQuotaPinOpen(true)}>
              Proceed to HQ PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <PinPrompt
        open={quotaPinOpen}
        onOpenChange={setQuotaPinOpen}
        variant="HQ PIN"
        title="HQ PIN — Configure Credit Quota"
        reason={`Set ${quotaCcy} quota limit to ${quotaLimit} for ${customer.fullName}.`}
        onVerified={handleSaveQuota}
      />

      {/* Approve / Extend Loan Due Date Modal */}
      <Dialog
        open={extendLoan !== null}
        onOpenChange={(open) => {
          if (!open) setExtendLoan(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Approve / Extend Loan Due Date</DialogTitle>
            <DialogDescription>
              {extendLoan
                ? `${extendLoan.ref} · OriginalDueDate (${extendLoan.originalDueDate}) is preserved.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <FormField label="Revised Due Date" required>
              <Input
                type="date"
                value={extendDate}
                onChange={(e) => setExtendDate(e.target.value)}
              />
            </FormField>
            <FormField label="Extension Reason" required>
              <Input
                value={extendReason}
                onChange={(e) => setExtendReason(e.target.value)}
                placeholder="Approved extension reason..."
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setExtendLoan(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!extendDate}
              onClick={() => setExtendPinOpen(true)}
            >
              Approve with HQ PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <PinPrompt
        open={extendPinOpen}
        onOpenChange={setExtendPinOpen}
        variant="HQ PIN"
        title="HQ PIN — Approve Loan Extension"
        reason={
          extendLoan ? `Extend ${extendLoan.ref} to ${extendDate}.` : ""
        }
        onVerified={handleApproveExtension}
      />

      {/* Write-Off Console Modal */}
      <Dialog open={writeOffOpen} onOpenChange={setWriteOffOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Credit Settlement / Bad-Debt Write-Off Console</DialogTitle>
            <DialogDescription>
              Main Admin only (Case 28). Clears remaining principal, flags
              customer Defaulted, and writes an audited entry without deleting
              history or moving cash.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <FormField label="Loan to Write Off" required>
              <Select
                value={writeOffLoanId}
                onValueChange={setWriteOffLoanId}
              >
                <SelectTrigger aria-label="Select loan to write off">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {activeWriteOffCandidates.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.ref} — Remaining {l.remainingPrincipal.currency}{" "}
                      {l.remainingPrincipal.amount}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Collection Memo / Reason" required>
              <Input
                value={writeOffMemo}
                onChange={(e) => setWriteOffMemo(e.target.value)}
                placeholder="e.g., Collection attempts exhausted past due date"
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setWriteOffOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!writeOffMemo.trim()}
              onClick={() => setWriteOffConfirmOpen(true)}
            >
              Review Write-Off
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={writeOffConfirmOpen} onOpenChange={setWriteOffConfirmOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirm Bad-Debt Write-Off</DialogTitle>
            <DialogDescription>
              This flags {customer.fullName} as Defaulted and posts an audited
              write-off entry. Zero cash movement.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setWriteOffConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => setWriteOffPinOpen(true)}
            >
              Approve Write-Off (HQ PIN)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={writeOffPinOpen}
        onOpenChange={setWriteOffPinOpen}
        variant="HQ PIN"
        title="Main Admin HQ PIN — Bad-Debt Write-Off"
        reason={`Write off loan for ${customer.fullName}: ${writeOffMemo}`}
        onVerified={handleConfirmWriteOff}
      />

      {/* Add / Edit Beneficiary Modal */}
      <Dialog open={benOpen} onOpenChange={setBenOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editBen ? "Edit Beneficiary" : "Add Beneficiary"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <FormField label="Recipient Name" required>
              <Input
                value={benName}
                onChange={(e) => setBenName(e.target.value)}
              />
            </FormField>
            <FormField label="Type" required>
              <Select
                value={benType}
                onValueChange={(v) =>
                  setBenType(v as "Cash Pickup" | "Bank IBAN")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Cash Pickup">Cash Pickup</SelectItem>
                  <SelectItem value="Bank IBAN">Bank IBAN</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <FormField
              label={benType === "Bank IBAN" ? "IBAN" : "City"}
              required
            >
              <Input
                value={benDest}
                onChange={(e) => setBenDest(e.target.value)}
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setBenOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (!benName.trim() || !benDest.trim()) return;
                if (editBen) {
                  updateBeneficiary(customer.branchId, customer.id, editBen.id, {
                    name: benName,
                    type: benType,
                    cityOrIban: benDest,
                  });
                } else {
                  addBeneficiary(customer.branchId, customer.id, {
                    name: benName,
                    type: benType,
                    cityOrIban: benDest,
                  });
                }
                toast.success("Beneficiary saved");
                setBenOpen(false);
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Document Viewer Modal */}
      <Dialog
        open={viewDoc !== null}
        onOpenChange={(open) => {
          if (!open) setViewDoc(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>KYC Document Viewer</DialogTitle>
            <DialogDescription>
              {viewDoc
                ? `${viewDoc.docType} (${viewDoc.maskedNumber}) · Uploaded ${viewDoc.uploadedDate}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-dashed border-border bg-muted/30 p-8 text-center text-xs text-muted-foreground space-y-2">
            <ShieldCheck className="h-8 w-8 mx-auto text-primary" />
            <p>Prototype Document Scan Placeholder</p>
            <p>Status: {viewDoc?.reviewStatus}</p>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setViewDoc(null)}
            >
              Close
            </Button>
            {viewDoc?.reviewStatus === "Under Review" ? (
              <>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() =>
                    setKycPinAction({ doc: viewDoc, approved: false })
                  }
                >
                  Reject
                </Button>
                <Button
                  type="button"
                  onClick={() =>
                    setKycPinAction({ doc: viewDoc, approved: true })
                  }
                >
                  Approve
                </Button>
              </>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <PinPrompt
        open={kycPinAction !== null}
        onOpenChange={(open) => {
          if (!open) setKycPinAction(null);
        }}
        variant="HQ PIN"
        title="HQ PIN — KYC Review"
        reason={
          kycPinAction
            ? `${kycPinAction.approved ? "Approve" : "Reject"} ${kycPinAction.doc.docType} for ${customer.fullName}.`
            : ""
        }
        onVerified={() => {
          if (!kycPinAction) return;
          resolveKycDocument(
            customer.branchId,
            customer.id,
            kycPinAction.doc.id,
            kycPinAction.approved,
          );
          toast.success(
            kycPinAction.approved ? "KYC Approved" : "KYC Rejected",
          );
          setKycPinAction(null);
          setViewDoc(null);
        }}
      />

      {/* Transaction Timeline Drawer */}
      <Sheet
        open={timelineTxn !== null}
        onOpenChange={(open) => {
          if (!open) setTimelineTxn(null);
        }}
      >
        <SheetContent className="sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Timeline — {timelineTxn?.ref}</SheetTitle>
            <SheetDescription>{timelineTxn?.type}</SheetDescription>
          </SheetHeader>
          <div className="mt-4 divide-y divide-border text-xs">
            {timelineTxn?.timeline.map((evt) => (
              <div key={evt.id} className="py-2.5 space-y-0.5">
                <div className="flex justify-between">
                  <span className="font-medium">{evt.title}</span>
                  <span className="text-muted-foreground">{evt.timestamp}</span>
                </div>
                <p className="text-muted-foreground">{evt.detail}</p>
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

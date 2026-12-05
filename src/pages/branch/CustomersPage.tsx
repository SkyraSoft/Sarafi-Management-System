import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Camera,
  Mail,
  Pencil,
  Phone,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { BRANCH_IDS, BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import { CURRENCY_CODES } from "@/config/currencies";
import {
  maskIdNumber,
  type CustomerBeneficiary,
  type CustomerLoanItem,
  type CustomerStatus,
  type KycDocumentRecord,
  type MockCustomer,
} from "@/mock/customers";
import { useCustomersStore } from "@/stores/customersStore";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useRoleStore } from "@/stores/roleStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  AddCustomerModal,
  CurrencyChip,
  DataTable,
  EmptyState,
  ErrorState,
  MoneyDisplay,
  PageHeader,
  PinPrompt,
  SectionCard,
  StatusPill,
} from "@/components/sarafi";
import { AddBeneficiaryModal, KycVaultModal } from "./CustomersModals";

const FILTER_STATUSES: CustomerStatus[] = [
  "Active",
  "Pending Activation",
  "Frozen",
  "Defaulted",
  "Overdue Alert",
];

export function CustomersPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const isEmptyMode = searchParams.get("empty") === "1";
  const isErrorParam = searchParams.get("error") === "1";
  const branchParam = searchParams.get("branch") as BranchId | null;
  const selectedIdParam = searchParams.get("c");

  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const setActiveBranchId = useDevBranchStore((s) => s.setActiveBranchId);
  const role = useRoleStore((s) => s.role);
  const setAddCustomerModalOpen = useRoleStore(
    (s) => s.setAddCustomerModalOpen,
  );

  const customers = useCustomersStore(
    (s) => s.customersByBranch[activeBranchId],
  );
  const resendActivation = useCustomersStore((s) => s.resendActivation);

  // Sync optional ?branch= query param
  useEffect(() => {
    if (
      branchParam &&
      BRANCH_IDS.includes(branchParam) &&
      branchParam !== activeBranchId
    ) {
      setActiveBranchId(branchParam);
    }
  }, [branchParam, activeBranchId, setActiveBranchId]);

  const branch = BRANCH_REGISTRY[activeBranchId];

  // ~400ms loading skeleton on branch mount/switch
  const [loadedBranch, setLoadedBranch] = useState<BranchId | null>(null);
  const loading = loadedBranch !== activeBranchId;
  useEffect(() => {
    const timer = window.setTimeout(() => setLoadedBranch(activeBranchId), 400);
    return () => window.clearTimeout(timer);
  }, [activeBranchId]);

  const [errorDismissed, setErrorDismissed] = useState(false);
  const showError = isErrorParam && !errorDismissed;

  // S1 search & status filter chips
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatuses, setSelectedStatuses] = useState<CustomerStatus[]>([]);

  const toggleStatusFilter = (status: CustomerStatus) => {
    setSelectedStatuses((prev) =>
      prev.includes(status)
        ? prev.filter((s) => s !== status)
        : [...prev, status],
    );
  };

  const filteredCustomers = useMemo(() => {
    if (isEmptyMode) return [];
    const q = searchQuery.trim().toLowerCase();
    return customers.filter((c) => {
      if (
        selectedStatuses.length > 0 &&
        !selectedStatuses.some((st) => c.statuses.includes(st))
      ) {
        return false;
      }
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.fullName.toLowerCase().includes(q) ||
        c.contactNumber.toLowerCase().includes(q) ||
        c.whatsappNumber.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.idNumber.toLowerCase().includes(q)
      );
    });
  }, [customers, searchQuery, selectedStatuses, isEmptyMode]);

  const selectedCustomer = useMemo(() => {
    if (isEmptyMode || !selectedIdParam) return null;
    return customers.find((c) => c.id === selectedIdParam) ?? null;
  }, [customers, selectedIdParam, isEmptyMode]);

  const handleSelectCustomer = (customer: MockCustomer) => {
    const next = new URLSearchParams(searchParams);
    next.set("c", customer.id);
    setSearchParams(next);
  };

  // Modals state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [resendPinOpen, setResendPinOpen] = useState(false);
  const [beneficiaryModalOpen, setBeneficiaryModalOpen] = useState(false);
  const verifyBeneficiaryAtCounter = useCustomersStore(
    (s) => s.verifyBeneficiaryAtCounter,
  );
  const [verifyBenTarget, setVerifyBenTarget] =
    useState<CustomerBeneficiary | null>(null);
  const [kycModalState, setKycModalState] = useState<{
    open: boolean;
    defaultTab: "capture" | "recovery";
  }>({ open: false, defaultTab: "capture" });

  const isManager = role === "Branch Manager";

  const customerColumns: ColumnDef<MockCustomer>[] = useMemo(
    () => [
      {
        accessorKey: "id",
        header: "Customer ID",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-primary">
            {row.original.id}
          </span>
        ),
      },
      {
        accessorKey: "fullName",
        header: "Full Name",
        cell: ({ row }) => (
          <span className="font-medium text-foreground">
            {row.original.fullName}
          </span>
        ),
      },
      {
        accessorKey: "contactNumber",
        header: "Contact Number",
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.contactNumber || row.original.whatsappNumber || "—"}
          </span>
        ),
      },
      {
        accessorKey: "email",
        header: "Email",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.email}
          </span>
        ),
      },
      {
        id: "identity",
        header: "Identity Document",
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.idType} ·{" "}
            <span className="font-mono">
              {maskIdNumber(row.original.idNumber)}
            </span>
          </span>
        ),
      },
      {
        id: "statuses",
        header: "Status",
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {row.original.statuses.map((st) => (
              <StatusPill key={st} preset={st} />
            ))}
          </div>
        ),
      },
      {
        id: "availablePockets",
        header: () => (
          <div className="text-right">AED / PKR / SAR Available</div>
        ),
        cell: ({ row }) => (
          <div className="space-y-0.5 text-right text-xs">
            {CURRENCY_CODES.map((code) => (
              <div key={code}>
                <MoneyDisplay
                  value={row.original.pockets[code].available}
                  alignRight
                  className="text-xs"
                />
              </div>
            ))}
          </div>
        ),
      },
    ],
    [],
  );

  const loanColumns: ColumnDef<CustomerLoanItem>[] = useMemo(
    () => [
      {
        accessorKey: "loanRef",
        header: "Loan Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold">
            {row.original.loanRef}
          </span>
        ),
      },
      {
        accessorKey: "currency",
        header: "Currency",
        cell: ({ row }) => <CurrencyChip currency={row.original.currency} />,
      },
      {
        accessorKey: "originalPrincipal",
        header: () => <div className="text-right">Original Principal</div>,
        cell: ({ row }) => (
          <MoneyDisplay value={row.original.originalPrincipal} alignRight />
        ),
      },
      {
        accessorKey: "remainingPrincipal",
        header: () => <div className="text-right">Remaining Principal</div>,
        cell: ({ row }) => (
          <MoneyDisplay value={row.original.remainingPrincipal} alignRight />
        ),
      },
      {
        accessorKey: "originalDueDate",
        header: "Original Due Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.originalDueDate}
          </span>
        ),
      },
      {
        accessorKey: "revisedDueDate",
        header: "Revised Due Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.revisedDueDate || "—"}
          </span>
        ),
      },
      {
        accessorKey: "partialRepaymentsCount",
        header: "Partial Repayments",
        cell: ({ row }) => (
          <span className="tabular-nums text-xs">
            {row.original.partialRepaymentsCount}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusPill preset={row.original.status} />,
      },
    ],
    [],
  );

  const beneficiaryColumns: ColumnDef<CustomerBeneficiary>[] = useMemo(
    () => [
      { accessorKey: "name", header: "Name" },
      {
        accessorKey: "type",
        header: "Type",
        cell: ({ row }) => (
          <Badge variant="outline" className="text-xs font-normal">
            {row.original.type}
          </Badge>
        ),
      },
      {
        accessorKey: "cityOrMaskedIban",
        header: "City / Masked IBAN",
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.cityOrMaskedIban}
          </span>
        ),
      },
      {
        accessorKey: "addedDate",
        header: "Added Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.addedDate}
          </span>
        ),
      },
      {
        id: "verification",
        header: "Verification",
        cell: ({ row }) =>
          row.original.pendingCounterVerification ? (
            <div className="flex items-center gap-2">
              <StatusPill
                label="Pending counter verification"
                variant="warning"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs"
                onClick={() => setVerifyBenTarget(row.original)}
              >
                Verify at counter
              </Button>
            </div>
          ) : (
            <StatusPill label="Verified" variant="success" />
          ),
      },
    ],
    [],
  );

  const kycColumns: ColumnDef<KycDocumentRecord>[] = useMemo(
    () => [
      {
        accessorKey: "docType",
        header: "Document Type",
        cell: ({ row }) => (
          <span className="text-xs font-medium">
            {row.original.docType}
            {row.original.otherDescription
              ? ` (${row.original.otherDescription})`
              : ""}
          </span>
        ),
      },
      {
        accessorKey: "maskedNumber",
        header: "Number (Masked)",
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.maskedNumber}</span>
        ),
      },
      {
        accessorKey: "uploadedDate",
        header: "Uploaded Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.uploadedDate}
          </span>
        ),
      },
      {
        accessorKey: "reviewStatus",
        header: "Review Status",
        cell: ({ row }) => (
          <StatusPill
            label={row.original.reviewStatus}
            variant={
              row.original.reviewStatus === "Approved" ? "success" : "warning"
            }
          />
        ),
      },
    ],
    [],
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="BR-02 — Customers & KYC Desk"
          description="Loading customer directory..."
        />
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-72 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="BR-02 — Customers & KYC Desk"
        description={`${branch.label} · Customer search, Katha pockets, credit quotas, beneficiaries, and KYC vault`}
      />

      {/* S1: Global Customer Search & Filters */}
      <SectionCard
        title="1. Global Customer Search & Filters"
        description="Search across name, contact number, WhatsApp number, email, identity document number, or Customer ID."
        actions={
          isManager ? (
            <Button
              type="button"
              size="sm"
              className="gap-1.5"
              onClick={() => setAddCustomerModalOpen(true)}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Add Customer
            </Button>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <span tabIndex={0} className="inline-block">
                  <Button
                    type="button"
                    size="sm"
                    disabled
                    className="gap-1.5"
                  >
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    Add Customer
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>
                Customer accounts are created by the Branch Manager
              </TooltipContent>
            </Tooltip>
          )
        }
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 max-w-xl">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, contact, WhatsApp, email, ID number, or Customer ID..."
                aria-label="Search customers"
                className="pl-8"
              />
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter by customer status"
            >
              {FILTER_STATUSES.map((st) => {
                const active = selectedStatuses.includes(st);
                return (
                  <Button
                    key={st}
                    type="button"
                    size="sm"
                    variant={active ? "default" : "outline"}
                    aria-pressed={active}
                    className="h-7 px-2.5 text-xs"
                    onClick={() => toggleStatusFilter(st)}
                  >
                    {st}
                  </Button>
                );
              })}
              {selectedStatuses.length > 0 ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs text-muted-foreground"
                  onClick={() => setSelectedStatuses([])}
                >
                  Clear
                </Button>
              ) : null}
            </div>
          </div>

          {showError ? (
            <ErrorState
              title="Customer Directory Unavailable"
              description="Simulated error triggered via ?error=1."
              onRetry={() => setErrorDismissed(true)}
            />
          ) : (
            <DataTable
              columns={customerColumns}
              data={filteredCustomers}
              searchPlaceholder="Quick filter visible rows..."
              pageSize={8}
              emptyTitle="No matching customers"
              emptyDescription="Try clearing search text or status filter chips."
              onRowClick={handleSelectCustomer}
            />
          )}
        </div>
      </SectionCard>

      {/* S2: Customer Summary */}
      <SectionCard
        title="2. Customer Summary"
        description={
          selectedCustomer
            ? `Selected profile: ${selectedCustomer.fullName} (${selectedCustomer.id})`
            : "Click any customer row above to inspect pockets, credit quota, and active loans."
        }
        actions={
          selectedCustomer && isManager ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => setEditModalOpen(true)}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit Customer
            </Button>
          ) : null
        }
      >
        {!selectedCustomer ? (
          <EmptyState
            icon={Users}
            title="Select a customer"
            description="Choose a customer from the table above to view MySarafi access, currency pockets, credit quota, and loans."
          />
        ) : (
          <div className="space-y-6">
            {/* Customer Header & Contact/ID Details */}
            <div className="flex flex-col gap-4 rounded-lg border border-border bg-muted/20 p-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-foreground">
                    {selectedCustomer.fullName}
                  </h3>
                  <span className="font-mono text-xs font-semibold text-primary">
                    {selectedCustomer.id}
                  </span>
                  {selectedCustomer.statuses.map((st) => (
                    <StatusPill key={st} preset={st} />
                  ))}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    Contact: {selectedCustomer.contactNumber || "—"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    WhatsApp: {selectedCustomer.whatsappNumber || "—"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    {selectedCustomer.email}
                  </span>
                  <span>
                    ID: {selectedCustomer.idType}
                    {selectedCustomer.idOtherDescription
                      ? ` (${selectedCustomer.idOtherDescription})`
                      : ""}{" "}
                    ·{" "}
                    <span className="font-mono">
                      {maskIdNumber(selectedCustomer.idNumber)}
                    </span>
                  </span>
                </div>
              </div>

              {/* MySarafi access box */}
              <div className="rounded-md border border-border bg-card p-3.5 lg:max-w-sm space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    MySarafi access
                  </span>
                  <StatusPill
                    preset={
                      selectedCustomer.statuses.includes("Pending Activation")
                        ? "Pending Activation"
                        : "Active"
                    }
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Activation email: sent on {selectedCustomer.activationEmailSentOn}
                </p>
                {selectedCustomer.statuses.includes("Pending Activation") &&
                isManager ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => setResendPinOpen(true)}
                  >
                    Resend activation link
                  </Button>
                ) : null}
                <p className="text-[11px] text-muted-foreground border-t border-border pt-2">
                  Counter transactions never depend on account activation; activation only controls MySarafi access.
                </p>
              </div>
            </div>

            {/* Pocket Cards for AED, PKR and SAR */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-foreground">
                Katha Pockets (Currencies Kept Strictly Separate)
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {CURRENCY_CODES.map((code) => {
                  const pocket = selectedCustomer.pockets[code];
                  return (
                    <div
                      key={code}
                      className="rounded-lg border border-border bg-card p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-muted-foreground">
                          {code} Pocket
                        </span>
                        <CurrencyChip currency={code} />
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Available</span>
                        <MoneyDisplay
                          value={pocket.available}
                          alignRight
                          className="text-sm font-semibold"
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Reserved</span>
                        <MoneyDisplay value={pocket.reserved} alignRight />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Credit Quota — ONLY shown if customer has an approved facility */}
            {selectedCustomer.creditQuota &&
            selectedCustomer.creditQuota.length > 0 ? (
              <div
                data-testid="credit-quota-block"
                className="rounded-lg border border-border bg-card p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-foreground">
                    Approved Credit Quota
                  </h4>
                  <Badge variant="outline" className="text-[11px]">
                    Facility Active
                  </Badge>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {selectedCustomer.creditQuota.map((q) => (
                    <div
                      key={q.currency}
                      className="rounded-md border border-border bg-muted/20 p-3 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between pb-1 border-b border-border">
                        <span className="font-semibold">{q.currency} Quota</span>
                        <CurrencyChip currency={q.currency} />
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Approved</span>
                        <MoneyDisplay value={q.approved} alignRight />
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Used</span>
                        <MoneyDisplay value={q.used} alignRight />
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Reserved</span>
                        <MoneyDisplay value={q.reserved} alignRight />
                      </div>
                      <div className="flex justify-between font-semibold border-t border-border pt-1">
                        <span>Available</span>
                        <MoneyDisplay value={q.available} alignRight />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Active Loans / Dues List */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-foreground">
                Active Loans / Dues
              </h4>
              <DataTable
                columns={loanColumns}
                data={selectedCustomer.loans}
                searchPlaceholder="Filter customer loans..."
                pageSize={5}
                emptyTitle="No active loans"
                emptyDescription="This customer has no open loan receivables."
              />
              <p className="text-xs text-muted-foreground">
                Loan repayments are recorded from Counter Transactions; ordinary Katha deposits never clear a loan.
              </p>
            </div>
          </div>
        )}
      </SectionCard>

      {/* S3: Saved Beneficiaries & KYC Vault */}
      {selectedCustomer ? (
        <SectionCard
          title="3. Saved Beneficiaries & KYC Vault"
          description={`Pre-registered beneficiaries and identity documents for ${selectedCustomer.fullName}.`}
        >
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Beneficiaries */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-foreground">
                  Saved Beneficiaries
                </h4>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={() => setBeneficiaryModalOpen(true)}
                >
                  Add Beneficiary
                </Button>
              </div>
              <DataTable
                columns={beneficiaryColumns}
                data={selectedCustomer.beneficiaries}
                searchPlaceholder="Filter beneficiaries..."
                pageSize={5}
                emptyTitle="No saved beneficiaries"
                emptyDescription="Click Add Beneficiary to pre-register a Cash Pickup or Bank IBAN recipient."
              />
            </div>

            {/* KYC Vault */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-foreground">
                  KYC Vault
                </h4>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs gap-1"
                    onClick={() =>
                      setKycModalState({ open: true, defaultTab: "capture" })
                    }
                  >
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    Capture / Upload
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs gap-1"
                    onClick={() =>
                      setKycModalState({ open: true, defaultTab: "recovery" })
                    }
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Initiate MySarafi Branch-Verified KYC Recovery
                  </Button>
                </div>
              </div>

              <DataTable
                columns={kycColumns}
                data={selectedCustomer.kycDocuments}
                searchPlaceholder="Filter KYC documents..."
                pageSize={5}
                emptyTitle="No KYC documents"
                emptyDescription="Use Capture / Upload to attach an identity document."
              />

              {/* Recovery Requests List */}
              <div className="rounded-md border border-border bg-muted/20 p-3 space-y-2">
                <h5 className="text-xs font-semibold text-foreground">
                  Recovery requests
                </h5>
                {selectedCustomer.recoveryRequests.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No branch-verified KYC recovery requests submitted.
                  </p>
                ) : (
                  <ul className="divide-y divide-border text-xs">
                    {selectedCustomer.recoveryRequests.map((req) => (
                      <li
                        key={req.id}
                        className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-medium text-foreground">
                            {req.fieldChanging}:{" "}
                            <span className="font-mono">{req.newValue}</span>
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Submitted {req.submittedDate}
                          </p>
                        </div>
                        <StatusPill label={req.status} variant="info" />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </SectionCard>
      ) : null}

      {/* Edit Mode (reuses Modal 1) */}
      {selectedCustomer ? (
        <>
          <AddCustomerModal
            open={editModalOpen}
            onOpenChange={setEditModalOpen}
            editCustomer={selectedCustomer}
          />

          <PinPrompt
            open={verifyBenTarget !== null}
            onOpenChange={(open) => {
              if (!open) setVerifyBenTarget(null);
            }}
            variant="Staff PIN"
            title="Verify Beneficiary at Counter"
            reason={
              verifyBenTarget
                ? `Confirm counter verification for ${verifyBenTarget.name} (${verifyBenTarget.cityOrMaskedIban}).`
                : ""
            }
            onVerified={() => {
              if (!verifyBenTarget) return;
              verifyBeneficiaryAtCounter(
                activeBranchId,
                selectedCustomer.id,
                verifyBenTarget.id,
              );
              toast.success("Beneficiary verified at counter", {
                description: `${verifyBenTarget.name} is now verified for payouts.`,
              });
              setVerifyBenTarget(null);
            }}
          />

          <PinPrompt
            open={resendPinOpen}
            onOpenChange={setResendPinOpen}
            variant="Manager PIN"
            title="Resend MySarafi Activation Link"
            reason={`Enter Branch Manager PIN to resend the single-use activation link to ${selectedCustomer.email}.`}
            onVerified={() => {
              resendActivation(activeBranchId, selectedCustomer.id);
              toast.success(
                `Activation link resent to ${selectedCustomer.email}`,
              );
            }}
          />

          <AddBeneficiaryModal
            open={beneficiaryModalOpen}
            onOpenChange={setBeneficiaryModalOpen}
            customerId={selectedCustomer.id}
            customerName={selectedCustomer.fullName}
          />

          <KycVaultModal
            key={kycModalState.defaultTab}
            open={kycModalState.open}
            onOpenChange={(open) =>
              setKycModalState((prev) => ({ ...prev, open }))
            }
            defaultTab={kycModalState.defaultTab}
            customerId={selectedCustomer.id}
            customerName={selectedCustomer.fullName}
          />
        </>
      ) : null}
    </div>
  );
}

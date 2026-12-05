import { useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Download, Lock, Mail, Plus, Unlock } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  AddCustomerModal,
  DataTable,
  EmptyState,
  ErrorState,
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { BRANCH_IDS, type BranchId } from "@/config/branches";
import { maskIdNumber, type MockCustomer } from "@/mock/customers";
import { useCustomersStore } from "@/stores/customersStore";
import { useHqRoleStore } from "@/stores/hqRoleStore";

function getKycSummary(c: MockCustomer): "Approved" | "Under Review" | "Rejected" {
  if (c.kycDocuments.some((d) => d.reviewStatus === "Under Review")) {
    return "Under Review";
  }
  if (c.kycDocuments.some((d) => d.reviewStatus === "Rejected")) {
    return "Rejected";
  }
  return "Approved";
}

function csvCell(v: string): string {
  if (v.includes(",") || v.includes('"') || v.includes("\n")) {
    return `"${v.replace(/"/g, '""')}"`;
  }
  return v;
}

export function AdminCustomersPage() {
  const [searchParams] = useSearchParams();
  const isEmptyParam = searchParams.get("empty") === "1";
  const isErrorParam = searchParams.get("error") === "1";

  const role = useHqRoleStore((s) => s.role);
  const locationFilter = useHqRoleStore((s) => s.locationFilter);

  const customersByBranch = useCustomersStore((s) => s.customersByBranch);
  const resendActivation = useCustomersStore((s) => s.resendActivation);
  const toggleFreezeCustomer = useCustomersStore(
    (s) => s.toggleFreezeCustomer,
  );

  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [branchFilter, setBranchFilter] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [kycFilter, setKycFilter] = useState<string>("All");

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [resendTarget, setResendTarget] = useState<MockCustomer | null>(null);
  const [freezeTarget, setFreezeTarget] = useState<{
    customer: MockCustomer;
    freeze: boolean;
  } | null>(null);
  const [freezeReason, setFreezeReason] = useState("");
  const [freezePinOpen, setFreezePinOpen] = useState(false);

  useEffect(() => {
    if (locationFilter !== "All Locations") {
      setBranchFilter(locationFilter);
    }
  }, [locationFilter]);

  useEffect(() => {
    if (isEmptyParam || isErrorParam) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 380);
    return () => clearTimeout(t);
  }, [isEmptyParam, isErrorParam]);

  const allCustomers = useMemo(() => {
    if (isEmptyParam) return [];
    const list: MockCustomer[] = [];
    for (const bId of BRANCH_IDS) {
      list.push(...customersByBranch[bId]);
    }
    return list;
  }, [customersByBranch, isEmptyParam]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCustomers.filter((c) => {
      if (branchFilter !== "All" && c.branchId !== branchFilter) return false;
      if (statusFilter !== "All") {
        if (statusFilter === "VIP Credit") {
          if (!c.creditQuota || c.creditQuota.length === 0) return false;
        } else if (!c.statuses.includes(statusFilter as "Active")) {
          return false;
        }
      }
      if (kycFilter !== "All" && getKycSummary(c) !== kycFilter) return false;
      if (q) {
        const hay = `${c.id} ${c.fullName} ${c.email} ${c.contactNumber}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allCustomers, branchFilter, statusFilter, kycFilter, searchQuery]);

  const handleExportCsv = () => {
    const header = [
      "Customer ID",
      "Name",
      "Branch",
      "Email",
      "Contact",
      "WhatsApp",
      "ID",
      "Status",
      "KYC Status",
      "AED Available",
      "PKR Available",
      "SAR Available",
    ]
      .map(csvCell)
      .join(",");
    const body = filteredCustomers
      .map((c) =>
        [
          c.id,
          c.fullName,
          c.branchId,
          c.email,
          c.contactNumber,
          c.whatsappNumber,
          `${c.idType} ${maskIdNumber(c.idNumber)}`,
          c.statuses.join(" | "),
          getKycSummary(c),
          c.pockets.AED.available.amount,
          c.pockets.PKR.available.amount,
          c.pockets.SAR.available.amount,
        ]
          .map(csvCell)
          .join(","),
      )
      .join("\n");
    const blob = new Blob([`${header}\n${body}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sarafi-hq-customers.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredCustomers.length} customer(s) to CSV`);
  };

  if (isErrorParam) {
    return (
      <ErrorState
        title="Unable to load Global Customer Directory"
        description="Simulated error state (?error=1)."
        onRetry={() => window.location.assign("/admin/customers")}
      />
    );
  }

  const canManageCustomers = role === "Main Admin";

  const columns: ColumnDef<MockCustomer, unknown>[] = [
    {
      accessorKey: "id",
      header: "ID",
      cell: ({ row }) => (
        <Link
          to={`/admin/customers/${row.original.id}`}
          className="font-mono text-xs font-semibold text-primary hover:underline"
        >
          {row.original.id}
        </Link>
      ),
    },
    {
      accessorKey: "fullName",
      header: "Customer",
      cell: ({ row }) => (
        <div>
          <Link
            to={`/admin/customers/${row.original.id}`}
            className="text-xs font-semibold text-foreground hover:underline"
          >
            {row.original.fullName}
          </Link>
          <p className="text-[11px] font-mono text-muted-foreground">
            {row.original.email}
          </p>
        </div>
      ),
    },
    {
      accessorKey: "branchId",
      header: "Branch",
      cell: ({ row }) => (
        <Badge variant="outline" className="text-xs font-normal">
          {row.original.branchId}
        </Badge>
      ),
    },
    {
      id: "contact",
      header: "Contact / ID",
      cell: ({ row }) => (
        <div className="text-[11px] text-muted-foreground">
          <p>{row.original.contactNumber || row.original.whatsappNumber}</p>
          <p>
            {row.original.idType}: {maskIdNumber(row.original.idNumber)}
          </p>
        </div>
      ),
    },
    {
      id: "status",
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
      id: "kyc",
      header: "KYC",
      cell: ({ row }) => {
        const k = getKycSummary(row.original);
        return (
          <StatusPill
            label={k}
            variant={
              k === "Approved"
                ? "success"
                : k === "Under Review"
                  ? "warning"
                  : "danger"
            }
          />
        );
      },
    },
    {
      id: "aed",
      header: () => <span className="block text-right">AED Avail.</span>,
      cell: ({ row }) => (
        <MoneyDisplay value={row.original.pockets.AED.available} alignRight />
      ),
    },
    {
      id: "pkr",
      header: () => <span className="block text-right">PKR Avail.</span>,
      cell: ({ row }) => (
        <MoneyDisplay value={row.original.pockets.PKR.available} alignRight />
      ),
    },
    {
      id: "sar",
      header: () => <span className="block text-right">SAR Avail.</span>,
      cell: ({ row }) => (
        <MoneyDisplay value={row.original.pockets.SAR.available} alignRight />
      ),
    },
    {
      id: "actions",
      header: () => <span className="block text-right">Actions</span>,
      cell: ({ row }) => {
        const c = row.original;
        const isFrozen = c.statuses.includes("Frozen");
        const isPending = c.statuses.includes("Pending Activation");
        return (
          <div className="flex items-center justify-end gap-1">
            {isPending ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!canManageCustomers}
                className="h-7 px-2 text-xs gap-1"
                onClick={() => setResendTarget(c)}
              >
                <Mail className="h-3 w-3" />
                Resend activation link
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!canManageCustomers}
              className="h-7 px-2 text-xs gap-1"
              onClick={() => {
                setFreezeReason("");
                setFreezeTarget({ customer: c, freeze: !isFrozen });
              }}
            >
              {isFrozen ? (
                <>
                  <Unlock className="h-3 w-3" />
                  Unfreeze
                </>
              ) : (
                <>
                  <Lock className="h-3 w-3" />
                  Freeze
                </>
              )}
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="HQ-02 · Global Customer Directory"
        description="Unified customer master across UAE, Pakistan, and KSA with per-currency pockets and Tier-1 controls."
        actions={
          <Button
            type="button"
            size="sm"
            disabled={!canManageCustomers}
            className="gap-1.5"
            onClick={() => setAddModalOpen(true)}
          >
            <Plus className="h-4 w-4" />
            Add Customer
          </Button>
        }
      />

      {loading ? (
        <div className="space-y-4" aria-label="Loading global customer directory">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <>
          {/* S1: Search & Filters */}
          <SectionCard
            title="1. Search & Filter Customers"
            description="Filter by branch, account status, or KYC review status."
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Search</Label>
                <Input
                  placeholder="ID, name, email, phone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="mt-1"
                  aria-label="Search global customers"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Branch</Label>
                <Select value={branchFilter} onValueChange={setBranchFilter}>
                  <SelectTrigger className="mt-1" aria-label="Filter branch">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Branches</SelectItem>
                    {BRANCH_IDS.map((b: BranchId) => (
                      <SelectItem key={b} value={b}>
                        {b}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Status</Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="mt-1" aria-label="Filter status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Statuses</SelectItem>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Pending Activation">
                      Pending Activation
                    </SelectItem>
                    <SelectItem value="Frozen">Frozen</SelectItem>
                    <SelectItem value="Defaulted">Defaulted</SelectItem>
                    <SelectItem value="VIP Credit">VIP Credit</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">
                  KYC Status
                </Label>
                <Select value={kycFilter} onValueChange={setKycFilter}>
                  <SelectTrigger className="mt-1" aria-label="Filter KYC">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All KYC</SelectItem>
                    <SelectItem value="Approved">Approved</SelectItem>
                    <SelectItem value="Under Review">Under Review</SelectItem>
                    <SelectItem value="Rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </SectionCard>

          {/* S2: Customer Master Table */}
          <SectionCard
            title="2. Global Customer Master Table"
            description="AED, PKR, and SAR balances are always displayed in separate columns."
          >
            {filteredCustomers.length === 0 ? (
              <EmptyState
                title="No matching customers"
                description="Adjust search or filters."
              />
            ) : (
              <DataTable<MockCustomer, unknown>
                columns={columns}
                data={filteredCustomers}
                pageSize={10}
              />
            )}
          </SectionCard>

          {/* S3: Export Bar */}
          <SectionCard
            title="3. Export Directory"
            description="Download filtered global customer records with separate currency columns."
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                Showing {filteredCustomers.length} customer(s)
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={handleExportCsv}
              >
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
            </div>
          </SectionCard>
        </>
      )}

      {/* Add Customer Modal (HQ creates at chosen branch with HQ PIN) */}
      <AddCustomerModal
        open={addModalOpen}
        onOpenChange={setAddModalOpen}
        allowBranchSelection
        pinVariant="HQ PIN"
        onCustomerSaved={() => {}}
      />

      {/* Resend Activation Link (HQ PIN) */}
      <PinPrompt
        open={resendTarget !== null}
        onOpenChange={(open) => {
          if (!open) setResendTarget(null);
        }}
        variant="HQ PIN"
        title="Resend Activation Link (HQ PIN)"
        reason={
          resendTarget
            ? `Issue a new single-use activation link to ${resendTarget.email}.`
            : ""
        }
        onVerified={() => {
          if (!resendTarget) return;
          resendActivation(resendTarget.branchId, resendTarget.id);
          toast.success("Activation link resent", {
            description: `New email queued to ${resendTarget.email}.`,
          });
          setResendTarget(null);
        }}
      />

      {/* Freeze / Unfreeze Confirmation Dialog */}
      <Dialog
        open={freezeTarget !== null && !freezePinOpen}
        onOpenChange={(open) => {
          if (!open) setFreezeTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {freezeTarget?.freeze ? "Freeze Customer Account" : "Unfreeze Customer Account"}
            </DialogTitle>
            <DialogDescription>
              {freezeTarget
                ? `${freezeTarget.freeze ? "Freeze" : "Unfreeze"} ${freezeTarget.customer.fullName} (${freezeTarget.customer.id}) across BR-02, HQ, and MySarafi.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="freeze-reason" className="text-xs">
              Reason *
            </Label>
            <Input
              id="freeze-reason"
              value={freezeReason}
              onChange={(e) => setFreezeReason(e.target.value)}
              placeholder="Enter reason for status change..."
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setFreezeTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={freezeTarget?.freeze ? "destructive" : "default"}
              disabled={!freezeReason.trim()}
              onClick={() => setFreezePinOpen(true)}
            >
              Proceed to HQ PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={freezePinOpen}
        onOpenChange={setFreezePinOpen}
        variant="HQ PIN"
        title="HQ PIN — Freeze / Unfreeze Customer"
        reason={
          freezeTarget
            ? `${freezeTarget.freeze ? "Freeze" : "Unfreeze"} ${freezeTarget.customer.fullName}: ${freezeReason}`
            : ""
        }
        onVerified={() => {
          if (!freezeTarget) return;
          toggleFreezeCustomer(
            freezeTarget.customer.branchId,
            freezeTarget.customer.id,
            freezeTarget.freeze,
          );
          toast.success(
            freezeTarget.freeze ? "Customer frozen" : "Customer unfrozen",
            { description: freezeTarget.customer.fullName },
          );
          setFreezePinOpen(false);
          setFreezeTarget(null);
        }}
      />
    </div>
  );
}

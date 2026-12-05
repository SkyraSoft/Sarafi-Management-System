import { useEffect, useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  PageHeader,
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
import { Skeleton } from "@/components/ui/skeleton";
import type { CustomerBeneficiary } from "@/mock/customers";
import {
  findCustomerGloballyById,
  useCustomerAuthStore,
} from "@/stores/customerAuthStore";
import { useCustomersStore } from "@/stores/customersStore";

export function CustomerBeneficiariesPage() {
  const [searchParams] = useSearchParams();
  const isEmptyParam = searchParams.get("empty") === "1";
  const isErrorParam = searchParams.get("error") === "1";

  const currentCustomerId = useCustomerAuthStore((s) => s.currentCustomerId);
  useCustomersStore((s) => s.customersByBranch);
  const addBeneficiary = useCustomersStore((s) => s.addBeneficiary);
  const updateBeneficiary = useCustomersStore((s) => s.updateBeneficiary);
  const removeBeneficiary = useCustomersStore((s) => s.removeBeneficiary);

  const customer = findCustomerGloballyById(currentCustomerId);

  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CustomerBeneficiary | null>(
    null,
  );
  const [removeTarget, setRemoveTarget] = useState<CustomerBeneficiary | null>(
    null,
  );

  const [name, setName] = useState("");
  const [type, setType] = useState<"Cash Pickup" | "Bank IBAN">("Cash Pickup");
  const [cityOrIban, setCityOrIban] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (isEmptyParam || isErrorParam) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 380);
    return () => clearTimeout(t);
  }, [isEmptyParam, isErrorParam, currentCustomerId]);

  if (!customer) return null;

  if (isErrorParam) {
    return (
      <ErrorState
        title="Unable to load saved beneficiaries"
        description="Simulated error state (?error=1)."
        onRetry={() => window.location.assign("/my/beneficiaries")}
      />
    );
  }

  const openAddModal = () => {
    setEditingItem(null);
    setName("");
    setType("Cash Pickup");
    setCityOrIban("");
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (b: CustomerBeneficiary) => {
    setEditingItem(b);
    setName(b.name);
    setType(b.type);
    setCityOrIban(b.cityOrMaskedIban);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError("Recipient name is required.");
      return;
    }
    const val = cityOrIban.trim();
    if (!val) {
      setFormError(
        type === "Bank IBAN" ? "IBAN is required." : "Pickup city is required.",
      );
      return;
    }
    if (type === "Bank IBAN" && !/^[A-Za-z0-9*]{8,34}$/.test(val.replace(/\s+/g, ""))) {
      setFormError("Enter a valid IBAN (8–34 alphanumeric characters).");
      return;
    }

    if (editingItem) {
      updateBeneficiary(customer.branchId, customer.id, editingItem.id, {
        name,
        type,
        cityOrIban: val,
      });
      toast.success("Beneficiary updated");
    } else {
      addBeneficiary(customer.branchId, customer.id, {
        name,
        type,
        cityOrIban: val,
        pendingCounterVerification: true,
      });
      toast.success("Beneficiary added (Pending counter verification)");
    }
    setModalOpen(false);
  };

  const list = isEmptyParam ? [] : customer.beneficiaries;

  return (
    <div className="space-y-6">
      <PageHeader
        title="CP-04 · Saved Beneficiaries"
        description="New recipients are verified at the counter before the first payout."
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-label="Loading beneficiaries">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : (
        <>
          {/* Section 1: Saved Recipients Grid */}
          <SectionCard
            title="1. Saved Recipients"
            description="Pre-registered payout recipients shared with your branch counter."
          >
            {list.length === 0 ? (
              <EmptyState
                title="No saved beneficiaries"
                description="Add a Cash Pickup or Bank IBAN recipient below."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {list.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-lg border border-border bg-card p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {b.name}
                        </p>
                        <p className="text-xs font-mono text-muted-foreground mt-0.5">
                          {b.cityOrMaskedIban}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="text-xs font-normal">
                          {b.type}
                        </Badge>
                        {b.pendingCounterVerification ? (
                          <StatusPill
                            label="Pending counter verification"
                            variant="warning"
                          />
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-border text-xs">
                      <span className="text-muted-foreground">
                        Added: {b.addedDate}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs gap-1"
                          onClick={() => openEditModal(b)}
                        >
                          <Pencil className="h-3 w-3" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs gap-1 text-red-700 border-red-200"
                          onClick={() => setRemoveTarget(b)}
                        >
                          <Trash2 className="h-3 w-3" />
                          Remove
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          {/* Section 2: Add Beneficiary Action */}
          <SectionCard
            title="2. Pre-Register a New Recipient"
            description="New recipients are verified at the counter before the first payout."
          >
            <Button type="button" className="gap-1.5" onClick={openAddModal}>
              <Plus className="h-4 w-4" />
              Add New Beneficiary
            </Button>
          </SectionCard>
        </>
      )}

      {/* Add / Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingItem ? "Edit Beneficiary" : "Add New Beneficiary"}
            </DialogTitle>
            <DialogDescription>
              New recipients are verified at the counter before the first payout.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
            <FormField label="Recipient Full Name" required>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Bilal Tariq"
              />
            </FormField>
            <FormField label="Payout Type" required>
              <Select
                value={type}
                onValueChange={(v) => setType(v as "Cash Pickup" | "Bank IBAN")}
              >
                <SelectTrigger aria-label="Beneficiary payout type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Cash Pickup">Cash Pickup</SelectItem>
                  <SelectItem value="Bank IBAN">Bank IBAN</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <FormField
              label={type === "Bank IBAN" ? "Bank IBAN" : "Pickup City"}
              required
            >
              <Input
                value={cityOrIban}
                onChange={(e) => setCityOrIban(e.target.value)}
                placeholder={
                  type === "Bank IBAN"
                    ? "e.g., PK36MEZN0002810104556789"
                    : "e.g., Lahore"
                }
              />
            </FormField>
            {formError ? (
              <p className="text-xs text-red-600">{formError}</p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Beneficiary</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Remove Confirmation Dialog */}
      <ConfirmDialog
        open={removeTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
        title="Remove Saved Beneficiary"
        description={
          removeTarget
            ? `Remove ${removeTarget.name} (${removeTarget.cityOrMaskedIban}) from your saved beneficiaries?`
            : ""
        }
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          if (!removeTarget) return;
          removeBeneficiary(customer.branchId, customer.id, removeTarget.id);
          toast.success("Beneficiary removed");
          setRemoveTarget(null);
        }}
      />
    </div>
  );
}

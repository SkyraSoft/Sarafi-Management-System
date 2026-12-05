import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import type { IdentityDocType, MockCustomer } from "@/mock/customers";
import { useCustomersStore } from "@/stores/customersStore";
import { useDevBranchStore } from "@/stores/devBranchStore";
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

const ID_DOC_TYPES: IdentityDocType[] = [
  "CNIC",
  "National ID",
  "Emirates ID",
  "Iqama",
  "Passport",
  "Other",
];

const customerFormSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name is required."),
    email: z.string().trim().email("Enter a valid email address."),
    contactNumber: z.string().trim(),
    whatsappNumber: z.string().trim(),
    idType: z.enum([
      "CNIC",
      "National ID",
      "Emirates ID",
      "Iqama",
      "Passport",
      "Other",
    ]),
    idOtherDescription: z.string().trim().optional(),
    idNumber: z.string().trim().min(3, "Identity document number is required."),
  })
  .superRefine((data, ctx) => {
    if (!data.contactNumber && !data.whatsappNumber) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide at least Contact Number or WhatsApp Number.",
        path: ["contactNumber"],
      });
    }
    if (data.idType === "Other" && !data.idOtherDescription) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Describe the identity document when type is Other.",
        path: ["idOtherDescription"],
      });
    }
  });

type CustomerFormValues = z.infer<typeof customerFormSchema>;

import { BRANCH_IDS, BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import type { PinVariant } from "./PinPrompt";

export interface AddCustomerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editCustomer?: MockCustomer | null;
  onCustomerSaved?: (customerId: string) => void;
  allowBranchSelection?: boolean;
  pinVariant?: PinVariant;
}

export function AddCustomerModal({
  open,
  onOpenChange,
  editCustomer = null,
  onCustomerSaved,
  allowBranchSelection = false,
  pinVariant = "Manager PIN",
}: AddCustomerModalProps) {
  const navigate = useNavigate();
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const [selectedBranchId, setSelectedBranchId] = useState<BranchId>(activeBranchId);
  const addCustomer = useCustomersStore((s) => s.addCustomer);
  const updateCustomer = useCustomersStore((s) => s.updateCustomer);

  const isEditMode = Boolean(editCustomer);
  const [pinOpen, setPinOpen] = useState(false);
  const [pendingValues, setPendingValues] = useState<CustomerFormValues | null>(
    null,
  );

  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: {
      fullName: "",
      email: "",
      contactNumber: "",
      whatsappNumber: "",
      idType: "Emirates ID",
      idOtherDescription: "",
      idNumber: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editCustomer) {
      form.reset({
        fullName: editCustomer.fullName,
        email: editCustomer.email,
        contactNumber: editCustomer.contactNumber,
        whatsappNumber: editCustomer.whatsappNumber,
        idType: editCustomer.idType,
        idOtherDescription: editCustomer.idOtherDescription ?? "",
        idNumber: editCustomer.idNumber,
      });
    } else {
      form.reset({
        fullName: "",
        email: "",
        contactNumber: "",
        whatsappNumber: "",
        idType: "Emirates ID",
        idOtherDescription: "",
        idNumber: "",
      });
    }
  }, [open, editCustomer, form]);

  const watchedIdType = useWatch({ control: form.control, name: "idType" });

  const handleFormSubmit = form.handleSubmit((values) => {
    setPendingValues(values);
    setPinOpen(true);
  });

  const handlePinVerified = () => {
    if (!pendingValues) return;
    if (isEditMode && editCustomer) {
      updateCustomer(activeBranchId, editCustomer.id, {
        fullName: pendingValues.fullName,
        contactNumber: pendingValues.contactNumber,
        whatsappNumber: pendingValues.whatsappNumber,
        idType: pendingValues.idType,
        idOtherDescription: pendingValues.idOtherDescription,
        idNumber: pendingValues.idNumber,
      });
      toast.success("Customer profile updated", {
        description: `${pendingValues.fullName} (${editCustomer.id})`,
      });
      onOpenChange(false);
      onCustomerSaved?.(editCustomer.id);
    } else {
      const targetBranch = allowBranchSelection ? selectedBranchId : activeBranchId;
      const created = addCustomer(targetBranch, {
        fullName: pendingValues.fullName,
        email: pendingValues.email,
        contactNumber: pendingValues.contactNumber,
        whatsappNumber: pendingValues.whatsappNumber,
        idType: pendingValues.idType,
        idOtherDescription: pendingValues.idOtherDescription,
        idNumber: pendingValues.idNumber,
      });
      toast.success(
        `Customer created. Activation email queued to ${created.email}.`,
      );
      onOpenChange(false);
      if (onCustomerSaved) {
        onCustomerSaved(created.id);
      } else {
        navigate(`/branch/customers?c=${encodeURIComponent(created.id)}`);
      }
    }
    setPendingValues(null);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {isEditMode ? "Edit Customer Profile" : "Add New Customer"}
            </DialogTitle>
            <DialogDescription>
              {isEditMode
                ? "Branch Manager PIN is required to save customer profile updates."
                : "Branch Manager PIN is required. New accounts start as Pending Activation for MySarafi; counter transactions work immediately."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleFormSubmit} className="space-y-4">
            {allowBranchSelection && !isEditMode ? (
              <FormField label="Create at branch" required>
                <Select
                  value={selectedBranchId}
                  onValueChange={(v) => setSelectedBranchId(v as BranchId)}
                >
                  <SelectTrigger aria-label="Create at branch">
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                label="Full Name"
                htmlFor="cust-fullname"
                required
                error={form.formState.errors.fullName?.message}
              >
                <Input
                  id="cust-fullname"
                  placeholder="e.g. Tariq Mahmood"
                  {...form.register("fullName")}
                />
              </FormField>

              <FormField
                label="Email"
                htmlFor="cust-email"
                required
                error={form.formState.errors.email?.message}
                hint={
                  isEditMode
                    ? "The registered email is the account identity, so changing it stays branch-controlled: use KYC Recovery"
                    : undefined
                }
              >
                <Input
                  id="cust-email"
                  type="email"
                  placeholder="customer@example.test"
                  disabled={isEditMode}
                  {...form.register("email")}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                label="Contact Number"
                htmlFor="cust-contact"
                hint="At least one of Contact Number or WhatsApp Number is required."
                error={form.formState.errors.contactNumber?.message}
              >
                <Input
                  id="cust-contact"
                  placeholder="+97150..."
                  {...form.register("contactNumber")}
                />
              </FormField>

              <FormField
                label="WhatsApp Number"
                htmlFor="cust-whatsapp"
                hint="Optional once Contact Number is provided."
              >
                <Input
                  id="cust-whatsapp"
                  placeholder="+97150..."
                  {...form.register("whatsappNumber")}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                label="Identity Document Type"
                htmlFor="cust-id-type"
                required
                error={form.formState.errors.idType?.message}
              >
                <Select
                  value={watchedIdType}
                  onValueChange={(v) =>
                    form.setValue("idType", v as IdentityDocType, {
                      shouldValidate: true,
                    })
                  }
                >
                  <SelectTrigger id="cust-id-type">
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

              <FormField
                label="Identity Document Number"
                htmlFor="cust-id-number"
                required
                error={form.formState.errors.idNumber?.message}
              >
                <Input
                  id="cust-id-number"
                  placeholder="Document number"
                  {...form.register("idNumber")}
                />
              </FormField>
            </div>

            {watchedIdType === "Other" ? (
              <FormField
                label="Other Document Description"
                htmlFor="cust-id-other"
                required
                error={form.formState.errors.idOtherDescription?.message}
              >
                <Input
                  id="cust-id-other"
                  placeholder="Describe the verification document"
                  {...form.register("idOtherDescription")}
                />
              </FormField>
            ) : null}

            <DocumentCapturePlaceholder
              label="ID Photo Capture"
              hint="Prototype capture placeholder (Webcam, File Upload, Phone QR Link)."
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit">
                {isEditMode ? "Save Changes" : "Create Customer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant={pinVariant}
        title={isEditMode ? "Authorize Customer Update" : "Authorize Customer Creation"}
        reason={
          isEditMode
            ? "Branch Manager PIN is required to update customer KYC contact details."
            : "Only the Branch Manager can create customer accounts."
        }
        onVerified={handlePinVerified}
      />
    </>
  );
}

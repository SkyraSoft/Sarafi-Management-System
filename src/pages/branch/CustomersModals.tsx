import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import type { IdentityDocType } from "@/mock/customers";
import { useCustomersStore } from "@/stores/customersStore";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DocumentCapturePlaceholder,
  FormField,
  PinPrompt,
} from "@/components/sarafi";

/* -------------------------------------------------------------------------- */
/* Modal 2 — Add Beneficiary                                                  */
/* -------------------------------------------------------------------------- */

const beneficiarySchema = z
  .object({
    name: z.string().trim().min(2, "Beneficiary name is required."),
    type: z.enum(["Cash Pickup", "Bank IBAN"]),
    cityOrIban: z.string().trim().min(2, "Enter a city or IBAN."),
  })
  .superRefine((data, ctx) => {
    if (data.type === "Bank IBAN" && data.cityOrIban.replace(/\s+/g, "").length < 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "IBAN must be at least 10 characters.",
        path: ["cityOrIban"],
      });
    }
  });

type BeneficiaryFormValues = z.infer<typeof beneficiarySchema>;

export interface AddBeneficiaryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  customerName: string;
}

export function AddBeneficiaryModal({
  open,
  onOpenChange,
  customerId,
  customerName,
}: AddBeneficiaryModalProps) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const addBeneficiary = useCustomersStore((s) => s.addBeneficiary);
  const [pinOpen, setPinOpen] = useState(false);
  const [pending, setPending] = useState<BeneficiaryFormValues | null>(null);

  const form = useForm<BeneficiaryFormValues>({
    resolver: zodResolver(beneficiarySchema),
    defaultValues: {
      name: "",
      type: "Cash Pickup",
      cityOrIban: "",
    },
  });

  const watchedType = useWatch({ control: form.control, name: "type" });

  const handleSubmit = form.handleSubmit((values) => {
    setPending(values);
    setPinOpen(true);
  });

  const handleVerified = () => {
    if (!pending) return;
    addBeneficiary(activeBranchId, customerId, pending);
    toast.success("Beneficiary added", {
      description: `${pending.name} (${pending.type}) saved for ${customerName}.`,
    });
    form.reset();
    setPending(null);
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Beneficiary</DialogTitle>
            <DialogDescription>
              Save a pre-registered beneficiary for {customerName}. Verified with Staff PIN.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField
              label="Beneficiary Name"
              htmlFor="ben-name"
              required
              error={form.formState.errors.name?.message}
            >
              <Input
                id="ben-name"
                placeholder="e.g. Usman Tariq"
                {...form.register("name")}
              />
            </FormField>

            <FormField
              label="Payout Type"
              htmlFor="ben-type"
              required
              error={form.formState.errors.type?.message}
            >
              <Select
                value={watchedType}
                onValueChange={(v) =>
                  form.setValue("type", v as "Cash Pickup" | "Bank IBAN", {
                    shouldValidate: true,
                  })
                }
              >
                <SelectTrigger id="ben-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Cash Pickup">Cash Pickup</SelectItem>
                  <SelectItem value="Bank IBAN">Bank IBAN</SelectItem>
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              label={watchedType === "Cash Pickup" ? "Pickup City" : "Bank IBAN"}
              htmlFor="ben-city-iban"
              required
              error={form.formState.errors.cityOrIban?.message}
            >
              <Input
                id="ben-city-iban"
                placeholder={
                  watchedType === "Cash Pickup"
                    ? "e.g. Lahore"
                    : "e.g. PK36MEZN0002810104556789"
                }
                {...form.register("cityOrIban")}
              />
            </FormField>

            <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              Pre-registered beneficiaries are verified at the counter before payout.
            </p>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Confirm with Staff PIN</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="Staff PIN"
        title="Confirm Beneficiary Addition"
        reason={`Enter Staff PIN to save beneficiary for ${customerName}.`}
        onVerified={handleVerified}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Modal 3 — Document Capture / Initiate Branch-Verified KYC Recovery         */
/* -------------------------------------------------------------------------- */

const ID_DOC_TYPES: IdentityDocType[] = [
  "CNIC",
  "National ID",
  "Emirates ID",
  "Iqama",
  "Passport",
  "Other",
];

const captureDocSchema = z
  .object({
    docType: z.enum([
      "CNIC",
      "National ID",
      "Emirates ID",
      "Iqama",
      "Passport",
      "Other",
    ]),
    otherDescription: z.string().trim().optional(),
    idNumber: z.string().trim().min(3, "Document number is required."),
  })
  .superRefine((data, ctx) => {
    if (data.docType === "Other" && !data.otherDescription) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Describe the document when type is Other.",
        path: ["otherDescription"],
      });
    }
  });

type CaptureDocValues = z.infer<typeof captureDocSchema>;

const recoverySchema = z.object({
  fieldChanging: z.enum(["Registered Email", "Contact Number", "WhatsApp Number"]),
  newValue: z.string().trim().min(3, "Enter the new value."),
  physicallyVerified: z.boolean().refine((v) => v === true, {
    message: "Physical ID verification confirmation is required.",
  }),
});

type RecoveryValues = z.infer<typeof recoverySchema>;

export interface KycVaultModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: "capture" | "recovery";
  customerId: string;
  customerName: string;
}

export function KycVaultModal({
  open,
  onOpenChange,
  defaultTab = "capture",
  customerId,
  customerName,
}: KycVaultModalProps) {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const addKycDocument = useCustomersStore((s) => s.addKycDocument);
  const addRecoveryRequest = useCustomersStore((s) => s.addRecoveryRequest);

  const [tab, setTab] = useState<"capture" | "recovery">(defaultTab);
  const [pinOpen, setPinOpen] = useState(false);
  const [pendingRecovery, setPendingRecovery] = useState<RecoveryValues | null>(
    null,
  );

  const captureForm = useForm<CaptureDocValues>({
    resolver: zodResolver(captureDocSchema),
    defaultValues: {
      docType: "Passport",
      otherDescription: "",
      idNumber: "",
    },
  });

  const recoveryForm = useForm<RecoveryValues>({
    resolver: zodResolver(recoverySchema),
    defaultValues: {
      fieldChanging: "Registered Email",
      newValue: "",
      physicallyVerified: false,
    },
  });

  const watchedDocType = useWatch({
    control: captureForm.control,
    name: "docType",
  });
  const watchedFieldChanging = useWatch({
    control: recoveryForm.control,
    name: "fieldChanging",
  });
  const watchedVerified = useWatch({
    control: recoveryForm.control,
    name: "physicallyVerified",
  });

  const handleCaptureSubmit = captureForm.handleSubmit((values) => {
    addKycDocument(activeBranchId, customerId, values);
    toast.success("Document added to KYC Vault", {
      description: `${values.docType} marked Under Review.`,
    });
    captureForm.reset();
    onOpenChange(false);
  });

  const handleRecoverySubmit = recoveryForm.handleSubmit((values) => {
    setPendingRecovery(values);
    setPinOpen(true);
  });

  const handleRecoveryPinVerified = () => {
    if (!pendingRecovery) return;
    addRecoveryRequest(activeBranchId, customerId, {
      fieldChanging: pendingRecovery.fieldChanging,
      newValue: pendingRecovery.newValue,
    });
    toast.success("KYC recovery submitted to HQ for approval");
    recoveryForm.reset();
    setPendingRecovery(null);
    onOpenChange(false);
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (next) setTab(defaultTab);
          onOpenChange(next);
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>KYC Vault &amp; Branch-Verified Recovery</DialogTitle>
            <DialogDescription>
              Customer: {customerName} ({customerId})
            </DialogDescription>
          </DialogHeader>

          <Tabs
            value={tab}
            onValueChange={(v) => setTab(v as "capture" | "recovery")}
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="capture">Capture Document</TabsTrigger>
              <TabsTrigger value="recovery">Initiate KYC Recovery</TabsTrigger>
            </TabsList>

            <TabsContent value="capture" className="pt-4">
              <form onSubmit={handleCaptureSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    label="Document Type"
                    htmlFor="kyc-doc-type"
                    required
                    error={captureForm.formState.errors.docType?.message}
                  >
                    <Select
                      value={watchedDocType}
                      onValueChange={(v) =>
                        captureForm.setValue("docType", v as IdentityDocType, {
                          shouldValidate: true,
                        })
                      }
                    >
                      <SelectTrigger id="kyc-doc-type">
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
                    label="Document Number"
                    htmlFor="kyc-doc-num"
                    required
                    error={captureForm.formState.errors.idNumber?.message}
                  >
                    <Input
                      id="kyc-doc-num"
                      placeholder="Enter document number"
                      {...captureForm.register("idNumber")}
                    />
                  </FormField>
                </div>

                {watchedDocType === "Other" ? (
                  <FormField
                    label="Other Document Description"
                    htmlFor="kyc-doc-other"
                    required
                    error={captureForm.formState.errors.otherDescription?.message}
                  >
                    <Input
                      id="kyc-doc-other"
                      placeholder="Describe document"
                      {...captureForm.register("otherDescription")}
                    />
                  </FormField>
                ) : null}

                <DocumentCapturePlaceholder label="Document Photo" />

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">Add Document (Under Review)</Button>
                </DialogFooter>
              </form>
            </TabsContent>

            <TabsContent value="recovery" className="pt-4">
              <form onSubmit={handleRecoverySubmit} className="space-y-4">
                <FormField
                  label="Field Changing"
                  htmlFor="rec-field"
                  required
                  error={recoveryForm.formState.errors.fieldChanging?.message}
                >
                  <Select
                    value={watchedFieldChanging}
                    onValueChange={(v) =>
                      recoveryForm.setValue(
                        "fieldChanging",
                        v as RecoveryValues["fieldChanging"],
                        { shouldValidate: true },
                      )
                    }
                  >
                    <SelectTrigger id="rec-field">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Registered Email">
                        Registered Email
                      </SelectItem>
                      <SelectItem value="Contact Number">
                        Contact Number
                      </SelectItem>
                      <SelectItem value="WhatsApp Number">
                        WhatsApp Number
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField
                  label="New Value"
                  htmlFor="rec-new-val"
                  required
                  error={recoveryForm.formState.errors.newValue?.message}
                >
                  <Input
                    id="rec-new-val"
                    placeholder="Enter new email or phone number"
                    {...recoveryForm.register("newValue")}
                  />
                </FormField>

                <div className="space-y-1">
                  <div className="flex items-start gap-2.5 rounded-md border border-border bg-muted/30 p-3">
                    <Checkbox
                      id="rec-verified"
                      checked={watchedVerified}
                      onCheckedChange={(checked) =>
                        recoveryForm.setValue(
                          "physicallyVerified",
                          Boolean(checked),
                          { shouldValidate: true },
                        )
                      }
                    />
                    <Label
                      htmlFor="rec-verified"
                      className="text-xs leading-relaxed cursor-pointer"
                    >
                      Customer visited the branch and original ID was physically verified
                    </Label>
                  </div>
                  {recoveryForm.formState.errors.physicallyVerified?.message ? (
                    <p className="text-xs text-red-600">
                      {recoveryForm.formState.errors.physicallyVerified.message}
                    </p>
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
                  <Button type="submit">Submit with Manager PIN</Button>
                </DialogFooter>
              </form>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="Manager PIN"
        title="Authorize KYC Recovery Submission"
        reason={`Enter Branch Manager PIN to submit KYC recovery for ${customerName} to HQ.`}
        onVerified={handleRecoveryPinVerified}
      />
    </>
  );
}

import { useEffect, useState, type FormEvent } from "react";
import { KeyRound, Laptop, LogOut, ShieldAlert, Upload } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  ConfirmDialog,
  DocumentCapturePlaceholder,
  EmptyState,
  ErrorState,
  FormField,
  PageHeader,
  SectionCard,
  StatusPill,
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
import { Skeleton } from "@/components/ui/skeleton";
import { maskIdNumber, type IdentityDocType } from "@/mock/customers";
import {
  findCustomerGloballyById,
  useCustomerAuthStore,
} from "@/stores/customerAuthStore";
import { useCustomersStore } from "@/stores/customersStore";

const ID_DOC_TYPES: IdentityDocType[] = [
  "CNIC",
  "National ID",
  "Emirates ID",
  "Iqama",
  "Passport",
  "Other",
];

export function CustomerProfilePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isEmptyParam = searchParams.get("empty") === "1";
  const isErrorParam = searchParams.get("error") === "1";

  const currentCustomerId = useCustomerAuthStore((s) => s.currentCustomerId);
  const changePassword = useCustomerAuthStore((s) => s.changePassword);
  const logoutAllDevices = useCustomerAuthStore((s) => s.logoutAllDevices);

  useCustomersStore((s) => s.customersByBranch);
  const addKycDocument = useCustomersStore((s) => s.addKycDocument);
  const addRecoveryRequest = useCustomersStore((s) => s.addRecoveryRequest);

  const customer = findCustomerGloballyById(currentCustomerId);

  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [docType, setDocType] = useState<IdentityDocType>("Passport");
  const [otherDesc, setOtherDesc] = useState("");
  const [docNumber, setDocNumber] = useState("");
  const [docError, setDocError] = useState<string | null>(null);

  const [logoutAllOpen, setLogoutAllOpen] = useState(false);

  // Change password state
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwError, setPwError] = useState<string | null>(null);

  // Recovery request state
  const [recField, setRecField] = useState<
    "Registered Email" | "Contact Number" | "WhatsApp Number"
  >("Contact Number");
  const [recNewValue, setRecNewValue] = useState("");
  const [recError, setRecError] = useState<string | null>(null);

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
        title="Unable to load profile & KYC vault"
        description="Simulated error state (?error=1)."
        onRetry={() => window.location.assign("/my/profile")}
      />
    );
  }

  const handleUploadSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!docNumber.trim()) {
      setDocError("Document number is required.");
      return;
    }
    if (docType === "Other" && !otherDesc.trim()) {
      setDocError("Describe the document type.");
      return;
    }
    addKycDocument(customer.branchId, customer.id, {
      docType,
      otherDescription: docType === "Other" ? otherDesc : undefined,
      idNumber: docNumber,
    });
    toast.success("Document uploaded", {
      description: "Your document is now Under Review.",
    });
    setDocNumber("");
    setOtherDesc("");
    setDocError(null);
    setUploadOpen(false);
  };

  const handlePasswordSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = changePassword(curPw, newPw);
    if (!res.ok) {
      setPwError(res.error);
      return;
    }
    setPwError(null);
    setCurPw("");
    setNewPw("");
    toast.success("Password updated");
  };

  const handleRecoverySubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!recNewValue.trim()) {
      setRecError("Enter the requested new value.");
      return;
    }
    addRecoveryRequest(customer.branchId, customer.id, {
      fieldChanging: recField,
      newValue: recNewValue,
      status: "Customer requested — visit branch required",
    });
    setRecError(null);
    setRecNewValue("");
    toast.success("Recovery request submitted", {
      description:
        "Visit your branch with physical KYC verification to complete this update.",
    });
  };

  const docs = isEmptyParam ? [] : customer.kycDocuments;

  return (
    <div className="space-y-6">
      <PageHeader
        title="CP-05 · Profile & KYC Vault"
        description="Verified personal information, KYC document vault, active sessions, and branch-verified recovery."
      />

      {loading ? (
        <div className="space-y-4" aria-label="Loading profile">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : (
        <>
          {/* Section 1: Verified Personal Info */}
          <SectionCard
            title="1. Verified Personal Info"
            description="To change your email, phone or WhatsApp, visit the branch."
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-muted-foreground">Full Name</p>
                <p className="text-sm font-semibold text-foreground mt-0.5">
                  {customer.fullName}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">MySarafi Status</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {customer.statuses.map((st) => (
                    <StatusPill key={st} preset={st} />
                  ))}
                </div>
              </div>
              <div>
                <p className="text-muted-foreground">
                  Registered Email (Read-only)
                </p>
                <p className="font-mono text-sm text-foreground mt-0.5">
                  {customer.email}
                </p>
              </div>
              {customer.overdrafts && customer.overdrafts.length > 0 ? (
                <div className="sm:col-span-2 rounded border border-amber-200 bg-amber-50/40 p-2.5 space-y-1">
                  <p className="font-semibold text-foreground">
                    Overdraft Exposure (No Interest, No Penalty)
                  </p>
                  {customer.overdrafts.map((od) => (
                    <div key={od.id} className="flex justify-between">
                      <span>Overdraft · {od.reason}</span>
                      <span className="font-semibold font-mono">
                        {od.amount.currency} {od.amount.amount}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
              <div>
                <p className="text-muted-foreground">
                  Verified Identity Document
                </p>
                <p className="text-sm text-foreground mt-0.5">
                  {customer.idType} ·{" "}
                  <span className="font-mono">
                    {maskIdNumber(customer.idNumber)}
                  </span>
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Contact Number</p>
                <p className="font-mono text-sm text-foreground mt-0.5">
                  {customer.contactNumber || "—"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">WhatsApp Number</p>
                <p className="font-mono text-sm text-foreground mt-0.5">
                  {customer.whatsappNumber || "—"}
                </p>
              </div>
            </div>
            <p className="mt-4 text-xs font-medium text-muted-foreground">
              To change your email, phone or WhatsApp, visit the branch.
            </p>
          </SectionCard>

          {/* Section 2: KYC & Supporting Document Vault */}
          <SectionCard
            title="2. KYC & Supporting Document Vault"
            description="Newly uploaded documents remain Under Review until verified."
            actions={
              <Button
                type="button"
                size="sm"
                className="gap-1.5"
                onClick={() => {
                  setDocError(null);
                  setUploadOpen(true);
                }}
              >
                <Upload className="h-4 w-4" />
                Upload Document
              </Button>
            }
          >
            {docs.length === 0 ? (
              <EmptyState
                title="No KYC documents"
                description="Use Upload Document to submit an identity or supporting document."
              />
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border">
                {docs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                  >
                    <div>
                      <p className="font-medium text-foreground">
                        {doc.docType}
                        {doc.otherDescription
                          ? ` (${doc.otherDescription})`
                          : ""}{" "}
                        · <span className="font-mono">{doc.maskedNumber}</span>
                      </p>
                      <p className="text-muted-foreground">
                        Uploaded: {doc.uploadedDate}
                      </p>
                    </div>
                    <StatusPill
                      label={doc.reviewStatus}
                      variant={
                        doc.reviewStatus === "Approved" ? "success" : "warning"
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          {/* Section 3: Security, Sessions & Account Recovery */}
          <SectionCard
            title="3. Security, Sessions & Account Recovery"
            description="Manage active sessions, password, and branch-verified contact update requests."
          >
            <div className="space-y-6">
              {/* Active Sessions + Log Out All Devices */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Active Sessions
                  </h3>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    className="gap-1.5"
                    onClick={() => setLogoutAllOpen(true)}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Log Out All Devices
                  </Button>
                </div>
                <div className="divide-y divide-border rounded-lg border border-border text-xs">
                  <div className="p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Laptop className="h-4 w-4 text-primary" />
                      <div>
                        <p className="font-medium">
                          This device — Web Browser Session
                        </p>
                        <p className="text-muted-foreground">Active now</p>
                      </div>
                    </div>
                    <StatusPill label="Current" variant="success" />
                  </div>
                  <div className="p-3 flex items-center justify-between text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <Laptop className="h-4 w-4" />
                      <div>
                        <p className="font-medium text-foreground">
                          Mobile Web Session (Mock)
                        </p>
                        <p>Last active 2 days ago</p>
                      </div>
                    </div>
                    <StatusPill label="Active" variant="info" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-border">
                {/* Change Password */}
                <form onSubmit={handlePasswordSubmit} className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5" />
                    Change Password
                  </h3>
                  <FormField label="Current Password" required>
                    <Input
                      type="password"
                      value={curPw}
                      onChange={(e) => setCurPw(e.target.value)}
                    />
                  </FormField>
                  <FormField label="New Password (min. 8 characters)" required>
                    <Input
                      type="password"
                      value={newPw}
                      onChange={(e) => setNewPw(e.target.value)}
                    />
                  </FormField>
                  {pwError ? (
                    <p className="text-xs text-red-600">{pwError}</p>
                  ) : null}
                  <Button type="submit" size="sm">
                    Update Password
                  </Button>
                </form>

                {/* Request Contact / Recovery Update */}
                <form onSubmit={handleRecoverySubmit} className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Request Contact / Recovery Update
                  </h3>
                  <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                    A branch visit with physical KYC verification is required,
                    then the branch or HQ starts the process. Your current
                    email and phone stay unchanged until verified in person.
                  </div>
                  <FormField label="Field to Update" required>
                    <Select
                      value={recField}
                      onValueChange={(v) =>
                        setRecField(
                          v as
                            | "Registered Email"
                            | "Contact Number"
                            | "WhatsApp Number",
                        )
                      }
                    >
                      <SelectTrigger aria-label="Recovery field">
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
                  <FormField label="Requested New Value" required>
                    <Input
                      value={recNewValue}
                      onChange={(e) => setRecNewValue(e.target.value)}
                      placeholder="Enter new email or phone number..."
                    />
                  </FormField>
                  {recError ? (
                    <p className="text-xs text-red-600">{recError}</p>
                  ) : null}
                  <Button type="submit" size="sm" variant="outline">
                    Submit Recovery Request
                  </Button>
                </form>
              </div>
            </div>
          </SectionCard>
        </>
      )}

      {/* Upload Document Modal */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Upload KYC / Supporting Document</DialogTitle>
            <DialogDescription>
              Uploaded documents are marked Under Review until verified by
              branch/HQ.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUploadSubmit} className="space-y-3">
            <FormField label="Document Type" required>
              <Select
                value={docType}
                onValueChange={(v) => setDocType(v as IdentityDocType)}
              >
                <SelectTrigger aria-label="Upload document type">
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
            {docType === "Other" ? (
              <FormField label="Document Description" required>
                <Input
                  value={otherDesc}
                  onChange={(e) => setOtherDesc(e.target.value)}
                  placeholder="Describe document type..."
                />
              </FormField>
            ) : null}
            <FormField label="Document Number" required>
              <Input
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                placeholder="e.g., P9988776"
              />
            </FormField>
            <DocumentCapturePlaceholder
              label="Document Scan / Photo"
              hint="Prototype capture placeholder."
            />
            {docError ? (
              <p className="text-xs text-red-600">{docError}</p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setUploadOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Submit Document</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Log Out All Devices Confirmation */}
      <ConfirmDialog
        open={logoutAllOpen}
        onOpenChange={setLogoutAllOpen}
        title="Log Out All Devices"
        description="End every active MySarafi session, including this device, and return to the sign-in screen?"
        confirmLabel="Log Out All Devices"
        destructive
        onConfirm={() => {
          logoutAllDevices();
          setLogoutAllOpen(false);
          navigate("/my/login", { replace: true });
        }}
      />
    </div>
  );
}

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import Decimal from "decimal.js";
import {
  AlertTriangle,
  CheckCircle2,
  Link2,
  Printer,
  Send,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  DataTable,
  DocumentCapturePlaceholder,
  FormField,
  MoneyDisplay,
  PageHeader,
  PinPrompt,
  PrintSheet,
  SectionCard,
  StatusPill,
} from "@/components/sarafi";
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
import { BRANCH_IDS, BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import type { HawalaRecord } from "@/mock/hawalas";
import type { InboundFaxScan } from "@/mock/faxes";
import { getBranchNowLabel } from "@/mock/loans";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useFaxesStore } from "@/stores/faxesStore";
import { useHawalaStore } from "@/stores/hawalaStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useRoleStore } from "@/stores/roleStore";

export function FaxesPage() {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const branch = BRANCH_REGISTRY[activeBranchId];
  const role = useRoleStore((s) => s.role);

  const hawalas = useHawalaStore((s) => s.hawalas);
  const outboundMeta = useFaxesStore((s) => s.outboundMeta);
  const inboundScans = useFaxesStore((s) => s.inboundScans);
  const markChitTransmitted = useFaxesStore((s) => s.markChitTransmitted);
  const captureInboundScan = useFaxesStore((s) => s.captureInboundScan);
  const linkInboundScan = useFaxesStore((s) => s.linkInboundScan);

  const printAuditLog = useLedgerStore((s) => s.printAuditLog);
  const printRetryQueue = useLedgerStore((s) => s.printRetryQueue);
  const recordPrintAttempt = useLedgerStore((s) => s.recordPrintAttempt);
  const setSimulatePrinterJam = useLedgerStore((s) => s.setSimulatePrinterJam);
  const reissueFromQueue = useLedgerStore((s) => s.reissueFromQueue);

  // Print Chit modal state
  const [printTarget, setPrintTarget] = useState<HawalaRecord | null>(null);
  const [simulateJamChecked, setSimulateJamChecked] = useState(false);

  // Mark Transmitted PIN state
  const [transmitTarget, setTransmitTarget] = useState<HawalaRecord | null>(
    null,
  );
  const [transmitChannel, setTransmitChannel] = useState<
    "Fax" | "Encrypted Courier"
  >("Fax");

  // Capture / Upload Inbound Scan modal state
  const [captureOpen, setCaptureOpen] = useState(false);
  const [capSenderBranch, setCapSenderBranch] = useState<BranchId>(
    activeBranchId === "UAE" ? "Pakistan" : "UAE",
  );
  const [capRef, setCapRef] = useState("");
  const [capCurrency, setCapCurrency] = useState<CurrencyCode>(
    branch.primaryCurrency,
  );
  const [capAmount, setCapAmount] = useState("");
  const [capFileName, setCapFileName] = useState("scanned-chit.jpg");
  const [capError, setCapError] = useState<string | null>(null);

  // Link Inbound Fax to Payout Leg modal state
  const [linkScanTarget, setLinkScanTarget] = useState<InboundFaxScan | null>(
    null,
  );
  const [selectedHawalaRef, setSelectedHawalaRef] = useState<string>("");
  const [linkPinOpen, setLinkPinOpen] = useState(false);

  const outboundHawalas = useMemo(
    () => hawalas.filter((h) => h.originBranch === activeBranchId),
    [hawalas, activeBranchId],
  );

  const inboundHawalas = useMemo(
    () => hawalas.filter((h) => h.receivingBranch === activeBranchId),
    [hawalas, activeBranchId],
  );

  const branchScans = useMemo(
    () => inboundScans.filter((s) => s.branchId === activeBranchId),
    [inboundScans, activeBranchId],
  );

  const branchRetryItems = useMemo(
    () =>
      printRetryQueue.filter(
        (item) =>
          item.branchId === activeBranchId &&
          item.templateTitle === "Hawala Chit" &&
          item.status === "Pending Retry",
      ),
    [printRetryQueue, activeBranchId],
  );

  const isOriginalPrintedForTarget = useMemo(() => {
    if (!printTarget) return false;
    return printAuditLog.some(
      (e) => e.ref === printTarget.ref && e.mode === "ORIGINAL",
    );
  }, [printAuditLog, printTarget]);

  const handleConfirmPrint = () => {
    if (!printTarget) return;
    if (simulateJamChecked) {
      setSimulatePrinterJam(true);
    }
    const res = recordPrintAttempt(
      activeBranchId,
      printTarget.ref,
      "Hawala Chit",
      role,
    );
    setSimulateJamChecked(false);
    if (res.queued) {
      toast.warning("Printer jam — queued to Print Retry Queue", {
        description: `${printTarget.ref} Hawala Chit added to Print Retry Queue.`,
      });
      setPrintTarget(null);
      return;
    }
    toast.success(`Hawala Chit printed (${res.mode})`, {
      description: `${printTarget.ref} logged in print audit.`,
    });
    if (res.mode === "ORIGINAL") {
      setPrintTarget(null);
    }
  };

  const handleOpenLinkModal = (scan: InboundFaxScan) => {
    setLinkScanTarget(scan);
    const matching =
      inboundHawalas.find((h) => h.ref === scan.statedRef) ??
      inboundHawalas[0];
    setSelectedHawalaRef(matching?.ref ?? "");
  };

  const selectedInboundHawala = useMemo(
    () => inboundHawalas.find((h) => h.ref === selectedHawalaRef) ?? null,
    [inboundHawalas, selectedHawalaRef],
  );

  const linkMismatchWarning = useMemo(() => {
    if (!linkScanTarget || !selectedInboundHawala) return null;
    const issues: string[] = [];
    if (linkScanTarget.statedRef !== selectedInboundHawala.ref) {
      issues.push(
        `Stated ref (${linkScanTarget.statedRef}) differs from selected hawala (${selectedInboundHawala.ref}).`,
      );
    }
    const scanAmt = new Decimal(linkScanTarget.statedAmount.amount);
    const payAmt = new Decimal(selectedInboundHawala.payoutAmount.amount);
    if (
      linkScanTarget.statedAmount.currency !==
        selectedInboundHawala.payoutAmount.currency ||
      !scanAmt.eq(payAmt)
    ) {
      issues.push(
        `Stated amount (${linkScanTarget.statedAmount.currency} ${linkScanTarget.statedAmount.amount}) differs from payout leg (${selectedInboundHawala.payoutAmount.currency} ${selectedInboundHawala.payoutAmount.amount}).`,
      );
    }
    return issues.length > 0 ? issues.join(" ") : null;
  }, [linkScanTarget, selectedInboundHawala]);

  const handleCaptureSubmit = () => {
    if (!capRef.trim()) {
      setCapError("Stated Hawala Ref is required.");
      return;
    }
    const res = captureInboundScan({
      branchId: activeBranchId,
      senderBranch: capSenderBranch,
      statedRef: capRef,
      currency: capCurrency,
      amountStr: capAmount,
      fileName: capFileName,
    });
    if (!res.ok) {
      setCapError(res.error);
      return;
    }
    toast.success("Inbound scan captured", {
      description: `${res.scan.id} added as Unlinked.`,
    });
    setCapError(null);
    setCapRef("");
    setCapAmount("");
    setCaptureOpen(false);
  };

  const handleConfirmLink = () => {
    if (!linkScanTarget || !selectedInboundHawala) return;
    const res = linkInboundScan(
      linkScanTarget.id,
      selectedInboundHawala.ref,
      role,
    );
    if (!res.ok) {
      toast.error("Failed to link scan", { description: res.error });
      return;
    }
    toast.success("Inbound chit linked", {
      description: `${res.scan.id} linked to ${selectedInboundHawala.ref}. Timeline updated.`,
    });
    setLinkScanTarget(null);
  };

  const outboundColumns: ColumnDef<HawalaRecord, unknown>[] = [
    {
      id: "ref",
      header: "Hawala Ref",
      cell: ({ row }) => (
        <span className="font-mono text-xs font-medium">
          {row.original.ref}
        </span>
      ),
    },
    {
      id: "route",
      header: "Destination",
      cell: ({ row }) => (
        <span className="text-xs">
          {BRANCH_REGISTRY[row.original.receivingBranch].label}
        </span>
      ),
    },
    {
      id: "sender",
      header: "Sender / Beneficiary",
      cell: ({ row }) => (
        <div>
          <p className="text-sm font-medium">{row.original.senderName}</p>
          <p className="text-xs text-muted-foreground">
            To: {row.original.beneficiary.name}
          </p>
        </div>
      ),
    },
    {
      id: "payoutAmount",
      header: () => <span className="block text-right">Payout Amount</span>,
      cell: ({ row }) => (
        <MoneyDisplay value={row.original.payoutAmount} alignRight />
      ),
    },
    {
      id: "printState",
      header: "Chit Print",
      cell: ({ row }) => {
        const printed = printAuditLog.some(
          (e) => e.ref === row.original.ref && e.mode === "ORIGINAL",
        );
        return (
          <span className="text-xs text-muted-foreground">
            {printed ? "ORIGINAL printed" : "Not printed"}
          </span>
        );
      },
    },
    {
      id: "transmission",
      header: "Transmission",
      cell: ({ row }) => {
        const meta = outboundMeta[row.original.ref];
        const status = meta?.transmissionStatus ?? "Pending transmission";
        return (
          <div>
            <StatusPill preset={status} />
            {meta?.transmittedAt ? (
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {meta.channel} · {meta.transmittedAt}
              </p>
            ) : null}
          </div>
        );
      },
    },
    {
      id: "actions",
      header: () => <span className="block text-right">Actions</span>,
      cell: ({ row }) => {
        const h = row.original;
        const status =
          outboundMeta[h.ref]?.transmissionStatus ?? "Pending transmission";
        return (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs gap-1"
              onClick={() => {
                setSimulateJamChecked(false);
                setPrintTarget(h);
              }}
            >
              <Printer className="h-3 w-3" />
              Print Chit
            </Button>
            {status === "Pending transmission" ? (
              <Button
                type="button"
                size="sm"
                className="h-7 px-2 text-xs gap-1"
                onClick={() => setTransmitTarget(h)}
              >
                <Send className="h-3 w-3" />
                Mark Transmitted
              </Button>
            ) : null}
          </div>
        );
      },
    },
  ];

  const inboundColumns: ColumnDef<InboundFaxScan, unknown>[] = [
    {
      id: "id",
      header: "Scan ID",
      cell: ({ row }) => (
        <span className="font-mono text-xs font-medium">{row.original.id}</span>
      ),
    },
    {
      id: "receivedAt",
      header: "Received",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {row.original.receivedAt}
        </span>
      ),
    },
    {
      id: "senderBranch",
      header: "From Branch",
      cell: ({ row }) => (
        <span className="text-xs">
          {BRANCH_REGISTRY[row.original.senderBranch].label}
        </span>
      ),
    },
    {
      id: "statedRef",
      header: "Stated Ref",
      cell: ({ row }) => (
        <span className="font-mono text-xs">{row.original.statedRef}</span>
      ),
    },
    {
      id: "statedAmount",
      header: () => <span className="block text-right">Stated Amount</span>,
      cell: ({ row }) => (
        <MoneyDisplay value={row.original.statedAmount} alignRight />
      ),
    },
    {
      id: "fileName",
      header: "Scan File",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {row.original.fileName}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => {
        const s = row.original;
        return (
          <div>
            <StatusPill preset={s.status} />
            {s.linkedHawalaRef ? (
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Linked to {s.linkedHawalaRef}
              </p>
            ) : null}
          </div>
        );
      },
    },
    {
      id: "actions",
      header: () => <span className="block text-right">Actions</span>,
      cell: ({ row }) => {
        const s = row.original;
        return (
          <div className="text-right">
            {s.status === "Unlinked" ? (
              <Button
                type="button"
                size="sm"
                className="h-7 px-2 text-xs gap-1"
                onClick={() => handleOpenLinkModal(s)}
              >
                <Link2 className="h-3 w-3" />
                Link to Payout Leg
              </Button>
            ) : (
              <span className="text-xs text-emerald-700 inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Linked
              </span>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="BR-08 · Hawala Chits & Faxes"
        description={`${branch.label} (${branch.utcOffsetLabel}) · Outbound chit printing, transmission tracking, and inbound scan linking`}
        breadcrumbs={[
          { label: "Branch", to: "/branch/dashboard" },
          { label: "Hawala Chits & Faxes" },
        ]}
      />

      {/* S1: Outbound Hawala Chits */}
      <SectionCard
        title="1. Outbound Hawala Chits"
        description="Mandatory ORIGINAL chit print on first print (no Skip button); subsequent prints produce COPY / REPRINT."
      >
        <DataTable<HawalaRecord, unknown>
          columns={outboundColumns}
          data={outboundHawalas}
          emptyTitle="No outbound hawala chits"
          emptyDescription="Create a hawala transfer from this branch to generate an outbound chit."
        />

        {branchRetryItems.length > 0 ? (
          <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-amber-900">
                Print Retry Queue ({branchRetryItems.length} pending Hawala Chit)
              </p>
            </div>
            <div className="space-y-1.5">
              {branchRetryItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded bg-white/80 px-3 py-2 text-xs border border-amber-200"
                >
                  <div>
                    <span className="font-mono font-medium">{item.ref}</span>
                    <span className="text-muted-foreground ml-2">
                      Requested {item.requestedAt} by {item.requestedBy}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs"
                    onClick={() => {
                      reissueFromQueue(item.id, role);
                      toast.success("Chit re-issued from Print Retry Queue", {
                        description: `${item.ref} marked re-issued.`,
                      });
                    }}
                  >
                    Re-issue Copy
                  </Button>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </SectionCard>

      {/* S2: Inbound Fax / Chit Scans */}
      <SectionCard
        title="2. Inbound Fax / Chit Scans"
        description="Match incoming faxed/couriered chits from originating branches to inbound payout legs."
        actions={
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => {
              setCapSenderBranch(activeBranchId === "UAE" ? "Pakistan" : "UAE");
              setCapCurrency(branch.primaryCurrency);
              setCapError(null);
              setCaptureOpen(true);
            }}
          >
            <Upload className="h-4 w-4" />
            Capture / Upload
          </Button>
        }
      >
        <DataTable<InboundFaxScan, unknown>
          columns={inboundColumns}
          data={branchScans}
          emptyTitle="No inbound scans"
          emptyDescription="Capture or upload an incoming hawala chit scan."
        />
      </SectionCard>

      {/* Print Chit Dialog (Mandatory ORIGINAL — no Skip button on first print) */}
      <Dialog
        open={printTarget !== null}
        onOpenChange={(open) => {
          if (!open && isOriginalPrintedForTarget) {
            setPrintTarget(null);
          }
        }}
      >
        <DialogContent
          showCloseButton={isOriginalPrintedForTarget}
          onEscapeKeyDown={(e) => {
            if (!isOriginalPrintedForTarget) e.preventDefault();
          }}
          onPointerDownOutside={(e) => {
            if (!isOriginalPrintedForTarget) e.preventDefault();
          }}
          className="max-w-3xl max-h-[90vh] flex flex-col"
        >
          <DialogHeader>
            <DialogTitle>
              Hawala Chit —{" "}
              {isOriginalPrintedForTarget ? "COPY / REPRINT" : "ORIGINAL"}
            </DialogTitle>
            <DialogDescription>
              {isOriginalPrintedForTarget
                ? "Original chit was already printed. Printing again produces a COPY / REPRINT."
                : "Mandatory first print: ORIGINAL hawala chit cannot be skipped."}
            </DialogDescription>
          </DialogHeader>

          {printTarget ? (
            <div className="flex-1 overflow-y-auto rounded-md border border-border bg-slate-100 p-4">
              <PrintSheet
                title="Hawala Transmission Chit"
                referenceCode={printTarget.ref}
                branchLabel={branch.label}
                timestamp={getBranchNowLabel(activeBranchId)}
                watermark={
                  isOriginalPrintedForTarget ? "COPY / REPRINT" : "ORIGINAL"
                }
                printCustomerCopy={false}
                printOfficeCopy={true}
              >
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500">Origin Branch:</span>{" "}
                    <span className="font-medium">
                      {BRANCH_REGISTRY[printTarget.originBranch].label}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Receiving Branch:</span>{" "}
                    <span className="font-medium">
                      {BRANCH_REGISTRY[printTarget.receivingBranch].label}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Sender:</span>{" "}
                    <span className="font-medium">{printTarget.senderName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Beneficiary:</span>{" "}
                    <span className="font-medium">
                      {printTarget.beneficiary.name} (
                      {printTarget.beneficiary.cityOrIban})
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Payout Amount:</span>{" "}
                    <span className="font-semibold">
                      {printTarget.payoutAmount.currency}{" "}
                      {printTarget.payoutAmount.amount}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Pickup Code:</span>{" "}
                    <span className="font-mono font-semibold">
                      {printTarget.pickupCode}
                    </span>
                  </div>
                </div>
              </PrintSheet>
            </div>
          ) : null}

          <DialogFooter className="flex-wrap items-center justify-between gap-2 sm:justify-between">
            <div className="flex items-center gap-2">
              <Checkbox
                id="sim-chit-jam"
                checked={simulateJamChecked}
                onCheckedChange={(v) => setSimulateJamChecked(Boolean(v))}
              />
              <Label htmlFor="sim-chit-jam" className="text-xs cursor-pointer">
                Simulate printer jam (send to Print Retry Queue)
              </Label>
            </div>
            <div className="flex items-center gap-2">
              {isOriginalPrintedForTarget ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPrintTarget(null)}
                >
                  Close
                </Button>
              ) : null}
              <Button type="button" className="gap-1.5" onClick={handleConfirmPrint}>
                <Printer className="h-4 w-4" />
                {isOriginalPrintedForTarget
                  ? "Print COPY / REPRINT"
                  : "Print ORIGINAL"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Mark Transmitted Staff PIN */}
      <PinPrompt
        open={transmitTarget !== null}
        onOpenChange={(open) => {
          if (!open) setTransmitTarget(null);
        }}
        variant="Staff PIN"
        title="Staff PIN — Mark Chit Transmitted"
        reason={
          transmitTarget
            ? `Mark outbound chit ${transmitTarget.ref} as transmitted via ${transmitChannel}.`
            : ""
        }
        onVerified={() => {
          if (!transmitTarget) return;
          markChitTransmitted(
            activeBranchId,
            transmitTarget.ref,
            role,
            transmitChannel,
          );
          toast.success("Chit marked transmitted", {
            description: `${transmitTarget.ref} updated and logged to timeline.`,
          });
          setTransmitChannel("Fax");
          setTransmitTarget(null);
        }}
      />

      {/* Capture / Upload Inbound Scan Dialog */}
      <Dialog open={captureOpen} onOpenChange={setCaptureOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Capture / Upload Inbound Hawala Scan</DialogTitle>
            <DialogDescription>
              Log a newly received fax or encrypted courier chit scan for{" "}
              {branch.label}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Sender Branch" required>
                <Select
                  value={capSenderBranch}
                  onValueChange={(v) => setCapSenderBranch(v as BranchId)}
                >
                  <SelectTrigger aria-label="Sender branch">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BRANCH_IDS.filter((id) => id !== activeBranchId).map(
                      (id) => (
                        <SelectItem key={id} value={id}>
                          {BRANCH_REGISTRY[id].label}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Stated Hawala Ref" required>
                <Input
                  placeholder="e.g., HWL-301"
                  value={capRef}
                  onChange={(e) => setCapRef(e.target.value)}
                  aria-label="Stated hawala ref"
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField label="Currency" required>
                <Select
                  value={capCurrency}
                  onValueChange={(v) => setCapCurrency(v as CurrencyCode)}
                >
                  <SelectTrigger aria-label="Scan currency">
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

              <FormField label="Stated Amount" required>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={capAmount}
                  onChange={(e) => setCapAmount(e.target.value)}
                  aria-label="Stated amount"
                />
              </FormField>
            </div>

            <DocumentCapturePlaceholder
              label="Inbound Fax / Chit Image"
              hint="Simulate capturing or uploading the scanned chit."
              onCaptured={(method) =>
                setCapFileName(`inbound-${method.toLowerCase()}.jpg`)
              }
            />

            {capError ? (
              <p className="text-xs font-medium text-red-600">{capError}</p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCaptureOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={handleCaptureSubmit}>
              Save Unlinked Scan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Link Inbound Fax to Payout Leg Modal */}
      <Dialog
        open={linkScanTarget !== null}
        onOpenChange={(open) => {
          if (!open) setLinkScanTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Link Inbound Fax to Payout Leg</DialogTitle>
            <DialogDescription>
              Compare the scanned chit details with an inbound hawala payout leg
              before linking.
            </DialogDescription>
          </DialogHeader>

          {linkScanTarget ? (
            <div className="space-y-4 py-1">
              <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs space-y-1">
                <p>
                  <span className="text-muted-foreground">Scan ID:</span>{" "}
                  <span className="font-mono font-semibold">
                    {linkScanTarget.id}
                  </span>{" "}
                  ({linkScanTarget.fileName})
                </p>
                <p>
                  <span className="text-muted-foreground">From:</span>{" "}
                  {BRANCH_REGISTRY[linkScanTarget.senderBranch].label} ·{" "}
                  <span className="text-muted-foreground">Stated Ref:</span>{" "}
                  <span className="font-mono">{linkScanTarget.statedRef}</span>{" "}
                  ·{" "}
                  <span className="text-muted-foreground">Stated Amount:</span>{" "}
                  <span className="font-semibold">
                    {linkScanTarget.statedAmount.currency}{" "}
                    {linkScanTarget.statedAmount.amount}
                  </span>
                </p>
              </div>

              <FormField label="Select Inbound Hawala Payout Leg" required>
                <Select
                  value={selectedHawalaRef}
                  onValueChange={setSelectedHawalaRef}
                >
                  <SelectTrigger aria-label="Select inbound hawala">
                    <SelectValue placeholder="Choose inbound hawala..." />
                  </SelectTrigger>
                  <SelectContent>
                    {inboundHawalas.map((h) => (
                      <SelectItem key={h.ref} value={h.ref}>
                        {h.ref} — {h.beneficiary.name} ({h.payoutAmount.currency}{" "}
                        {h.payoutAmount.amount})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              {linkMismatchWarning ? (
                <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      Amount / Reference Mismatch Warning
                    </p>
                    <p className="mt-0.5 text-amber-800">
                      {linkMismatchWarning}
                    </p>
                  </div>
                </div>
              ) : selectedInboundHawala ? (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>
                    Ref and payout amount match {selectedInboundHawala.ref}.
                  </span>
                </div>
              ) : null}
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setLinkScanTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!selectedInboundHawala}
              onClick={() => setLinkPinOpen(true)}
            >
              Confirm & Enter Staff PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={linkPinOpen}
        onOpenChange={setLinkPinOpen}
        variant="Staff PIN"
        title="Staff PIN — Link Inbound Chit"
        reason={
          linkScanTarget && selectedInboundHawala
            ? `Link scan ${linkScanTarget.id} to ${selectedInboundHawala.ref}.`
            : ""
        }
        onVerified={handleConfirmLink}
      />
    </div>
  );
}

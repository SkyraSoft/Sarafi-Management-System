import { useState, type ReactNode } from "react";
import { Printer } from "lucide-react";
import { BRAND_CONFIG } from "@/config/brand";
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
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface PrintSheetProps {
  title: string;
  referenceCode?: string;
  branchLabel?: string;
  timestamp?: string;
  watermark?: "ORIGINAL" | "COPY / REPRINT" | "NONE";
  printCustomerCopy?: boolean;
  printOfficeCopy?: boolean;
  children: ReactNode;
  className?: string;
}

interface CopyBlockProps {
  copyLabel: "Customer Copy" | "Office Copy";
  title: string;
  referenceCode?: string;
  branchLabel?: string;
  timestamp?: string;
  watermark: "ORIGINAL" | "COPY / REPRINT" | "NONE";
  children: ReactNode;
}

function CopyBlock({
  copyLabel,
  title,
  referenceCode,
  branchLabel,
  timestamp,
  watermark,
  children,
}: CopyBlockProps) {
  return (
    <section className="relative overflow-hidden rounded border border-slate-300 bg-white p-5 text-slate-900">
      {watermark !== "NONE" ? (
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center"
        >
          <span className="-rotate-24 text-4xl font-bold tracking-[0.25em] text-slate-900/[0.06] uppercase">
            {watermark}
          </span>
        </div>
      ) : null}

      <div className="relative z-10">
        <header className="flex items-start justify-between border-b border-slate-200 pb-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">
              {BRAND_CONFIG.productName}
            </p>
            <h3 className="text-base font-semibold text-slate-900">
              {BRAND_CONFIG.businessName}
            </h3>
            {branchLabel ? (
              <p className="text-xs text-slate-600">{branchLabel}</p>
            ) : null}
          </div>
          <div className="text-right">
            <span className="inline-block rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-700">
              {copyLabel}
            </span>
            <p className="mt-1 text-sm font-semibold text-slate-900">{title}</p>
            {referenceCode ? (
              <p className="text-xs font-mono text-slate-600">{referenceCode}</p>
            ) : null}
            {timestamp ? (
              <p className="text-[11px] font-mono text-slate-500">{timestamp}</p>
            ) : null}
          </div>
        </header>

        <div className="mt-3 text-xs leading-relaxed text-slate-800">{children}</div>

        <footer className="mt-4 flex items-center justify-between border-t border-dashed border-slate-200 pt-2 text-[11px] text-slate-500">
          <span>PROTOTYPE — mock receipt, not for operational use</span>
          <span>
            {copyLabel === "Office Copy"
              ? "Signature (optional): __________________"
              : "Authorised by Staff PIN"}
          </span>
        </footer>
      </div>
    </section>
  );
}

export function PrintSheet({
  title,
  referenceCode,
  branchLabel,
  timestamp,
  watermark = "ORIGINAL",
  printCustomerCopy = true,
  printOfficeCopy = true,
  children,
  className,
}: PrintSheetProps) {
  return (
    <div
      className={cn(
        "print-only-container mx-auto w-full max-w-[210mm] bg-white p-4 text-slate-900 space-y-4",
        className,
      )}
    >
      {printCustomerCopy ? (
        <CopyBlock
          copyLabel="Customer Copy"
          title={title}
          referenceCode={referenceCode}
          branchLabel={branchLabel}
          timestamp={timestamp}
          watermark={watermark}
        >
          {children}
        </CopyBlock>
      ) : null}

      {printCustomerCopy && printOfficeCopy ? (
        <div className="border-t border-dashed border-slate-300 my-2" />
      ) : null}

      {printOfficeCopy ? (
        <CopyBlock
          copyLabel="Office Copy"
          title={title}
          referenceCode={referenceCode}
          branchLabel={branchLabel}
          timestamp={timestamp}
          watermark={watermark}
        >
          {children}
        </CopyBlock>
      ) : null}
    </div>
  );
}

export interface PrintDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  referenceCode?: string;
  branchLabel?: string;
  timestamp?: string;
  watermark?: "ORIGINAL" | "COPY / REPRINT" | "NONE";
  defaultCustomerCopy?: boolean;
  defaultOfficeCopy?: boolean;
  skipLabel?: string;
  onPrintConfirm?: () => void;
  children: ReactNode;
}

export function PrintDialog({
  open,
  onOpenChange,
  title,
  referenceCode,
  branchLabel,
  timestamp,
  watermark = "ORIGINAL",
  defaultCustomerCopy = true,
  defaultOfficeCopy = true,
  skipLabel = "Close",
  onPrintConfirm,
  children,
}: PrintDialogProps) {
  const [customerCopy, setCustomerCopy] = useState(defaultCustomerCopy);
  const [officeCopy, setOfficeCopy] = useState(defaultOfficeCopy);

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setCustomerCopy(defaultCustomerCopy);
      setOfficeCopy(defaultOfficeCopy);
    }
    onOpenChange(next);
  };

  const handlePrint = () => {
    if (!customerCopy && !officeCopy) return;
    onPrintConfirm?.();
    window.print();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
        <DialogHeader className="no-print">
          <DialogTitle>Print Preview — {title}</DialogTitle>
          <DialogDescription>
            Choose which receipt copies to include on the A4 portrait sheet.
          </DialogDescription>
        </DialogHeader>

        <div className="no-print flex flex-wrap items-center gap-6 rounded-md border border-border bg-muted/30 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Checkbox
              id="print-customer-copy"
              checked={customerCopy}
              onCheckedChange={(checked) => setCustomerCopy(Boolean(checked))}
            />
            <Label htmlFor="print-customer-copy" className="text-sm cursor-pointer">
              Customer Copy
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="print-office-copy"
              checked={officeCopy}
              onCheckedChange={(checked) => setOfficeCopy(Boolean(checked))}
            />
            <Label htmlFor="print-office-copy" className="text-sm cursor-pointer">
              Office Copy
            </Label>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto rounded-md border border-border bg-slate-100 p-4">
          {!customerCopy && !officeCopy ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              Select at least one copy to preview and print.
            </div>
          ) : (
            <PrintSheet
              title={title}
              referenceCode={referenceCode}
              branchLabel={branchLabel}
              timestamp={timestamp}
              watermark={watermark}
              printCustomerCopy={customerCopy}
              printOfficeCopy={officeCopy}
            >
              {children}
            </PrintSheet>
          )}
        </div>

        <DialogFooter className="no-print">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
          >
            {skipLabel}
          </Button>
          <Button
            type="button"
            className="gap-1.5"
            disabled={!customerCopy && !officeCopy}
            onClick={handlePrint}
          >
            <Printer className="h-4 w-4" />
            Print
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

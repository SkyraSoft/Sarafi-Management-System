import { useMemo } from "react";
import { Printer } from "lucide-react";
import { toast } from "sonner";
import { PrintSheet } from "@/components/sarafi";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BRAND_CONFIG } from "@/config/brand";
import { BRANCH_REGISTRY } from "@/config/branches";
import { CURRENCY_CODES } from "@/config/currencies";
import { formatMoney } from "@/lib/money";
import type { BusinessDayRecord } from "@/stores/businessDayStore";
import { useBusinessDayStore } from "@/stores/businessDayStore";
import { useCashStore } from "@/stores/cashStore";
import { useLedgerStore } from "@/stores/ledgerStore";

export function ClosingPackDialog({
  day,
  onClose,
}: {
  day: BusinessDayRecord | null;
  onClose: () => void;
}) {
  const markPackOriginalPrinted = useBusinessDayStore(
    (s) => s.markPackOriginalPrinted,
  );
  const transactionsByBranch = useLedgerStore((s) => s.transactionsByBranch);
  const recordPrintAttempt = useLedgerStore((s) => s.recordPrintAttempt);
  const movements = useCashStore((s) => s.movements);

  const opsByCurrency = useMemo(() => {
    if (!day) return null;
    const txns = transactionsByBranch[day.branch] ?? [];
    const endMs = day.closedAtMs ?? Date.now();
    const inWindow = txns.filter(
      (t) => t.createdAtMs >= day.openedAtMs && t.createdAtMs <= endMs,
    );
    const map: Record<string, Record<string, number>> = {
      AED: {},
      PKR: {},
      SAR: {},
    };
    for (const t of inWindow) {
      const ccy = t.primaryAmount.currency;
      map[ccy][t.type] = (map[ccy][t.type] ?? 0) + 1;
    }
    return map;
  }, [day, transactionsByBranch]);

  const branchMovementCount = useMemo(() => {
    if (!day) return 0;
    return movements.filter((m) => m.branch === day.branch).length;
  }, [day, movements]);

  if (!day) return null;

  const branch = BRANCH_REGISTRY[day.branch];
  const isReprint = day.packOriginalPrinted;
  const watermark: "ORIGINAL" | "COPY / REPRINT" = isReprint
    ? "COPY / REPRINT"
    : "ORIGINAL";

  const handlePrint = () => {
    const res = recordPrintAttempt(
      day.branch,
      day.id,
      "A4 Daily Closing Pack",
      day.closedBy ?? "Branch Manager",
    );
    if (res.queued) {
      toast.warning("Printer jam simulated — added to Print Retry Queue");
      onClose();
      return;
    }
    if (!day.packOriginalPrinted) {
      markPackOriginalPrinted(day.branch, day.id);
    }
    toast.success(`A4 Closing Pack printed (${res.mode})`);
    onClose();
  };

  return (
    <Dialog
      open={Boolean(day)}
      onOpenChange={(open) => {
        // Mandatory ORIGINAL print cannot be skipped until printed (unless reprint)
        if (!open && day.packOriginalPrinted) {
          onClose();
        }
      }}
    >
      <DialogContent
        className="max-w-3xl max-h-[90vh] overflow-y-auto"
        onEscapeKeyDown={(e) => {
          if (!day.packOriginalPrinted) e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (!day.packOriginalPrinted) e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>
            A4 Daily Closing Pack — {day.id} ({watermark})
          </DialogTitle>
          <DialogDescription>
            {isReprint
              ? "Reprint copy — watermarked COPY / REPRINT in Print Audit Log."
              : "Mandatory internal closing document. Print ORIGINAL to complete closing."}
          </DialogDescription>
        </DialogHeader>

        <PrintSheet
          title="A4 Daily Closing Pack"
          referenceCode={day.id}
          branchLabel={branch.label}
          timestamp={`${day.openingDate} · Closed ${day.closedAt ?? "—"}`}
          watermark={watermark}
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded border border-slate-200 p-2.5">
              <div>
                <p className="text-slate-500">Business</p>
                <p className="font-semibold">{BRAND_CONFIG.businessName}</p>
              </div>
              <div>
                <p className="text-slate-500">Opening Date</p>
                <p className="font-mono font-semibold">{day.openingDate}</p>
              </div>
              <div>
                <p className="text-slate-500">Opened At</p>
                <p className="font-mono">{day.openedAt}</p>
              </div>
              <div>
                <p className="text-slate-500">Closed At</p>
                <p className="font-mono">{day.closedAt ?? "—"}</p>
              </div>
            </div>

            {CURRENCY_CODES.map((ccy) => {
              const counts = day.closingCounts?.[ccy] ?? [];
              const faraqs = day.faraqEntries.filter((f) => f.currency === ccy);
              const banks = day.bankMismatches.filter((b) => b.currency === ccy);
              const cits = day.citCarried.filter((c) => c.currency === ccy);
              const ops = opsByCurrency?.[ccy] ?? {};
              const opEntries = Object.entries(ops);

              return (
                <div
                  key={ccy}
                  className="rounded border border-slate-200 p-3 space-y-2"
                >
                  <p className="font-semibold text-slate-900">
                    {ccy} — Separate Currency Section
                  </p>

                  {counts.length > 0 ? (
                    <table className="w-full text-[11px] border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-1 text-left">Location</th>
                          <th className="py-1 text-right">System</th>
                          <th className="py-1 text-right">Counted</th>
                          <th className="py-1 text-right">Faraq</th>
                        </tr>
                      </thead>
                      <tbody>
                        {counts.map((c) => (
                          <tr key={c.locationLabel} className="border-b border-slate-100">
                            <td className="py-1">{c.locationLabel}</td>
                            <td className="py-1 text-right font-mono">
                              {formatMoney(c.systemTotal)}
                            </td>
                            <td className="py-1 text-right font-mono">
                              {formatMoney(c.countedTotal)}
                            </td>
                            <td className="py-1 text-right font-mono">
                              {formatMoney(c.diff)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      Physical counts matched system figures.
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-500">Faraq: </span>
                      {faraqs.length === 0
                        ? "None"
                        : faraqs
                            .map((f) => `${f.location} (${f.direction} ${formatMoney(f.diff)})`)
                            .join(", ")}
                    </div>
                    <div>
                      <span className="text-slate-500">Bank Mismatches: </span>
                      {banks.length === 0
                        ? "None"
                        : banks
                            .map((b) => `${b.accountName} (${formatMoney(b.diff)})`)
                            .join(", ")}
                    </div>
                    <div>
                      <span className="text-slate-500">Open CIT Carried: </span>
                      {cits.length === 0
                        ? "None"
                        : cits.map((c) => `${c.ref} (${formatMoney(c.amount)})`).join(", ")}
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-600">
                    <span className="font-medium">Operations ({ccy}): </span>
                    {opEntries.length === 0
                      ? "0 ledger transactions in window"
                      : opEntries.map(([t, n]) => `${t}: ${n}`).join(" · ")}
                  </div>
                </div>
              );
            })}

            <div className="rounded border border-slate-200 bg-slate-50 p-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span>
                Vault / Bank / Borrowing Movement Log Entries: {branchMovementCount}
              </span>
              <span className="font-medium">
                Faraq logged as Pending HQ Investigation
              </span>
            </div>

            <div className="border-t border-slate-200 pt-2 flex justify-between text-[11px] text-slate-700">
              <span>
                Closed by {day.closedBy ?? "Branch Manager"} — Manager PIN recorded
              </span>
              <span>Status: {day.status}</span>
            </div>
          </div>
        </PrintSheet>

        <DialogFooter className="gap-2">
          {isReprint ? (
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
          ) : null}
          <Button type="button" className="gap-1.5" onClick={handlePrint}>
            <Printer className="h-4 w-4" />
            {isReprint ? "Print COPY / REPRINT" : "Print ORIGINAL"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

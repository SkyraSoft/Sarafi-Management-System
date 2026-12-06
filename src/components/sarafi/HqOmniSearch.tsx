import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { BRANCH_IDS } from "@/config/branches";
import { maskIdNumber } from "@/mock/customers";
import { useCommitmentsStore } from "@/stores/commitmentsStore";
import { useCustomersStore } from "@/stores/customersStore";
import { useExpensesStore } from "@/stores/expensesStore";
import { useHawalaStore } from "@/stores/hawalaStore";
import { useHqFinanceStore } from "@/stores/hqFinanceStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useLoansStore } from "@/stores/loansStore";
import { useRecallStore } from "@/stores/recallStore";
import { useWireStore } from "@/stores/wireStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

interface OmniResult {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  branch: string;
  to: string;
}

export function HqOmniSearch() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const customersByBranch = useCustomersStore((s) => s.customersByBranch);
  const transactionsByBranch = useLedgerStore((s) => s.transactionsByBranch);
  const hawalas = useHawalaStore((s) => s.hawalas);
  const loansByBranch = useLoansStore((s) => s.loansByBranch);
  const commitments = useCommitmentsStore((s) => s.commitments);
  const wires = useWireStore((s) => s.items);
  const expenses = useExpensesStore((s) => s.expenses);
  const recalls = useRecallStore((s) => s.recalls);
  const acquisitions = useHqFinanceStore((s) => s.acquisitions);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const results = useMemo<OmniResult[]>(() => {
    const q = query.trim().toLowerCase();
    const out: OmniResult[] = [];
    const match = (...fields: Array<string | undefined>) =>
      !q || fields.some((f) => (f ?? "").toLowerCase().includes(q));

    for (const bId of BRANCH_IDS) {
      for (const c of customersByBranch[bId] ?? []) {
        const masked = maskIdNumber(c.idNumber);
        if (
          match(
            c.id,
            c.fullName,
            c.email,
            c.contactNumber,
            c.whatsappNumber,
            masked,
            c.idNumber,
          )
        ) {
          out.push({
            id: `cust-${c.id}`,
            group: "Customers",
            title: `${c.fullName} (${c.id})`,
            subtitle: `${c.email} · ${c.contactNumber || c.whatsappNumber || "—"} · ID ${masked}`,
            branch: c.branchId,
            to: `/admin/customers/${c.id}`,
          });
        }
      }
    }

    for (const bId of BRANCH_IDS) {
      for (const t of transactionsByBranch[bId] ?? []) {
        if (match(t.ref, t.type, t.customerName, t.walkInParty?.fullName)) {
          out.push({
            id: `txn-${t.id}`,
            group: "Transactions (TXN-)",
            title: `${t.ref} · ${t.type}`,
            subtitle: `${t.customerName ?? t.walkInParty?.fullName ?? "Walk-In"} · ${t.primaryAmount.currency} ${t.primaryAmount.amount}`,
            branch: bId,
            to: `/admin/ledgers`,
          });
        }
      }
    }

    for (const h of hawalas) {
      if (match(h.ref, h.senderName, h.beneficiary.name, h.pickupCode)) {
        out.push({
          id: `hw-${h.id}`,
          group: "Hawalas (HW-)",
          title: `${h.ref} (${h.originBranch} → ${h.receivingBranch})`,
          subtitle: `${h.senderName} → ${h.beneficiary.name} · ${h.sourceAmount.currency} ${h.sourceAmount.amount}`,
          branch: h.originBranch,
          to: `/admin/transfers`,
        });
      }
    }

    for (const bId of BRANCH_IDS) {
      for (const l of loansByBranch[bId] ?? []) {
        if (match(l.ref, l.customerName, l.customerId, l.kind)) {
          out.push({
            id: `lr-${l.id}`,
            group: "Loans (LR-)",
            title: `${l.ref} · ${l.kind}`,
            subtitle: `${l.customerName} · ${l.remainingPrincipal.currency} ${l.remainingPrincipal.amount} remaining`,
            branch: l.originBranch,
            to: `/admin/customers/${l.customerId}`,
          });
        }
      }
    }

    for (const fc of commitments) {
      if (match(fc.ref, fc.customerName, fc.customerId)) {
        out.push({
          id: `fc-${fc.id}`,
          group: "Commitments (FC-)",
          title: `${fc.ref} · ${fc.status}`,
          subtitle: `${fc.customerName} · ${fc.requestedAmount.currency} ${fc.requestedAmount.amount}`,
          branch: fc.branch,
          to: `/admin/transfers/queue`,
        });
      }
    }

    for (const w of wires) {
      if (match(w.id, w.hawalaRef ?? undefined, w.beneficiary, w.manualBankRef)) {
        out.push({
          id: `wr-${w.id}`,
          group: "Bank Wires (WR-)",
          title: `${w.id} · ${w.status}`,
          subtitle: `${w.beneficiary} · ${w.amount.currency} ${w.amount.amount}`,
          branch: w.branch,
          to: `/admin/transfers/queue`,
        });
      }
    }

    for (const ex of expenses) {
      if (match(ex.id, ex.category, ex.description)) {
        out.push({
          id: `ex-${ex.id}`,
          group: "Expenses (EX-)",
          title: `${ex.id} · ${ex.category}`,
          subtitle: `${ex.description} · ${ex.amount.currency} ${ex.amount.amount}`,
          branch: ex.branchId,
          to: `/admin/expenses`,
        });
      }
    }

    for (const rc of recalls) {
      if (match(rc.ref, rc.hawalaRef, rc.reason)) {
        out.push({
          id: `rc-${rc.id}`,
          group: "Recalls (RC-)",
          title: `${rc.ref} (${rc.hawalaRef})`,
          subtitle: `${rc.status} · ${rc.exactSourceRefund.currency} ${rc.exactSourceRefund.amount}`,
          branch: rc.originBranch,
          to: `/admin/transfers/queue`,
        });
      }
    }

    for (const inv of acquisitions) {
      if (match(inv.ref, inv.supplier, inv.currency)) {
        out.push({
          id: `in-${inv.id}`,
          group: "Inventory (IN-)",
          title: `${inv.ref} · ${inv.currency} ${inv.acquiredAmount.amount}`,
          subtitle: `Supplier: ${inv.supplier} · WAC ${inv.resultingWac}`,
          branch: "HQ",
          to: `/admin/inventory`,
        });
      }
    }

    return q ? out.slice(0, 30) : out.slice(0, 18);
  }, [
    query,
    customersByBranch,
    transactionsByBranch,
    hawalas,
    loansByBranch,
    commitments,
    wires,
    expenses,
    recalls,
    acquisitions,
  ]);

  const grouped = useMemo(() => {
    const map = new Map<string, OmniResult[]>();
    for (const r of results) {
      const list = map.get(r.group) ?? [];
      list.push(r);
      map.set(r.group, list);
    }
    return [...map.entries()];
  }, [results]);

  const safeIndex = results.length > 0 ? Math.min(activeIndex, results.length - 1) : 0;

  const handleSelect = (item: OmniResult) => {
    setOpen(false);
    setQuery("");
    navigate(item.to);
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        data-testid="hq-omni-search-trigger"
        className="h-8 gap-2 text-xs text-muted-foreground"
        onClick={() => {
          setActiveIndex(0);
          setOpen(true);
        }}
      >
        <Search className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden md:inline">Search customers &amp; refs</span>
        <kbd className="hidden lg:inline-block rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-mono">
          Ctrl+K
        </kbd>
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery("");
        }}
      >
        <DialogContent className="max-w-2xl p-0 overflow-hidden">
          <DialogHeader className="px-4 pt-4 pb-2 border-b border-border">
            <DialogTitle className="text-sm">HQ Global Omni-Search</DialogTitle>
            <DialogDescription className="text-xs">
              Search customers (name, email, contact, masked ID) and references (TXN-, HW-, LR-, FC-, WR-, EX-, RC-, IN-) across all branches.
            </DialogDescription>
            <div className="pt-2">
              <Input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActiveIndex((i) => (results.length > 0 ? (i + 1) % results.length : 0));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActiveIndex((i) =>
                      results.length > 0 ? (i - 1 + results.length) % results.length : 0,
                    );
                  } else if (e.key === "Enter" && results[safeIndex]) {
                    e.preventDefault();
                    handleSelect(results[safeIndex]);
                  }
                }}
                placeholder="Type customer name, email, phone, ID, or TXN- / HW- / LR- / FC- / WR- / EX- / RC- / IN-..."
                aria-label="Search customers and references"
                autoFocus
              />
            </div>
          </DialogHeader>

          <div className="max-h-80 overflow-y-auto p-3 space-y-3">
            {results.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No matching customers or references found.
              </p>
            ) : (
              grouped.map(([groupName, items]) => (
                <div key={groupName} className="space-y-1">
                  <p className="px-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {groupName}
                  </p>
                  <div className="space-y-0.5">
                    {items.map((item) => {
                      const flatIdx = results.findIndex((r) => r.id === item.id);
                      const isActive = flatIdx === safeIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelect(item)}
                          className={`w-full flex items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                            isActive
                              ? "bg-accent text-accent-foreground"
                              : "hover:bg-muted/60"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-medium truncate">{item.title}</p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              {item.subtitle}
                            </p>
                          </div>
                          <Badge variant="outline" className="shrink-0 text-[10px]">
                            {item.branch}
                          </Badge>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

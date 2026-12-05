import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus, SplitSquareVertical } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  DataTable,
  MoneyDisplay,
  PageHeader,
  StatusPill,
} from "@/components/sarafi";
import {
  HawalaCreatedDialog,
  HawalaWizardModal,
} from "@/components/sarafi/HawalaWizardModal";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { SplitTrancheModal } from "@/pages/branch/TransfersModals";
import { BRANCH_IDS, BRANCH_REGISTRY } from "@/config/branches";
import type { HawalaMode, HawalaRecord } from "@/mock/hawalas";
import { useHawalaStore } from "@/stores/hawalaStore";
import { useHqRoleStore } from "@/stores/hqRoleStore";

export function AdminTransfersPage() {
  const [searchParams] = useSearchParams();
  const isEmptyMode = searchParams.get("empty") === "1";
  const isErrorMode = searchParams.get("error") === "1";

  const hawalas = useHawalaStore((s) => s.hawalas);
  const hqRole = useHqRoleStore((s) => s.role);
  const hqActorTag = `${hqRole} (HQ)`;

  const [originFilter, setOriginFilter] = useState<string>("all");
  const [recvFilter, setRecvFilter] = useState<string>("all");
  const [modeFilter, setModeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [wizardOpen, setWizardOpen] = useState(false);
  const [createdHawala, setCreatedHawala] = useState<HawalaRecord | null>(null);
  const [splitTarget, setSplitTarget] = useState<HawalaRecord | null>(null);
  const [drawerHawala, setDrawerHawala] = useState<HawalaRecord | null>(null);

  const visibleHawalas = useMemo(
    () => (isEmptyMode ? [] : hawalas),
    [isEmptyMode, hawalas],
  );

  const statusOptions = useMemo(() => {
    const set = new Set<string>();
    for (const h of visibleHawalas) set.add(h.status);
    return Array.from(set).sort();
  }, [visibleHawalas]);

  const filteredHawalas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleHawalas.filter((h) => {
      if (originFilter !== "all" && h.originBranch !== originFilter) return false;
      if (recvFilter !== "all" && h.receivingBranch !== recvFilter) return false;
      if (modeFilter !== "all" && h.mode !== (modeFilter as HawalaMode)) return false;
      if (statusFilter !== "all" && h.status !== statusFilter) return false;
      if (q) {
        const hay = `${h.ref} ${h.senderName} ${h.beneficiary.name} ${h.beneficiary.cityOrIban} ${h.originBranch} ${h.receivingBranch}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [visibleHawalas, originFilter, recvFilter, modeFilter, statusFilter, searchQuery]);

  const summary = useMemo(() => {
    let activeCount = 0;
    let scheduledOrSplitCount = 0;
    let recalledOrCancelledCount = 0;
    for (const h of filteredHawalas) {
      if (
        h.status === "Ready Now" ||
        h.status === "Due Today" ||
        h.status === "Partially Paid" ||
        h.status === "Hybrid in Progress"
      ) {
        activeCount += 1;
      }
      if (h.mode === "Scheduled" || h.tranches.length > 0 || Boolean(h.hybridInfo)) {
        scheduledOrSplitCount += 1;
      }
      if (
        h.status === "Cancelled" ||
        h.status === "Cancelled & Refunded" ||
        h.status === "Partially Settled / Remainder Refunded"
      ) {
        recalledOrCancelledCount += 1;
      }
    }
    return {
      total: filteredHawalas.length,
      activeCount,
      scheduledOrSplitCount,
      recalledOrCancelledCount,
    };
  }, [filteredHawalas]);

  const columns: ColumnDef<HawalaRecord>[] = useMemo(
    () => [
      {
        accessorKey: "ref",
        header: "Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-medium">{row.original.ref}</span>
        ),
      },
      {
        id: "corridor",
        header: "Corridor",
        cell: ({ row }) => (
          <span className="text-xs font-medium">
            {row.original.originBranch} → {row.original.receivingBranch}
          </span>
        ),
      },
      {
        accessorKey: "senderName",
        header: "Sender",
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="text-xs font-medium truncate">{row.original.senderName}</p>
            <p className="text-[11px] text-muted-foreground">
              {row.original.fundingSource ?? "Sender's Katha pocket"}
            </p>
          </div>
        ),
      },
      {
        id: "beneficiary",
        header: "Beneficiary",
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="text-xs font-medium truncate">
              {row.original.beneficiary.name}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {row.original.beneficiary.payoutMethod} ·{" "}
              {row.original.beneficiary.cityOrIban}
            </p>
          </div>
        ),
      },
      {
        id: "sourceAmount",
        header: "Source",
        cell: ({ row }) => (
          <MoneyDisplay value={row.original.sourceAmount} alignRight />
        ),
      },
      {
        id: "payoutAmount",
        header: "Payout",
        cell: ({ row }) => (
          <div className="text-right">
            <MoneyDisplay value={row.original.payoutAmount} alignRight />
            {row.original.rateUsed ? (
              <p className="text-[11px] text-muted-foreground font-mono">
                @{row.original.rateUsed}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: "mode",
        header: "Mode",
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.mode}
            {row.original.tranches.length > 0
              ? ` (${row.original.tranches.length} tranches)`
              : ""}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusPill preset={row.original.status} />,
      },
      {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
          const h = row.original;
          const canSplit =
            h.status === "Ready Now" ||
            h.status === "Due Today" ||
            h.status === "Partially Paid";
          return (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs"
                onClick={() => setDrawerHawala(h)}
              >
                Timeline &amp; Legs
              </Button>
              {canSplit ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs gap-1"
                  onClick={() => setSplitTarget(h)}
                >
                  <SplitSquareVertical className="h-3 w-3" />
                  Split
                </Button>
              ) : null}
            </div>
          );
        },
      },
    ],
    [],
  );

  return (
    <div className="space-y-6" data-testid="hq-transfers-page">
      <PageHeader
        title="Hawala Instruction Register & Multi-Leg Wizard"
        description="HQ-07 · Network-wide hawala instructions, multi-leg splits, and originating-branch dispatch."
        actions={
          <Button
            type="button"
            size="sm"
            className="gap-1.5"
            onClick={() => setWizardOpen(true)}
            data-testid="hq-new-hawala-btn"
          >
            <Plus className="h-4 w-4" />
            New Hawala Instruction
          </Button>
        }
      />

      {isErrorMode ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          Unable to synchronize network hawala instruction register. Please retry or verify branch connectivity.
        </div>
      ) : null}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Instructions</p>
            <p className="text-2xl font-bold mt-1">{summary.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Active / Ready</p>
            <p className="text-2xl font-bold mt-1">{summary.activeCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Scheduled &amp; Multi-Leg</p>
            <p className="text-2xl font-bold mt-1">{summary.scheduledOrSplitCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Recalled / Cancelled</p>
            <p className="text-2xl font-bold mt-1">{summary.recalledOrCancelledCount}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <Select value={originFilter} onValueChange={setOriginFilter}>
              <SelectTrigger aria-label="Originating branch filter">
                <SelectValue placeholder="Origin Branch" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Origins</SelectItem>
                {BRANCH_IDS.map((b) => (
                  <SelectItem key={b} value={b}>
                    {BRANCH_REGISTRY[b].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={recvFilter} onValueChange={setRecvFilter}>
              <SelectTrigger aria-label="Receiving branch filter">
                <SelectValue placeholder="Receiving Branch" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Destinations</SelectItem>
                {BRANCH_IDS.map((b) => (
                  <SelectItem key={b} value={b}>
                    {BRANCH_REGISTRY[b].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={modeFilter} onValueChange={setModeFilter}>
              <SelectTrigger aria-label="Mode filter">
                <SelectValue placeholder="All Modes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Modes</SelectItem>
                <SelectItem value="Immediate">Immediate</SelectItem>
                <SelectItem value="Scheduled">Scheduled</SelectItem>
                <SelectItem value="Multi-Leg">Multi-Leg</SelectItem>
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger aria-label="Status filter">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {statusOptions.map((st) => (
                  <SelectItem key={st} value={st}>
                    {st}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Input
              placeholder="Search ref, sender, beneficiary..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <DataTable
            columns={columns}
            data={filteredHawalas}
            emptyTitle="No hawala instructions match"
            emptyDescription="Adjust filters or launch the Multi-Leg / Hawala wizard."
          />
        </CardContent>
      </Card>

      {wizardOpen ? (
        <HawalaWizardModal
          open={wizardOpen}
          onOpenChange={setWizardOpen}
          allowOriginSelection
          actorTag={hqActorTag}
          onCompleted={(created) => {
            setWizardOpen(false);
            setCreatedHawala(created);
          }}
        />
      ) : null}

      <HawalaCreatedDialog
        hawala={createdHawala}
        onClose={() => setCreatedHawala(null)}
      />

      {splitTarget ? (
        <SplitTrancheModal
          open
          onOpenChange={(open) => {
            if (!open) setSplitTarget(null);
          }}
          hawala={splitTarget}
          initialPaidNow="0.00"
          onReceiptReady={(_title, updated) => {
            setSplitTarget(null);
            toast.success(`Promised tranches created for ${updated.ref}`);
          }}
        />
      ) : null}

      <Sheet
        open={Boolean(drawerHawala)}
        onOpenChange={(open) => {
          if (!open) setDrawerHawala(null);
        }}
      >
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          {drawerHawala ? (
            <>
              <SheetHeader>
                <SheetTitle className="font-mono">{drawerHawala.ref}</SheetTitle>
                <SheetDescription>
                  {drawerHawala.originBranch} → {drawerHawala.receivingBranch} ·{" "}
                  {drawerHawala.status}
                </SheetDescription>
              </SheetHeader>

              <div className="mt-5 space-y-4 text-xs">
                <div className="rounded-lg border border-border p-3 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Sender</span>
                    <span className="font-medium">{drawerHawala.senderName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Beneficiary</span>
                    <span className="font-medium">
                      {drawerHawala.beneficiary.name} ({drawerHawala.beneficiary.payoutMethod})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Source</span>
                    <MoneyDisplay value={drawerHawala.sourceAmount} />
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Payout</span>
                    <MoneyDisplay value={drawerHawala.payoutAmount} />
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Paid So Far</span>
                    <MoneyDisplay value={drawerHawala.amountsPaidSoFar} />
                  </div>
                  {drawerHawala.guardrailOverride && drawerHawala.overrideReason ? (
                    <div className="pt-1 border-t border-border text-amber-800">
                      Guardrail Override: {drawerHawala.overrideReason}
                    </div>
                  ) : null}
                </div>

                {drawerHawala.tranches.length > 0 ? (
                  <div className="space-y-2">
                    <p className="font-semibold text-foreground">
                      Promised Tranches ({drawerHawala.tranches.length})
                    </p>
                    <div className="space-y-1.5">
                      {drawerHawala.tranches.map((tr) => (
                        <div
                          key={tr.id}
                          className="flex items-center justify-between rounded border border-border px-3 py-2"
                        >
                          <div>
                            <span className="font-medium">Tranche #{tr.trancheNumber}</span>
                            <span className="text-muted-foreground ml-2">
                              Due {tr.promisedDate}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <MoneyDisplay value={tr.amount} />
                            <StatusPill preset={tr.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <p className="font-semibold text-foreground">Instruction Timeline</p>
                  <div className="space-y-2">
                    {drawerHawala.timeline.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded border border-border px-3 py-2 space-y-0.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{ev.title}</span>
                          <span className="text-[11px] text-muted-foreground">
                            {ev.timestamp}
                          </span>
                        </div>
                        <p className="text-muted-foreground">{ev.detail}</p>
                        <p className="text-[11px] text-muted-foreground">
                          Actor: {ev.actor}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

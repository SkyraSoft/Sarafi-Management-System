import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, CheckCircle2, Flag, Search } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import {
  EmptyState,
  ErrorState,
  MoneyDisplay,
  PageHeader,
  SectionCard,
  StatusPill,
} from "@/components/sarafi";
import { ReportFlagModal } from "@/components/sarafi/ReportFlagModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { FutureCommitmentRecord } from "@/mock/commitments";
import type { HawalaRecord } from "@/mock/hawalas";
import {
  findCustomerGloballyById,
  useCustomerAuthStore,
} from "@/stores/customerAuthStore";
import { useCommitmentsStore } from "@/stores/commitmentsStore";
import { useCustomersStore } from "@/stores/customersStore";
import { useHawalaStore } from "@/stores/hawalaStore";
import { useRecallStore } from "@/stores/recallStore";
import { useWireStore } from "@/stores/wireStore";

type SelectedTrackerItem =
  | { kind: "hawala"; record: HawalaRecord }
  | { kind: "commitment"; record: FutureCommitmentRecord };

function toCustomerHawalaLabel(status: HawalaRecord["status"]): string {
  switch (status) {
    case "Ready Now":
      return "Ready for Pickup";
    case "Scheduled":
      return "In Transit";
    case "Due Today":
      return "Ready for Pickup";
    case "Partially Paid":
      return "Partially Paid";
    case "Hybrid in Progress":
      return "In Transit";
    case "Paid":
      return "Paid";
    case "Cancelled & Refunded":
      return "Cancelled & Refunded";
    case "Partially Settled / Remainder Refunded":
      return "Partially Settled / Remainder Refunded";
    case "Cancelled":
      return "Cancelled & Refunded";
  }
}

function getHawalaProgressIndex(status: HawalaRecord["status"]): number {
  if (status === "Paid" || status === "Cancelled & Refunded" || status === "Partially Settled / Remainder Refunded") {
    return 3;
  }
  if (status === "Ready Now" || status === "Due Today" || status === "Partially Paid") {
    return 2;
  }
  return 1;
}

function toCustomerCommitmentLabel(
  status: FutureCommitmentRecord["status"],
): string {
  switch (status) {
    case "Customer Request":
      return "Requested";
    case "Provisional Quote":
      return "Requested";
    case "Confirmed Commitment (Sourcing In Progress)":
      return "Sourcing In Progress";
    case "Available for Delivery (ReservedForFutureCommitment)":
      return "Ready for Pickup";
    case "Partially Delivered":
      return "Partially Delivered";
    case "Fully Delivered":
      return "Ready for Pickup";
    case "Delayed":
      return "Delayed";
    case "Cancelled & Refunded":
      return "Cancelled & Refunded";
  }
}

function getCommitmentProgressIndex(
  status: FutureCommitmentRecord["status"],
): number {
  if (
    status === "Available for Delivery (ReservedForFutureCommitment)" ||
    status === "Partially Delivered" ||
    status === "Fully Delivered" ||
    status === "Cancelled & Refunded"
  ) {
    return 2;
  }
  if (
    status === "Confirmed Commitment (Sourcing In Progress)" ||
    status === "Delayed"
  ) {
    return 1;
  }
  return 0;
}

function sanitizeCustomerTimeline(
  events: Array<{ id: string; timestamp: string; title: string; detail?: string }>,
) {
  return events
    .filter((e) => {
      const text = `${e.title} ${e.detail ?? ""}`.toLowerCase();
      return (
        !text.includes("pin") &&
        !text.includes("source 1") &&
        !text.includes("source 2") &&
        !text.includes("source 3") &&
        !text.includes("funding:") &&
        !text.includes("wac") &&
        !text.includes("margin")
      );
    })
    .map((e) => ({
      id: e.id,
      timestamp: e.timestamp,
      title: e.title,
      detail: (e.detail ?? "").replace(/\(Manager PIN\)|\(Staff PIN\)/gi, "").trim(),
    }));
}

export function CustomerTrackingPage() {
  const [searchParams] = useSearchParams();
  const isEmptyParam = searchParams.get("empty") === "1";
  const isErrorParam = searchParams.get("error") === "1";

  const currentCustomerId = useCustomerAuthStore((s) => s.currentCustomerId);
  useCustomersStore((s) => s.customersByBranch);
  const customer = findCustomerGloballyById(currentCustomerId);

  const hawalas = useHawalaStore((s) => s.hawalas);
  const commitments = useCommitmentsStore((s) => s.commitments);
  const wires = useWireStore((s) => s.items);
  const recalls = useRecallStore((s) => s.recalls);

  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [selectedRef, setSelectedRef] = useState<string | null>(null);
  const [notFoundError, setNotFoundError] = useState(false);
  const [flagRef, setFlagRef] = useState<string | null>(null);

  useEffect(() => {
    if (isEmptyParam || isErrorParam) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 380);
    return () => clearTimeout(t);
  }, [isEmptyParam, isErrorParam, currentCustomerId]);

  const myHawalas = useMemo(() => {
    if (!customer || isEmptyParam) return [];
    return hawalas.filter((h) => h.senderCustomerId === customer.id);
  }, [customer, hawalas, isEmptyParam]);

  const myCommitments = useMemo(() => {
    if (!customer || isEmptyParam) return [];
    return commitments.filter((c) => c.customerId === customer.id);
  }, [customer, commitments, isEmptyParam]);

  const selectedItem = useMemo<SelectedTrackerItem | null>(() => {
    const refTarget = (selectedRef ?? "").trim().toLowerCase();
    if (!refTarget) {
      if (myHawalas[0]) return { kind: "hawala", record: myHawalas[0] };
      if (myCommitments[0])
        return { kind: "commitment", record: myCommitments[0] };
      return null;
    }
    const h = myHawalas.find((x) => x.ref.toLowerCase() === refTarget);
    if (h) return { kind: "hawala", record: h };
    const c = myCommitments.find((x) => x.ref.toLowerCase() === refTarget);
    if (c) return { kind: "commitment", record: c };
    return null;
  }, [selectedRef, myHawalas, myCommitments]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim().toLowerCase();
    if (!q) {
      setNotFoundError(false);
      setSelectedRef(null);
      return;
    }
    const matchH = myHawalas.find((x) => x.ref.toLowerCase() === q);
    const matchC = myCommitments.find((x) => x.ref.toLowerCase() === q);
    if (!matchH && !matchC) {
      setNotFoundError(true);
      setSelectedRef(null);
      return;
    }
    setNotFoundError(false);
    setSelectedRef(matchH ? matchH.ref : matchC!.ref);
  };

  if (!customer) return null;

  if (isErrorParam) {
    return (
      <ErrorState
        title="Unable to load live tracker"
        description="Simulated error state (?error=1)."
        onRetry={() => window.location.assign("/my/tracking")}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="CP-03 · Live Transfer & Commitment Tracker"
        description="Track your Hawala remittances, scheduled tranches, hybrid payouts, and future currency commitments."
      />

      {loading ? (
        <div className="space-y-4" aria-label="Loading tracker">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      ) : (
        <>
          {/* Section 1: Reference Search Bar + Recent Items */}
          <SectionCard
            title="1. Search by Reference"
            description="Enter your Hawala (HW- / HWL-) or Future Commitment (FC-) reference."
          >
            <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  placeholder="Enter reference (e.g., HWL-201 or FC-UAE-001)..."
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    if (notFoundError) setNotFoundError(false);
                  }}
                  className="pl-9"
                  aria-label="Search transfer or commitment reference"
                />
              </div>
              <Button type="submit">Track Reference</Button>
            </form>

            {notFoundError ? (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                <span>Reference not found</span>
              </div>
            ) : null}

            {/* Clickable list of customer's own items */}
            <div className="mt-4 space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Your Recent Transfers & Commitments
              </p>
              {myHawalas.length === 0 && myCommitments.length === 0 ? (
                <EmptyState
                  title="Reference not found"
                  description="You have no active or historical transfers or commitments."
                />
              ) : (
                <div className="flex flex-wrap gap-2">
                  {myHawalas.map((h) => (
                    <Button
                      key={h.id}
                      type="button"
                      size="sm"
                      variant={
                        selectedItem?.kind === "hawala" &&
                        selectedItem.record.ref === h.ref
                          ? "default"
                          : "outline"
                      }
                      className="h-8 text-xs font-mono"
                      onClick={() => {
                        setNotFoundError(false);
                        setSelectedRef(h.ref);
                      }}
                    >
                      {h.ref} · {toCustomerHawalaLabel(h.status)}
                    </Button>
                  ))}
                  {myCommitments.map((c) => (
                    <Button
                      key={c.id}
                      type="button"
                      size="sm"
                      variant={
                        selectedItem?.kind === "commitment" &&
                        selectedItem.record.ref === c.ref
                          ? "default"
                          : "outline"
                      }
                      className="h-8 text-xs font-mono"
                      onClick={() => {
                        setNotFoundError(false);
                        setSelectedRef(c.ref);
                      }}
                    >
                      {c.ref} · {toCustomerCommitmentLabel(c.status)}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </SectionCard>

          {/* Section 2: Progress Bar & Chronological Timeline */}
          {!notFoundError && selectedItem ? (
            <SectionCard
              title={`2. Live Progress — ${selectedItem.record.ref}`}
              description={
                selectedItem.kind === "hawala"
                  ? `To: ${selectedItem.record.beneficiary.name} (${selectedItem.record.receivingBranch})`
                  : "Future Currency Commitment"
              }
              actions={
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  onClick={() => setFlagRef(selectedItem.record.ref)}
                >
                  <Flag className="h-3.5 w-3.5" />
                  Report / Flag Issue
                </Button>
              }
            >
              {selectedItem.kind === "hawala" ? (
                (() => {
                  const h = selectedItem.record;
                  const stepIdx = getHawalaProgressIndex(h.status);
                  const steps = [
                    "Created",
                    "In Transit",
                    "Ready for Pickup",
                    h.status === "Cancelled & Refunded" ||
                    h.status === "Partially Settled / Remainder Refunded"
                      ? toCustomerHawalaLabel(h.status)
                      : "Paid",
                  ];
                  const relatedWire = wires.find((w) => w.hawalaRef === h.ref);
                  const relatedRecall = recalls.find(
                    (r) => r.hawalaRef === h.ref,
                  );
                  const cleanTimeline = sanitizeCustomerTimeline(h.timeline);

                  const wireStatusLabel = relatedWire
                    ? relatedWire.status === "Returned by Bank — Action Required"
                      ? "Returned by Bank — Action Required"
                      : relatedWire.status === "Dispatched" ||
                          relatedWire.status === "Statement Matched" ||
                          relatedWire.status === "Re-sent"
                        ? "Sent"
                        : "Pending"
                    : h.hybridInfo
                      ? "Pending"
                      : null;

                  return (
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusPill
                          label={toCustomerHawalaLabel(h.status)}
                          variant={
                            h.status === "Paid"
                              ? "success"
                              : h.status === "Cancelled & Refunded"
                                ? "neutral"
                                : "info"
                          }
                        />
                        <div className="text-xs text-muted-foreground">
                          Payout Amount:{" "}
                          <span className="font-semibold text-foreground">
                            <MoneyDisplay value={h.payoutAmount} />
                          </span>
                        </div>
                      </div>

                      {/* Visual Progress Bar */}
                      <div className="grid grid-cols-4 gap-2">
                        {steps.map((label, idx) => {
                          const done = idx <= stepIdx;
                          return (
                            <div key={label} className="space-y-1">
                              <div
                                className={`h-2 rounded-full ${
                                  done ? "bg-primary" : "bg-muted"
                                }`}
                              />
                              <p
                                className={`text-[11px] flex items-center gap-1 ${
                                  done
                                    ? "font-semibold text-foreground"
                                    : "text-muted-foreground"
                                }`}
                              >
                                {done ? (
                                  <CheckCircle2 className="h-3 w-3 text-primary shrink-0" />
                                ) : null}
                                <span className="truncate">{label}</span>
                              </p>
                            </div>
                          );
                        })}
                      </div>

                      {/* Hybrid Split Payout / Bank Transfer Status (No branch bank totals or branch bank names) */}
                      {h.hybridInfo || relatedWire ? (
                        <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs space-y-1">
                          <p className="font-semibold text-foreground">
                            Hybrid Split Payout Details
                          </p>
                          {h.hybridInfo ? (
                            <p>
                              Cash slice paid:{" "}
                              <MoneyDisplay value={h.hybridInfo.cashSlicePaid} />{" "}
                              · Bank slice:{" "}
                              <MoneyDisplay
                                value={h.hybridInfo.bankSliceAmount}
                              />
                            </p>
                          ) : null}
                          {wireStatusLabel ? (
                            <p>
                              Bank transfer:{" "}
                              <span
                                className={
                                  wireStatusLabel ===
                                  "Returned by Bank — Action Required"
                                    ? "font-semibold text-red-700"
                                    : "font-medium"
                                }
                              >
                                {wireStatusLabel}
                              </span>
                              {relatedWire?.manualBankRef
                                ? ` · Bank reference: ${relatedWire.manualBankRef}`
                                : ""}
                            </p>
                          ) : null}
                        </div>
                      ) : null}

                      {/* Promised Tranches */}
                      {h.tranches.length > 0 ? (
                        <div className="space-y-2">
                          <p className="text-xs font-semibold text-foreground">
                            Scheduled / Promised Tranches
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {h.tranches.map((tr) => (
                              <div
                                key={tr.id}
                                className="rounded border border-border p-2.5 text-xs flex items-center justify-between"
                              >
                                <div>
                                  <p className="font-medium">
                                    Tranche #{tr.trancheNumber}
                                  </p>
                                  <p className="text-muted-foreground">
                                    Promised: {tr.promisedDate}
                                  </p>
                                </div>
                                <div className="text-right space-y-0.5">
                                  <MoneyDisplay value={tr.amount} />
                                  <div>
                                    <StatusPill preset={tr.status} />
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {/* Recall / Partial Recovery Outcome */}
                      {relatedRecall ? (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs space-y-1">
                          <p className="font-semibold text-amber-900">
                            Recall / Recovery Status: {relatedRecall.status}
                          </p>
                          <p className="text-amber-800">
                            Refunded amount:{" "}
                            {relatedRecall.exactSourceRefund.currency}{" "}
                            {relatedRecall.exactSourceRefund.amount}
                          </p>
                        </div>
                      ) : null}

                      {/* Sanitized Chronological Timeline */}
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-foreground">
                          Timeline
                        </p>
                        <div className="divide-y divide-border rounded-lg border border-border">
                          {cleanTimeline.map((evt) => (
                            <div key={evt.id} className="p-3 text-xs space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium text-foreground">
                                  {evt.title}
                                </span>
                                <span className="text-[11px] text-muted-foreground">
                                  {evt.timestamp}
                                </span>
                              </div>
                              <p className="text-muted-foreground">
                                {evt.detail}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })()
              ) : (
                (() => {
                  const c = selectedItem.record;
                  const stepIdx = getCommitmentProgressIndex(c.status);
                  const steps = [
                    "Requested",
                    "Sourcing In Progress",
                    toCustomerCommitmentLabel(c.status) === "Requested" ||
                    toCustomerCommitmentLabel(c.status) ===
                      "Sourcing In Progress"
                      ? "Ready for Pickup"
                      : toCustomerCommitmentLabel(c.status),
                  ];
                  const cleanTimeline = sanitizeCustomerTimeline(c.timeline);

                  return (
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusPill
                          label={toCustomerCommitmentLabel(c.status)}
                          variant={
                            c.status === "Delayed"
                              ? "danger"
                              : c.status === "Cancelled & Refunded"
                                ? "neutral"
                                : "info"
                          }
                        />
                        <div className="text-xs text-muted-foreground">
                          Requested:{" "}
                          <span className="font-semibold text-foreground">
                            <MoneyDisplay value={c.requestedAmount} />
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        {steps.map((label, idx) => {
                          const done = idx <= stepIdx;
                          return (
                            <div key={label} className="space-y-1">
                              <div
                                className={`h-2 rounded-full ${
                                  done ? "bg-primary" : "bg-muted"
                                }`}
                              />
                              <p
                                className={`text-[11px] flex items-center gap-1 ${
                                  done
                                    ? "font-semibold text-foreground"
                                    : "text-muted-foreground"
                                }`}
                              >
                                {done ? (
                                  <CheckCircle2 className="h-3 w-3 text-primary shrink-0" />
                                ) : null}
                                <span className="truncate">{label}</span>
                              </p>
                            </div>
                          );
                        })}
                      </div>

                      {c.provisionalRate ? (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                          <span className="font-semibold">
                            Provisional — not a locked rate
                          </span>{" "}
                          ({c.provisionalRate}). Final spot rate applies on
                          delivery day.
                        </div>
                      ) : null}

                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-foreground">
                          Timeline
                        </p>
                        <div className="divide-y divide-border rounded-lg border border-border">
                          {cleanTimeline.map((evt) => (
                            <div key={evt.id} className="p-3 text-xs space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium text-foreground">
                                  {evt.title}
                                </span>
                                <span className="text-[11px] text-muted-foreground">
                                  {evt.timestamp}
                                </span>
                              </div>
                              <p className="text-muted-foreground">
                                {evt.detail}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })()
              )}
            </SectionCard>
          ) : null}
        </>
      )}

      <ReportFlagModal
        open={flagRef !== null}
        onOpenChange={(open) => {
          if (!open) setFlagRef(null);
        }}
        customerId={customer.id}
        customerName={customer.fullName}
        branchId={customer.branchId}
        recordRef={flagRef ?? ""}
      />
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Building2, Link2, Plus, Scale } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  CurrencyChip,
  EmptyState,
  ErrorState,
  MoneyDisplay,
  PageHeader,
  PinPrompt,
  SectionCard,
  StatusPill,
  TimeframeFilter,
  type TimeframeValue,
} from "@/components/sarafi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BRANCH_IDS, type BranchId } from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import type {
  PartnerOfficeRecord,
  PartnerStatementLine,
} from "@/mock/hq-treasury";
import { useFaxesStore } from "@/stores/faxesStore";
import { useHawalaStore } from "@/stores/hawalaStore";
import { useHqFinanceStore } from "@/stores/hqFinanceStore";
import { useHqRoleStore } from "@/stores/hqRoleStore";

export function AdminPartnersPage() {
  const [searchParams] = useSearchParams();
  const isEmptyMode = searchParams.get("empty") === "1";
  const isErrorMode = searchParams.get("error") === "1";

  const [loading, setLoading] = useState(!(isEmptyMode || isErrorMode));
  useEffect(() => {
    if (isEmptyMode || isErrorMode) {
      setLoading(false);
      return;
    }
    const t = setTimeout(() => setLoading(false), 380);
    return () => clearTimeout(t);
  }, [isEmptyMode, isErrorMode]);

  const locationFilter = useHqRoleStore((s) => s.locationFilter);
  const hqRole = useHqRoleStore((s) => s.role);
  const hqActor = `${hqRole} (HQ)`;

  const [timeframe, setTimeframe] = useState<TimeframeValue>({ preset: "All Records" });
  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") === "faxes" ? "faxes" : "directory",
  );
  const [searchQuery, setSearchQuery] = useState("");

  const partners = useHqFinanceStore((s) => s.partners);
  const partnerStatements = useHqFinanceStore((s) => s.partnerStatements);
  const addOrUpdatePartner = useHqFinanceStore((s) => s.addOrUpdatePartner);
  const matchStatementLine = useHqFinanceStore((s) => s.matchStatementLine);
  const resolveStatementDiscrepancy = useHqFinanceStore(
    (s) => s.resolveStatementDiscrepancy,
  );

  const inboundScans = useFaxesStore((s) => s.inboundScans);
  const outboundMeta = useFaxesStore((s) => s.outboundMeta);
  const linkInboundScan = useFaxesStore((s) => s.linkInboundScan);
  const hawalas = useHawalaStore((s) => s.hawalas);

  useEffect(() => {
    if (searchParams.get("tab") === "faxes") setActiveTab("faxes");
    if (searchParams.get("quick") === "fax") {
      const firstUnlinked = inboundScans.find(
        (s) =>
          s.status === "Unlinked" &&
          (locationFilter === "All Locations" || s.branchId === locationFilter),
      ) ?? inboundScans.find((s) => s.status === "Unlinked");
      if (firstUnlinked) {
        setLinkHawalaRef(hawalas[0]?.ref ?? "");
        setLinkScanId(firstUnlinked.id);
      }
    }
  }, [searchParams, inboundScans, locationFilter, hawalas]);
  const [partnerModalOpen, setPartnerModalOpen] = useState(false);
  const [editingPartner, setEditingPartner] =
    useState<PartnerOfficeRecord | null>(null);
  const [pName, setPName] = useState("");
  const [pCode, setPCode] = useState("");
  const [pRegion, setPRegion] = useState<BranchId>("UAE");
  const [pCity, setPCity] = useState("");
  const [pCcy, setPCcy] = useState<CurrencyCode>("AED");
  const [pEmail, setPEmail] = useState("");

  // Fax Linker modal
  const [linkScanId, setLinkScanId] = useState<string | null>(null);
  const [linkHawalaRef, setLinkHawalaRef] = useState(hawalas[0]?.ref ?? "");
  const [linkPinOpen, setLinkPinOpen] = useState(false);

  // Discrepancy Resolution modal
  const [discTarget, setDiscTarget] = useState<PartnerStatementLine | null>(
    null,
  );
  const [discReason, setDiscReason] = useState("");
  const [discPinOpen, setDiscPinOpen] = useState(false);

  const filteredPartners = useMemo(() => {
    if (isEmptyMode) return [];
    const q = searchQuery.trim().toLowerCase();
    return partners.filter((p) => {
      if (locationFilter !== "All Locations" && p.region !== locationFilter) {
        return false;
      }
      if (q && !`${p.name} ${p.code} ${p.city}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [isEmptyMode, partners, locationFilter, searchQuery]);

  const filteredScans = useMemo(() => {
    if (isEmptyMode) return [];
    return inboundScans.filter(
      (s) =>
        locationFilter === "All Locations" || s.branchId === locationFilter,
    );
  }, [isEmptyMode, inboundScans, locationFilter]);

  const filteredChits = useMemo(() => {
    if (isEmptyMode) return [];
    return Object.entries(outboundMeta)
      .map(([ref, meta]) => ({ ref, ...meta }))
      .filter((c) => {
        if (locationFilter === "All Locations") return true;
        const h = hawalas.find((x) => x.ref === c.ref);
        return h
          ? h.originBranch === locationFilter ||
              h.receivingBranch === locationFilter
          : true;
      });
  }, [isEmptyMode, outboundMeta, locationFilter, hawalas]);

  const filteredStatements = useMemo(() => {
    if (isEmptyMode) return [];
    return partnerStatements.filter(
      (s) =>
        locationFilter === "All Locations" || s.region === locationFilter,
    );
  }, [isEmptyMode, partnerStatements, locationFilter]);

  const openPartnerForm = (existing?: PartnerOfficeRecord) => {
    if (existing) {
      setEditingPartner(existing);
      setPName(existing.name);
      setPCode(existing.code);
      setPRegion(existing.region);
      setPCity(existing.city);
      setPCcy(existing.settlementCurrency);
      setPEmail(existing.contactEmail);
    } else {
      setEditingPartner(null);
      setPName("");
      setPCode(`PRT-${partners.length + 1}`);
      setPRegion("UAE");
      setPCity("");
      setPCcy("AED");
      setPEmail("");
    }
    setPartnerModalOpen(true);
  };

  if (isErrorMode) {
    return (
      <div className="space-y-6" data-testid="hq-partners-page">
        <PageHeader
          title="HQ-12 · Partner Offices & Faxes"
          description="Regional partner directory, inbound/outbound faxes, and side-by-side statement reconciliation."
        />
        <ErrorState
          title="Unable to load HQ Partner Offices & Faxes"
          description="Simulated network error (?error=1)."
          onRetry={() => window.location.assign("/admin/partners")}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="hq-partners-page">
      <PageHeader
        title="HQ-12 · Partner Offices & Faxes"
        description="Regional partner directory (3 per region), cross-branch fax log linking to BR-08 & hawala timelines, and statement reconciliation."
        actions={<TimeframeFilter value={timeframe} onChange={setTimeframe} />}
      />

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="flex flex-wrap h-auto gap-1 justify-start">
            <TabsTrigger value="directory">Partner Directory</TabsTrigger>
            <TabsTrigger value="faxes">Fax Log</TabsTrigger>
            <TabsTrigger value="reconciliation">
              Statement Reconciliation
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: Partner Directory */}
          <TabsContent value="directory" className="space-y-4 pt-3">
            <SectionCard title="1. Partner Summary">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {BRANCH_IDS.map((b) => (
                  <Card key={b}>
                    <CardContent className="p-3 flex items-center justify-between">
                      <span className="font-medium">{b} Partners</span>
                      <span className="text-lg font-bold">
                        {isEmptyMode
                          ? 0
                          : partners.filter((p) => p.region === b).length}
                      </span>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </SectionCard>

            <SectionCard
              title="2. Search & Directory Controls"
              actions={
                <Button
                  type="button"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => openPartnerForm()}
                  data-testid="hq-add-partner-btn"
                >
                  <Plus className="h-4 w-4" />
                  Add Partner
                </Button>
              }
            >
              <Input
                placeholder="Filter partners by name, code, or city..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </SectionCard>

            <SectionCard title="3. Regional Partner Directory">
              {filteredPartners.length === 0 ? (
                <EmptyState
                  title="No partners found"
                  description="Add a partner office or adjust filters."
                />
              ) : (
                <div className="space-y-2 text-xs">
                  {filteredPartners.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="font-mono font-medium">{p.code}</span>
                        <span className="font-semibold">{p.name}</span>
                        <Badge variant="outline">{p.region}</Badge>
                        <span className="text-muted-foreground">{p.city}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CurrencyChip currency={p.settlementCurrency} />
                        <Badge
                          variant={
                            p.status === "Active" ? "secondary" : "destructive"
                          }
                        >
                          {p.status}
                        </Badge>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          onClick={() => openPartnerForm(p)}
                        >
                          Edit
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </TabsContent>

          {/* TAB 2: Fax Log */}
          <TabsContent value="faxes" className="space-y-4 pt-3">
            <SectionCard title="1. Fax & Chit Summary">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <Card>
                  <CardContent className="p-3">
                    <p className="text-muted-foreground">Inbound Scans</p>
                    <p className="text-xl font-bold mt-1">
                      {filteredScans.length}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3">
                    <p className="text-muted-foreground">Unlinked Scans</p>
                    <p className="text-xl font-bold mt-1 text-amber-700">
                      {
                        filteredScans.filter((s) => s.status === "Unlinked")
                          .length
                      }
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3">
                    <p className="text-muted-foreground">Outbound Chits</p>
                    <p className="text-xl font-bold mt-1">
                      {filteredChits.length}
                    </p>
                  </CardContent>
                </Card>
              </div>
            </SectionCard>

            <SectionCard
              title="2. Cross-Branch Fax Linker Policy"
              description="Linking an inbound fax scan updates BR-08 (Linked) and appends to the linked hawala timeline."
            >
              <p className="text-xs text-muted-foreground">
                Requires HQ PIN (1234) to link an inbound scan to an active hawala leg.
              </p>
            </SectionCard>

            <SectionCard title="3. Inbound Fax Scans & Outbound Chits">
              {filteredScans.length === 0 && filteredChits.length === 0 ? (
                <EmptyState
                  title="No fax records"
                  description="Inbound scans and outbound chits from BR-08 appear here."
                />
              ) : (
                <div className="space-y-2 text-xs">
                  {filteredScans.map((sc) => (
                    <div
                      key={sc.id}
                      data-testid={`hq12-scan-${sc.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2"
                    >
                      <div>
                        <span className="font-mono font-medium">{sc.id}</span>
                        <Badge variant="outline" className="ml-2">
                          {sc.branchId} · Inbound
                        </Badge>
                        <span className="ml-2 font-medium">
                          From {sc.senderBranch} ({sc.statedRef})
                        </span>
                        {sc.linkedHawalaRef ? (
                          <span className="ml-2 text-emerald-700 font-mono">
                            Linked → {sc.linkedHawalaRef}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <MoneyDisplay value={sc.statedAmount} />
                        <StatusPill preset={sc.status} />
                        {sc.status === "Unlinked" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs gap-1"
                            onClick={() => {
                              setLinkHawalaRef(hawalas[0]?.ref ?? "");
                              setLinkScanId(sc.id);
                            }}
                          >
                            <Link2 className="h-3 w-3" />
                            Link Scan
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                  {filteredChits.map((ch) => (
                    <div
                      key={ch.ref}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2 bg-muted/20"
                    >
                      <div>
                        <span className="font-mono font-medium">{ch.ref}</span>
                        <Badge variant="outline" className="ml-2">
                          Outbound · {ch.channel}
                        </Badge>
                        {ch.transmittedBy ? (
                          <span className="ml-2 text-muted-foreground">
                            {ch.transmittedBy}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusPill preset={ch.transmissionStatus} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </TabsContent>

          {/* TAB 3: Statement Reconciliation */}
          <TabsContent value="reconciliation" className="space-y-4 pt-3">
            <SectionCard title="1. Reconciliation Summary">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <Card>
                  <CardContent className="p-3">
                    <p className="text-muted-foreground">Matched Lines</p>
                    <p className="text-xl font-bold mt-1 text-emerald-700">
                      {
                        filteredStatements.filter(
                          (s) => s.status === "Matched",
                        ).length
                      }
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3">
                    <p className="text-muted-foreground">Pending Match</p>
                    <p className="text-xl font-bold mt-1">
                      {
                        filteredStatements.filter(
                          (s) => s.status === "Pending Match",
                        ).length
                      }
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3">
                    <p className="text-muted-foreground">Discrepancies</p>
                    <p className="text-xl font-bold mt-1 text-red-700">
                      {
                        filteredStatements.filter(
                          (s) => s.status === "Discrepancy",
                        ).length
                      }
                    </p>
                  </CardContent>
                </Card>
              </div>
            </SectionCard>

            <SectionCard
              title="2. Reconciliation Policy"
              description="Matching marks both sides Matched. Discrepancy resolution requires HQ PIN and reason with zero automatic balance change."
            >
              <p className="text-xs text-muted-foreground flex items-center gap-2">
                <Scale className="h-4 w-4 text-primary shrink-0" />
                Side-by-side comparison of partner statement lines against internal hawala/settlement refs.
              </p>
            </SectionCard>

            <SectionCard title="3. Side-by-Side Statement Matching">
              {filteredStatements.length === 0 ? (
                <EmptyState
                  title="No statement lines"
                  description="Partner statement lines appear here."
                />
              ) : (
                <div className="space-y-2 text-xs">
                  {filteredStatements.map((line) => (
                    <div
                      key={line.id}
                      data-testid={`hq12-stmt-${line.statementRef}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2.5"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-medium">
                            {line.statementRef}
                          </span>
                          <span className="font-semibold">
                            {line.partnerName}
                          </span>
                          <span className="text-muted-foreground">
                            ↔ Internal: {line.linkedInternalRef}
                          </span>
                        </div>
                        {line.discrepancyNote ? (
                          <p className="text-[11px] text-red-700">
                            {line.discrepancyNote}
                          </p>
                        ) : null}
                        {line.resolutionReason ? (
                          <p className="text-[11px] text-emerald-700">
                            Resolved: {line.resolutionReason} ({line.resolvedBy})
                          </p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p>
                            Partner:{" "}
                            <MoneyDisplay value={line.partnerAmount} />
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Internal:{" "}
                            {line.internalAmount
                              ? `${line.internalAmount.currency} ${line.internalAmount.amount}`
                              : "Unmatched"}
                          </p>
                        </div>
                        <Badge
                          variant={
                            line.status === "Matched"
                              ? "secondary"
                              : line.status === "Discrepancy"
                                ? "destructive"
                                : "outline"
                          }
                        >
                          {line.status}
                        </Badge>
                        {line.status === "Pending Match" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            onClick={() => {
                              matchStatementLine(line.id);
                              toast.success(`${line.statementRef} matched`);
                            }}
                          >
                            Match
                          </Button>
                        ) : null}
                        {line.status === "Discrepancy" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            onClick={() => {
                              setDiscReason("");
                              setDiscTarget(line);
                            }}
                          >
                            Resolve Discrepancy
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </TabsContent>
        </Tabs>
      )}

      {/* Modal 1: Add / Edit Partner */}
      <Dialog
        open={partnerModalOpen}
        onOpenChange={(o) => !o && setPartnerModalOpen(false)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingPartner ? "Edit Partner Office" : "Add Partner Office"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Partner Code</Label>
                <Input
                  value={pCode}
                  onChange={(e) => setPCode(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Region</Label>
                <Select
                  value={pRegion}
                  onValueChange={(v) => setPRegion(v as BranchId)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BRANCH_IDS.map((b) => (
                      <SelectItem key={b} value={b}>
                        {b}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Partner Name</Label>
              <Input
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="e.g. Crescent Corridor Partners"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>City</Label>
                <Input
                  value={pCity}
                  onChange={(e) => setPCity(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Settlement Currency</Label>
                <Select
                  value={pCcy}
                  onValueChange={(v) => setPCcy(v as CurrencyCode)}
                >
                  <SelectTrigger>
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
              </div>
            </div>
            <div className="space-y-1">
              <Label>Contact Email</Label>
              <Input
                value={pEmail}
                onChange={(e) => setPEmail(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPartnerModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!pName.trim()}
              onClick={() => {
                addOrUpdatePartner({
                  id: editingPartner?.id,
                  code: pCode.trim(),
                  name: pName.trim(),
                  region: pRegion,
                  city: pCity.trim() || pRegion,
                  settlementCurrency: pCcy,
                  contactEmail: pEmail.trim() || "ops@partner-example.invalid",
                  status: editingPartner?.status ?? "Active",
                });
                toast.success(
                  editingPartner ? "Partner updated" : "Partner added",
                );
                setPartnerModalOpen(false);
              }}
            >
              Save Partner
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal 2: Fax / Document Linker (HQ PIN) */}
      <Dialog
        open={Boolean(linkScanId) && !linkPinOpen}
        onOpenChange={(o) => !o && setLinkScanId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Fax / Document Linker</DialogTitle>
            <DialogDescription>
              Link scan {linkScanId} to a hawala instruction leg. Updates BR-08 and hawala timeline.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Label htmlFor="hq-link-hawala">Target Hawala Ref</Label>
            <Select value={linkHawalaRef} onValueChange={setLinkHawalaRef}>
              <SelectTrigger id="hq-link-hawala">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {hawalas.map((h) => (
                  <SelectItem key={h.ref} value={h.ref}>
                    {h.ref} ({h.originBranch} → {h.receivingBranch})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setLinkScanId(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!linkHawalaRef}
              onClick={() => setLinkPinOpen(true)}
            >
              Proceed to HQ PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={linkPinOpen}
        onOpenChange={setLinkPinOpen}
        variant="HQ PIN"
        title="HQ PIN — Link Inbound Fax Scan"
        reason={`Link fax scan ${linkScanId} to ${linkHawalaRef}.`}
        onVerified={() => {
          if (!linkScanId) return;
          linkInboundScan(linkScanId, linkHawalaRef, hqActor);
          toast.success(`${linkScanId} linked to ${linkHawalaRef}`);
          setLinkScanId(null);
        }}
      />

      {/* Modal 3: Resolve Reconciliation Discrepancy (HQ PIN) */}
      <Dialog
        open={Boolean(discTarget) && !discPinOpen}
        onOpenChange={(o) => !o && setDiscTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resolve Reconciliation Discrepancy</DialogTitle>
            <DialogDescription>
              {discTarget
                ? `${discTarget.statementRef} · ${discTarget.discrepancyNote ?? ""} (No automatic balance change).`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="hq-disc-reason">Resolution Reason</Label>
            <Input
              id="hq-disc-reason"
              value={discReason}
              onChange={(e) => setDiscReason(e.target.value)}
              placeholder="Explain partner vs internal difference..."
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDiscTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!discReason.trim()}
              onClick={() => setDiscPinOpen(true)}
            >
              Proceed to HQ PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={discPinOpen}
        onOpenChange={setDiscPinOpen}
        variant="HQ PIN"
        title="HQ PIN — Resolve Reconciliation Discrepancy"
        reason={
          discTarget
            ? `Resolve ${discTarget.statementRef}: ${discReason}`
            : ""
        }
        onVerified={() => {
          if (!discTarget) return;
          resolveStatementDiscrepancy({
            lineId: discTarget.id,
            reason: discReason,
            actor: hqActor,
          });
          toast.success(`${discTarget.statementRef} discrepancy resolved`);
          setDiscTarget(null);
          setDiscReason("");
        }}
      />
    </div>
  );
}

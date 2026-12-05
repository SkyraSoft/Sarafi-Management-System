import { useEffect, useState } from "react";
import { Lock, Mail, Plus, ShieldCheck } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  EmptyState,
  ErrorState,
  PageHeader,
  PinPrompt,
  SectionCard,
  TimeframeFilter,
  type TimeframeValue,
} from "@/components/sarafi";
import { Badge } from "@/components/ui/badge";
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
import { BRANCH_IDS, BRANCH_REGISTRY, type BranchId } from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { useCashStore } from "@/stores/cashStore";
import { useHqRoleStore } from "@/stores/hqRoleStore";
import { useLedgerStore } from "@/stores/ledgerStore";
import { useSecurityLogStore } from "@/stores/securityLogStore";

const SIX_TIER_MATRIX = [
  {
    tier: "Tier 1 — Main Admin Only",
    authority:
      "Day-1 setup, customer creation & activation resend, VIP overdrafts, closings/Faraq, prior-day reversals, partner onboarding, major expenses, acquisitions/valuations, write-offs",
    prototypeRoles: "Main Admin, HQ Finance (financial items), HQ Backup Approver (except write-offs/freeze)",
  },
  {
    tier: "Tier 2 — Main Admin + Other Branch",
    authority: "Inter-location settlements, cross-branch recalls, large liquidity escalations",
    prototypeRoles: "Main Admin + Sending/Receiving Branch Manager",
  },
  {
    tier: "Tier 3 — Receiving Branch Only",
    authority: "Executing incoming Hawala, hybrid split, and scheduled payouts",
    prototypeRoles: "Receiving Branch Manager / Counter Teller",
  },
  {
    tier: "Tier 4 — Local Branch Manager Only",
    authority: "Day-start confirmation, customer creation, vault sweeps, rate overrides, same-day local reversals, petty expenses, ORIGINAL print-jam retry",
    prototypeRoles: "Branch Manager",
  },
  {
    tier: "Tier 5 — Counter Teller",
    authority: "Routine deposits, withdrawals, swaps, K2K for existing customers (cannot create customers)",
    prototypeRoles: "Counter Teller",
  },
  {
    tier: "Tier 6 — Customer Self-Service",
    authority: "MySarafi email + password login after activation, view/track, pre-submit beneficiaries/KYC/disputes, self-service password reset",
    prototypeRoles: "MySarafi Customer",
  },
];

export function AdminSettingsPage() {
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

  const hqRole = useHqRoleStore((s) => s.role);
  const hqActor = `${hqRole} (HQ)`;
  const [timeframe, setTimeframe] = useState<TimeframeValue>({
    preset: "All Records",
  });
  const [activeTab, setActiveTab] = useState("day1");

  const day1SetupCompleted = useSecurityLogStore((s) => s.day1SetupCompleted);
  const day1CompletedBy = useSecurityLogStore((s) => s.day1CompletedBy);
  const day1CompletedAt = useSecurityLogStore((s) => s.day1CompletedAt);
  const day1Balances = useSecurityLogStore((s) => s.day1Balances);
  const completeDay1Setup = useSecurityLogStore((s) => s.completeDay1Setup);
  const staffMembers = useSecurityLogStore((s) => s.staffMembers);
  const sendStaffInvite = useSecurityLogStore((s) => s.sendStaffInvite);
  const securityEvents = useSecurityLogStore((s) => s.events);
  const recordEvent = useSecurityLogStore((s) => s.recordEvent);

  const positions = useCashStore((s) => s.positions);
  const printAuditLog = useLedgerStore((s) => s.printAuditLog);

  // Day-1 local editable copy before lock
  const [day1Draft, setDay1Draft] = useState(day1Balances);
  const [day1PinOpen, setDay1PinOpen] = useState(false);

  // Add branch bank account modal (HQ PIN)
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [bankBranch, setBankBranch] = useState<BranchId>("UAE");
  const [bankCcy, setBankCcy] = useState<CurrencyCode>("AED");
  const [bankName, setBankName] = useState("");
  const [bankPinOpen, setBankPinOpen] = useState(false);

  if (isErrorMode) {
    return (
      <div className="space-y-6" data-testid="hq-settings-page">
        <PageHeader
          title="HQ-16 · System Administration"
          description="Day-1 setup, staff invites & PIN locks, branch registry, 6-tier permissions, and audit logs."
        />
        <ErrorState
          title="Unable to load HQ System Administration"
          description="Simulated network error (?error=1)."
          onRetry={() => window.location.assign("/admin/system")}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="hq-settings-page">
      <PageHeader
        title="HQ-16 · System Administration"
        description="Day-1 opening setup, staff invites & PIN locks, read-only branch/currency registry, 6-tier RBAC matrix, and print/security audit logs."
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
            <TabsTrigger value="day1">Day-1 Opening Setup</TabsTrigger>
            <TabsTrigger value="staff">Staff, Invites &amp; PIN Locks</TabsTrigger>
            <TabsTrigger value="branches">Branches &amp; Bank Accounts</TabsTrigger>
            <TabsTrigger value="permissions">6-Tier Permissions</TabsTrigger>
            <TabsTrigger value="audit">Reprint &amp; Security Audit Logs</TabsTrigger>
          </TabsList>

          {/* TAB 1: Day-1 Opening Setup */}
          <TabsContent value="day1" className="space-y-4 pt-3">
            <SectionCard
              title="1. Day-1 Setup Status"
              description="Main Admin initializes starting vault cash per branch/currency/location and locks the opening batch."
            >
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Badge
                    variant={day1SetupCompleted ? "secondary" : "outline"}
                    data-testid="hq16-day1-status"
                  >
                    {day1SetupCompleted
                      ? `Completed & Locked (${day1CompletedAt})`
                      : "Pending Day-1 Confirmation"}
                  </Badge>
                  {day1CompletedBy ? (
                    <span className="text-muted-foreground">
                      By {day1CompletedBy}
                    </span>
                  ) : null}
                </div>
                {!day1SetupCompleted && !isEmptyMode ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setDay1PinOpen(true)}
                    data-testid="hq16-day1-confirm-btn"
                  >
                    Confirm &amp; Lock Day-1 Setup
                  </Button>
                ) : null}
              </div>
            </SectionCard>

            <SectionCard
              title="2. Starting Vault Balances (Per Branch & Currency)"
              description="Locked against silent edits once Day-1 setup is confirmed."
            >
              {isEmptyMode ? (
                <EmptyState
                  title="No Day-1 rows"
                  description="Opening setup rows appear here."
                />
              ) : (
                <div className="space-y-2 text-xs">
                  {day1Draft.map((row, idx) => (
                    <div
                      key={`${row.branch}-${row.currency}`}
                      className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center rounded border border-border p-2.5"
                    >
                      <span className="font-medium">{row.branch}</span>
                      <span>{row.location}</span>
                      <span className="font-mono">{row.currency}</span>
                      <Input
                        type="number"
                        aria-label={`${row.branch} ${row.location} ${row.currency} opening balance`}
                        disabled={day1SetupCompleted}
                        value={row.amount}
                        onChange={(e) =>
                          setDay1Draft((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, amount: e.target.value } : r,
                            ),
                          )
                        }
                      />
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </TabsContent>

          {/* TAB 2: Staff, Invites & PIN Locks */}
          <TabsContent value="staff" className="space-y-4 pt-3">
            <SectionCard
              title="1. Staff PIN Policy & Lock States"
              description="Prototype accepts universal PIN 1234; invited staff can set their private 4-6 digit PIN via /staff/set-pin."
            >
              <p className="text-xs text-muted-foreground flex items-center gap-2">
                <Lock className="h-4 w-4 text-primary shrink-0" />
                Staff records remain &quot;Locked until attributed employee enters PIN&quot; until PIN setup completes.
              </p>
            </SectionCard>

            <SectionCard title="2. Staff Directory & Invites">
              {isEmptyMode ? (
                <EmptyState
                  title="No staff records"
                  description="Branch and HQ staff appear here."
                />
              ) : (
                <div className="space-y-2 text-xs">
                  {staffMembers.map((stf) => (
                    <div
                      key={stf.id}
                      data-testid={`hq16-staff-${stf.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2.5"
                    >
                      <div>
                        <span className="font-semibold">{stf.name}</span>
                        <Badge variant="outline" className="ml-2">
                          {stf.branch} · {stf.role}
                        </Badge>
                        <p className="text-[11px] text-muted-foreground">
                          {stf.email}
                          {stf.inviteSentAt
                            ? ` · Invite sent ${stf.inviteSentAt}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            stf.pinLockState === "Active"
                              ? "secondary"
                              : "destructive"
                          }
                        >
                          {stf.pinLockState}
                        </Badge>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs gap-1"
                          data-testid={`hq16-invite-${stf.id}`}
                          onClick={() => {
                            sendStaffInvite(stf.id, hqActor);
                            toast.success(`Invite queued in Dev Mailbox for ${stf.email}`);
                          }}
                        >
                          <Mail className="h-3 w-3" />
                          Send Invite
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </TabsContent>

          {/* TAB 3: Branches & Bank Accounts */}
          <TabsContent value="branches" className="space-y-4 pt-3">
            <SectionCard
              title="1. Read-Only Branch & Currency Registry"
              description="Fixed 3-branch, 3-currency architecture (no new branches or currencies can be created)."
            >
              {isEmptyMode ? (
                <EmptyState title="No branches" description="Registry empty." />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  {BRANCH_IDS.map((bId) => {
                    const b = BRANCH_REGISTRY[bId];
                    return (
                      <div
                        key={bId}
                        className="rounded border border-border p-3 space-y-1"
                      >
                        <p className="font-semibold">{b.label}</p>
                        <p className="text-muted-foreground">
                          Primary: {b.primaryCurrency} · Timezone: {b.ianaTimezone} ({b.utcOffsetLabel})
                        </p>
                        <p className="text-muted-foreground">
                          Supported: {CURRENCY_CODES.join(", ")}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="2. Branch-Owned Bank Accounts (Per Currency)"
              description="No shared/common bank accounts across branches."
              actions={
                <Button
                  type="button"
                  size="sm"
                  className="gap-1"
                  onClick={() => {
                    setBankName("");
                    setBankModalOpen(true);
                  }}
                  data-testid="hq16-add-bank-btn"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Bank Account
                </Button>
              }
            >
              {isEmptyMode ? (
                <EmptyState title="No bank accounts" description="Empty." />
              ) : (
                <div className="space-y-2 text-xs">
                  {BRANCH_IDS.map((bId) =>
                    CURRENCY_CODES.flatMap((ccy) =>
                      positions[bId][ccy].bankAccounts.map((ba) => (
                        <div
                          key={ba.id}
                          className="flex items-center justify-between rounded border border-border px-3 py-2"
                        >
                          <div>
                            <span className="font-medium">{ba.accountName}</span>
                            <Badge variant="outline" className="ml-2">
                              {bId} · {ccy}
                            </Badge>
                          </div>
                          <span className="font-mono">
                            {ccy} {ba.usableBankBalance.amount}
                          </span>
                        </div>
                      )),
                    ),
                  )}
                </div>
              )}
            </SectionCard>
          </TabsContent>

          {/* TAB 4: 6-Tier Permissions */}
          <TabsContent value="permissions" className="space-y-4 pt-3">
            <SectionCard
              title="1. Current Prototype Roles"
              description="Active role selectors in HQ, Branch, and MySarafi headers."
            >
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge variant="secondary">Main Admin (Active: {hqRole})</Badge>
                <Badge variant="secondary">HQ Backup Approver</Badge>
                <Badge variant="secondary">HQ Finance</Badge>
                <Badge variant="outline">Branch Manager</Badge>
                <Badge variant="outline">Counter Teller</Badge>
                <Badge variant="outline">MySarafi Customer</Badge>
              </div>
            </SectionCard>

            <SectionCard title="2. Read-Only 6-Tier Approval Matrix">
              {isEmptyMode ? (
                <EmptyState title="Matrix hidden" description="Empty." />
              ) : (
                <div className="space-y-2 text-xs">
                  {SIX_TIER_MATRIX.map((row) => (
                    <div
                      key={row.tier}
                      className="rounded border border-border p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold flex items-center gap-1.5">
                          <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                          {row.tier}
                        </span>
                        <Badge variant="outline">{row.prototypeRoles}</Badge>
                      </div>
                      <p className="text-muted-foreground">{row.authority}</p>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </TabsContent>

          {/* TAB 5: Reprint & Security Audit Logs */}
          <TabsContent value="audit" className="space-y-4 pt-3">
            <SectionCard title="1. All-Branch Print Audit Log">
              {isEmptyMode || printAuditLog.length === 0 ? (
                <EmptyState
                  title="No print audit entries"
                  description="ORIGINAL and COPY / REPRINT logs appear here."
                />
              ) : (
                <div className="space-y-1.5 text-xs">
                  {printAuditLog.map((p) => (
                    <div
                      key={p.id}
                      data-testid={`hq16-print-${p.ref}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2"
                    >
                      <div>
                        <span className="font-mono font-medium">{p.ref}</span>
                        <span className="ml-2">{p.templateTitle}</span>
                        <span className="ml-2 text-muted-foreground">
                          ({p.timestamp})
                        </span>
                        {p.reason ? (
                          <span className="ml-2 text-amber-800">
                            Reason: {p.reason}
                          </span>
                        ) : null}
                      </div>
                      <Badge
                        variant={
                          p.mode === "ORIGINAL" ? "secondary" : "destructive"
                        }
                      >
                        {p.mode}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard title="2. Security Event Log">
              {isEmptyMode || securityEvents.length === 0 ? (
                <EmptyState
                  title="No security events"
                  description="Logins, failed PINs, password resets, activation emails, and HQ approvals appear here."
                />
              ) : (
                <div className="space-y-1.5 text-xs">
                  {securityEvents.map((ev) => (
                    <div
                      key={ev.id}
                      data-testid={`hq16-sec-${ev.eventType}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-border px-3 py-2"
                    >
                      <div>
                        <Badge variant="outline" className="mr-2">
                          {ev.eventType}
                        </Badge>
                        <span className="font-medium">{ev.actor}</span>
                        <span className="ml-2 text-muted-foreground">
                          {ev.detail}
                        </span>
                      </div>
                      <span className="text-[11px] text-muted-foreground font-mono">
                        {ev.timestamp}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </TabsContent>
        </Tabs>
      )}

      <PinPrompt
        open={day1PinOpen}
        onOpenChange={setDay1PinOpen}
        variant="HQ PIN"
        title="HQ PIN — Confirm & Lock Day-1 Setup"
        reason="Lock Day-1 starting vault balances across all branches."
        onVerified={() => {
          completeDay1Setup(day1Draft, hqActor);
          toast.success("Day-1 Opening Setup confirmed & locked");
        }}
      />

      <Dialog
        open={bankModalOpen && !bankPinOpen}
        onOpenChange={(o) => !o && setBankModalOpen(false)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Branch-Owned Bank Account</DialogTitle>
            <DialogDescription>
              Each bank account belongs to one branch and one currency.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Branch</Label>
                <Select
                  value={bankBranch}
                  onValueChange={(v) => setBankBranch(v as BranchId)}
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
              <div className="space-y-1">
                <Label>Currency</Label>
                <Select
                  value={bankCcy}
                  onValueChange={(v) => setBankCcy(v as CurrencyCode)}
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
              <Label>Bank Account Name</Label>
              <Input
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g. ADCB AED Operations"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setBankModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!bankName.trim()}
              onClick={() => setBankPinOpen(true)}
            >
              Proceed to HQ PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PinPrompt
        open={bankPinOpen}
        onOpenChange={setBankPinOpen}
        variant="HQ PIN"
        title="HQ PIN — Add Bank Account"
        reason={`Register ${bankName} (${bankBranch} · ${bankCcy}).`}
        onVerified={() => {
          useCashStore.setState((state) => {
            const cur = state.positions[bankBranch][bankCcy];
            return {
              positions: {
                ...state.positions,
                [bankBranch]: {
                  ...state.positions[bankBranch],
                  [bankCcy]: {
                    ...cur,
                    bankAccounts: [
                      ...cur.bankAccounts,
                      {
                        id: `bank-${Date.now()}`,
                        accountName: bankName.trim(),
                        usableBankBalance: { amount: "0.00", currency: bankCcy },
                        unmatchedSuspense: { amount: "0.00", currency: bankCcy },
                        allocation: {
                          source1: { amount: "0.00", currency: bankCcy },
                          source2: { amount: "0.00", currency: bankCcy },
                          source3: { amount: "0.00", currency: bankCcy },
                        },
                      },
                    ],
                  },
                },
              },
            };
          });
          recordEvent({
            eventType: "HQ Approval",
            actor: hqActor,
            branchOrScope: bankBranch,
            detail: `Added bank account ${bankName.trim()} (${bankCcy})`,
          });
          toast.success(`Bank account ${bankName.trim()} added`);
          setBankModalOpen(false);
        }}
      />
    </div>
  );
}

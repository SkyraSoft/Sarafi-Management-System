import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { NavLink, Outlet, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  CounterModalsHost,
  NotificationBell,
  TimeframeFilter,
  type MockNotificationItem,
} from "@/components/sarafi";
import { PortalSwitcher } from "@/components/sarafi/PortalSwitcher";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BRANCH_IDS,
  BRANCH_REGISTRY,
  type BranchId,
} from "@/config/branches";
import { BRAND_CONFIG, BrandLogo } from "@/config/brand";
import { HqOmniSearch } from "@/components/sarafi/HqOmniSearch";
import { HQ_NAV_ITEMS } from "@/config/hqNavigation";
import { formatBranchClock } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { useHqApprovals } from "@/stores/hqApprovalsStore";
import {
  useHqRoleStore,
  type HqLocationFilter,
  type HqRole,
} from "@/stores/hqRoleStore";
import { useModalStore, type CounterModalType } from "@/stores/modalStore";
import { useRoleStore } from "@/stores/roleStore";
import { useTimeframeStore } from "@/stores/timeframeStore";

const HQ_MAPPED_ACTIONS: Array<{
  label: string;
  action: "add_customer" | Exclude<CounterModalType, null>;
}> = [
  { label: "Add New Customer", action: "add_customer" },
  { label: "New Cash Deposit / 3rd-Party Deposit", action: "deposit" },
  { label: "New Cash Withdrawal", action: "withdrawal" },
  { label: "New Hawala Transfer", action: "hawala" },
  { label: "Katha-to-Katha Peer Transfer", action: "k2k" },
  { label: "Record Expense / Bank Charge", action: "expense" },
];

const HQ_UNMAPPED_ACTIONS = [
  "Record Currency Acquisition",
  "Record Inter-Location Settlement",
  "Log / Scan Inbound Fax",
] as const;

export function AdminLayout() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const hqRoleParam = searchParams.get("hqrole");

  const role = useHqRoleStore((s) => s.role);
  const setRole = useHqRoleStore((s) => s.setRole);
  const locationFilter = useHqRoleStore((s) => s.locationFilter);
  const setLocationFilter = useHqRoleStore((s) => s.setLocationFilter);

  const setActiveBranchId = useDevBranchStore((s) => s.setActiveBranchId);
  const setAddCustomerModalOpen = useRoleStore(
    (s) => s.setAddCustomerModalOpen,
  );
  const openCounterModal = useModalStore((s) => s.openCounterModal);
  const timeframe = useTimeframeStore((s) => s.timeframe);
  const setTimeframe = useTimeframeStore((s) => s.setTimeframe);

  const approvals = useHqApprovals();

  const [collapsed, setCollapsed] = useState(false);
  const [now, setNow] = useState(() => new Date());

  // Acting location picker for mapped Quick Actions
  const [pendingQuickAction, setPendingQuickAction] = useState<
    "add_customer" | "fax" | Exclude<CounterModalType, null> | null
  >(null);
  const [actingBranch, setActingBranch] = useState<BranchId>("UAE");

  useEffect(() => {
    if (hqRoleParam === "main") setRole("Main Admin");
    else if (hqRoleParam === "backup") setRole("HQ Backup Approver");
    else if (hqRoleParam === "finance") setRole("HQ Finance");
  }, [hqRoleParam, setRole]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const notificationItems = useMemo<MockNotificationItem[]>(
    () =>
      approvals.map((a) => ({
        id: a.id,
        title: `${a.type} · ${a.ref} (${a.branch})`,
        detail: a.summary,
        timeLabel: a.requestedAt,
        status: "Due Today",
        unread: true,
      })),
    [approvals],
  );

  const launchMappedAction = () => {
    if (!pendingQuickAction) return;
    setActiveBranchId(actingBranch);
    if (pendingQuickAction === "add_customer") {
      setAddCustomerModalOpen(true);
    } else if (pendingQuickAction === "fax") {
      setLocationFilter(actingBranch);
      navigate("/admin/partners?tab=faxes&quick=fax");
    } else {
      openCounterModal(pendingQuickAction);
    }
    setPendingQuickAction(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Prototype Banner */}
      <div className="no-print bg-amber-50 border-b border-amber-200 px-4 py-1 text-center text-xs font-medium text-amber-900">
        PROTOTYPE — mock data, not for operational use
      </div>

      <div className="flex flex-1 min-h-0">
        {/* HQ Sidebar (16 items) */}
        <aside
          aria-label="HQ Navigation"
          className={cn(
            "no-print shrink-0 border-r border-border bg-card flex flex-col transition-all duration-200",
            collapsed ? "w-16" : "w-64",
          )}
        >
          <div className="flex items-center justify-between gap-2 px-3 py-3 border-b border-border">
            <div className="flex items-center gap-2 min-w-0">
              <BrandLogo className="h-7 w-7 text-primary shrink-0" />
              {!collapsed ? (
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">
                    {BRAND_CONFIG.productName}
                  </p>
                  <p className="text-[11px] text-primary font-medium truncate">
                    Main Admin / HQ
                  </p>
                </div>
              ) : null}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setCollapsed((c) => !c)}
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </Button>
          </div>

          <nav className="flex-1 overflow-y-auto p-2 space-y-0.5">
            {HQ_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.code}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs transition-colors",
                    isActive
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )
                }
              >
                <span className="font-mono text-[10px] shrink-0 w-10">
                  {item.code}
                </span>
                {!collapsed ? (
                  <span className="truncate">{item.label}</span>
                ) : null}
              </NavLink>
            ))}
          </nav>
        </aside>

        {/* Main Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Persistent Header */}
          <header className="no-print sticky top-0 z-20 border-b border-border bg-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={locationFilter}
                onValueChange={(v) => setLocationFilter(v as HqLocationFilter)}
              >
                <SelectTrigger
                  aria-label={`Location: ${locationFilter}`}
                  className="h-8 w-40 text-xs"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All Locations">All Locations</SelectItem>
                  {BRANCH_IDS.map((bId) => (
                    <SelectItem key={bId} value={bId}>
                      {bId}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* 3 Branch-Local Clocks */}
              <div
                className="hidden xl:flex items-center gap-2 text-[11px] text-muted-foreground bg-muted/40 rounded-md px-2.5 py-1 border border-border"
                aria-label="Branch local clocks"
              >
                <Clock className="h-3.5 w-3.5 text-primary" />
                {BRANCH_IDS.map((bId) => {
                  const cfg = BRANCH_REGISTRY[bId];
                  return (
                    <span key={bId} className="whitespace-nowrap">
                      <strong className="text-foreground">{bId}</strong>{" "}
                      {formatBranchClock(now, cfg.ianaTimezone)} ({cfg.utcOffsetLabel})
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <HqOmniSearch />
              <TimeframeFilter value={timeframe} onChange={setTimeframe} />

              <NotificationBell items={notificationItems} />

              {/* 9 HQ + Quick Action Shortcuts */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" className="h-8 gap-1 text-xs">
                    <Plus className="h-3.5 w-3.5" />
                    Quick Action
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-72">
                  <DropdownMenuLabel className="text-xs text-muted-foreground">
                    HQ Quick Actions
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {HQ_MAPPED_ACTIONS.map(({ label, action }) => (
                    <DropdownMenuItem
                      key={label}
                      onSelect={() => {
                        setActingBranch(
                          locationFilter === "All Locations"
                            ? "UAE"
                            : locationFilter,
                        );
                        setPendingQuickAction(action);
                      }}
                    >
                      {label}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  {HQ_UNMAPPED_ACTIONS.map((label) => (
                    <DropdownMenuItem
                      key={label}
                      onSelect={() => {
                        if (label === "Record Currency Acquisition") {
                          navigate("/admin/inventory?quick=acq");
                        } else if (label === "Record Inter-Location Settlement") {
                          navigate("/admin/vaults?tab=settlement&quick=settle");
                        } else {
                          setActingBranch(
                            locationFilter === "All Locations"
                              ? "UAE"
                              : locationFilter,
                          );
                          setPendingQuickAction("fax");
                        }
                      }}
                    >
                      {label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {/* HQ Role Switcher */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 text-xs"
                    aria-label={`HQ role menu: ${role}`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                    <span>{role}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="text-xs text-muted-foreground">
                    Switch role (prototype only)
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {(
                    [
                      "Main Admin",
                      "HQ Backup Approver",
                      "HQ Finance",
                    ] as HqRole[]
                  ).map((r) => (
                    <DropdownMenuItem
                      key={r}
                      onSelect={() => {
                        setRole(r);
                        toast.info(`Switched HQ role to ${r}`);
                      }}
                    >
                      <UserCheck className="h-3.5 w-3.5 mr-2" />
                      <span>{r}</span>
                      {role === r ? (
                        <Badge variant="outline" className="ml-auto text-[10px]">
                          Active
                        </Badge>
                      ) : null}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <PortalSwitcher />
            </div>
          </header>

          <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto">
            <Outlet />
          </main>
        </div>
      </div>

      {/* Acting Location Dialog for HQ Quick Actions */}
      <Dialog
        open={pendingQuickAction !== null}
        onOpenChange={(open) => {
          if (!open) setPendingQuickAction(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Select Acting Location</DialogTitle>
            <DialogDescription>
              Choose which branch location this HQ Quick Action operates on.
            </DialogDescription>
          </DialogHeader>
          <Select
            value={actingBranch}
            onValueChange={(v) => setActingBranch(v as BranchId)}
          >
            <SelectTrigger aria-label="Acting location">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BRANCH_IDS.map((bId) => (
                <SelectItem key={bId} value={bId}>
                  {BRANCH_REGISTRY[bId].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingQuickAction(null)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={launchMappedAction}>
              Continue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CounterModalsHost />
    </div>
  );
}

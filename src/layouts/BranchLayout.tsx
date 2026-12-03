import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  ArrowLeftRight,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileBarChart2,
  HandCoins,
  LayoutDashboard,
  Lock,
  Palette,
  Receipt,
  Repeat,
  UserCircle2,
  Users,
  Vault,
  WalletCards,
} from "lucide-react";
import { BRAND_CONFIG, BrandLogo } from "@/config/brand";
import { BRANCH_REGISTRY } from "@/config/branches";
import { formatBranchClock } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  NotificationBell,
  QuickActionMenu,
  TimeframeFilter,
  type MockNotificationItem,
  type TimeframeValue,
} from "@/components/sarafi";

const BRANCH_NAV_ITEMS = [
  { code: "BR-01", label: "Dashboard", to: "/branch/dashboard", icon: LayoutDashboard },
  { code: "BR-02", label: "Customers", to: "/branch/customers", icon: Users },
  { code: "BR-03", label: "Transactions", to: "/branch/transactions", icon: WalletCards },
  { code: "BR-04", label: "Hawala & Transfers", to: "/branch/hawala", icon: ArrowLeftRight },
  { code: "BR-05", label: "Currency & Swaps", to: "/branch/swaps", icon: Repeat },
  { code: "BR-06", label: "Loans & Commitments", to: "/branch/loans", icon: HandCoins },
  { code: "BR-07", label: "Cash & Vault", to: "/branch/cash-vault", icon: Vault },
  { code: "BR-08", label: "Expenses", to: "/branch/expenses", icon: Receipt },
  { code: "BR-09", label: "Daily Close", to: "/branch/daily-close", icon: CalendarCheck2 },
  { code: "BR-10", label: "Reports", to: "/branch/reports", icon: FileBarChart2 },
] as const;

const INITIAL_NOTIFICATIONS: MockNotificationItem[] = [
  {
    id: "n-1",
    title: "Pending Hawala Payout",
    detail: "Transfer HW-1042 awaiting customer pickup at counter.",
    timeLabel: "10m ago",
    status: "Pending",
    unread: true,
  },
  {
    id: "n-2",
    title: "Loan Due Today",
    detail: "Customer C-0192 repayment reminder scheduled for today.",
    timeLabel: "45m ago",
    status: "Due Today",
    unread: false,
  },
  {
    id: "n-3",
    title: "Daily Close Reminder",
    detail: "Verify physical vault count before end-of-day submission.",
    timeLabel: "2h ago",
    status: "Upcoming",
    unread: false,
  },
];

export function BranchLayout() {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const branch = BRANCH_REGISTRY[activeBranchId];

  const [collapsed, setCollapsed] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [timeframe, setTimeframe] = useState<TimeframeValue>({ preset: "Today" });
  const [notifications] = useState<MockNotificationItem[]>(
    INITIAL_NOTIFICATIONS,
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Persistent Prototype Banner */}
      <div className="no-print bg-amber-50 border-b border-amber-200 px-4 py-1 text-center text-xs font-medium text-amber-900">
        PROTOTYPE — mock data, not for operational use
      </div>

      <div className="flex flex-1 min-h-0">
        {/* Left Collapsible Sidebar */}
        <aside
          className={cn(
            "no-print shrink-0 border-r border-border bg-card flex flex-col transition-all duration-200",
            collapsed ? "w-16" : "w-60",
          )}
        >
          {/* Brand Header */}
          <div className="h-14 border-b border-border px-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandLogo className="h-8 w-8 shrink-0" />
              {!collapsed ? (
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-foreground leading-tight">
                    {BRAND_CONFIG.businessName}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground leading-tight">
                    {BRAND_CONFIG.productName}
                  </p>
                </div>
              ) : null}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0 text-muted-foreground"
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

          {/* Navigation Links */}
          <nav className="flex-1 overflow-y-auto p-2 space-y-0.5" aria-label="Branch Navigation">
            {BRANCH_NAV_ITEMS.map(({ code, label, to, icon: Icon }) => {
              const link = (
                <NavLink
                  key={code}
                  to={to}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      collapsed && "justify-center px-2",
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed ? (
                    <span className="truncate flex-1">{label}</span>
                  ) : null}
                </NavLink>
              );

              if (collapsed) {
                return (
                  <Tooltip key={code}>
                    <TooltipTrigger asChild>{link}</TooltipTrigger>
                    <TooltipContent side="right">
                      {label} ({code})
                    </TooltipContent>
                  </Tooltip>
                );
              }
              return link;
            })}
          </nav>

          {/* Subtle footer info */}
          {!collapsed ? (
            <div className="border-t border-border p-3 text-[11px] text-muted-foreground">
              <p className="font-medium text-foreground">{branch.label}</p>
              <p>Primary: {branch.primaryCurrency}</p>
            </div>
          ) : null}
        </aside>

        {/* Main Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Persistent Top Header */}
          <header className="no-print h-14 shrink-0 border-b border-border bg-card px-4 lg:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {/* Locked Branch Badge */}
              <div className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                <Lock className="h-3 w-3" />
                <span>Branch: {branch.id}</span>
              </div>

              {/* Live Branch-Local Clock */}
              <div className="hidden sm:inline-flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                <Clock className="h-3.5 w-3.5" />
                <span>{formatBranchClock(now, branch.ianaTimezone)}</span>
                <span className="text-[11px] text-muted-foreground/80">
                  ({branch.utcOffsetLabel})
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <TimeframeFilter value={timeframe} onChange={setTimeframe} />
              <NotificationBell items={notifications} />
              <QuickActionMenu />

              {/* Mock Employee Menu */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                  >
                    <UserCircle2 className="h-4 w-4 text-muted-foreground" />
                    <span className="hidden md:inline">Teller / Branch Manager</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                    Signed in (Mock Session)
                    <p className="mt-0.5 text-sm font-medium text-foreground">
                      Teller / Branch Manager
                    </p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="cursor-pointer gap-2">
                    <NavLink to="/dev/design-system">
                      <Palette className="h-4 w-4 text-muted-foreground" />
                      <span>Dev: Design System</span>
                    </NavLink>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          {/* Main Content Area */}
          <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}

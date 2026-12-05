import { useEffect, useMemo, useState } from "react";
import {
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  MapPin,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { Link, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { NotificationBell, type MockNotificationItem } from "@/components/sarafi";
import { PortalSwitcher } from "@/components/sarafi/PortalSwitcher";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BRAND_CONFIG, BrandLogo } from "@/config/brand";
import { cn } from "@/lib/utils";
import {
  findCustomerGloballyById,
  useCustomerAuthStore,
} from "@/stores/customerAuthStore";
import { useCustomerNotificationsStore } from "@/stores/customerNotificationsStore";
import { useCustomersStore } from "@/stores/customersStore";

const INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

const CUSTOMER_NAV = [
  { label: "Overview", to: "/my/dashboard", icon: LayoutDashboard },
  { label: "Statements", to: "/my/statements", icon: FileSpreadsheet },
  { label: "Tracking", to: "/my/tracking", icon: MapPin },
  { label: "Beneficiaries", to: "/my/beneficiaries", icon: Users },
  { label: "Profile", to: "/my/profile", icon: UserCheck },
] as const;

export function CustomerLayout() {
  const location = useLocation();
  const navigate = useNavigate();

  const currentCustomerId = useCustomerAuthStore((s) => s.currentCustomerId);
  const lastActivityAt = useCustomerAuthStore((s) => s.lastActivityAt);
  const logout = useCustomerAuthStore((s) => s.logout);
  const touchActivity = useCustomerAuthStore((s) => s.touchActivity);

  // Subscribe to customersByBranch so UI updates if customer changes
  useCustomersStore((s) => s.customersByBranch);
  const customer = findCustomerGloballyById(currentCustomerId);

  const notificationsByCustomer = useCustomerNotificationsStore(
    (s) => s.notificationsByCustomer,
  );

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // 10-minute inactivity auto-logout (uses real timers; compatible with page.clock)
  useEffect(() => {
    if (!currentCustomerId) return;
    const onActivity = () => touchActivity();
    const events = ["mousedown", "keydown", "touchstart", "scroll"] as const;
    for (const ev of events) {
      window.addEventListener(ev, onActivity, { passive: true });
    }
    const timer = window.setInterval(() => {
      const state = useCustomerAuthStore.getState();
      if (
        state.currentCustomerId &&
        Date.now() - state.lastActivityAt >= INACTIVITY_TIMEOUT_MS
      ) {
        state.logout("You were signed out after 10 minutes of inactivity.");
        navigate("/my/login", { replace: true });
      }
    }, 15_000);

    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, onActivity);
      }
      window.clearInterval(timer);
    };
  }, [currentCustomerId, lastActivityAt, touchActivity, navigate]);

  const bellItems = useMemo<MockNotificationItem[]>(() => {
    if (!customer) return [];
    const list = notificationsByCustomer[customer.id] ?? [];
    return list.map((n) => ({
      id: n.id,
      title: n.title,
      detail: `${n.detail} (${n.recordId})`,
      timeLabel: n.timeLabel,
      status: n.unread ? "Due Today" : "Completed",
      unread: n.unread,
    }));
  }, [customer, notificationsByCustomer]);

  if (!customer) {
    return <Navigate to="/my/login" replace />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground pb-16 md:pb-0">
      {/* Prototype Banner */}
      <div className="no-print bg-amber-50 border-b border-amber-200 px-3 py-1 text-center text-xs font-medium text-amber-900">
        PROTOTYPE — mock data, not for operational use
      </div>

      {/* Top Bar */}
      <header className="no-print sticky top-0 z-30 border-b border-border bg-card">
        <div className="mx-auto max-w-6xl px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/my/dashboard"
              className="flex items-center gap-2 min-w-0"
            >
              <BrandLogo className="h-7 w-7 text-primary shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">
                  {BRAND_CONFIG.productName}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  MySarafi Customer Portal
                </p>
              </div>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav
            aria-label="MySarafi navigation"
            className="hidden md:flex items-center gap-1"
          >
            {CUSTOMER_NAV.map(({ label, to, icon: Icon }) => {
              const active = location.pathname.startsWith(to);
              return (
                <Link
                  key={to}
                  to={to}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <NotificationBell items={bellItems} />
            <PortalSwitcher />

            <DropdownMenu
              open={mobileMenuOpen}
              onOpenChange={setMobileMenuOpen}
            >
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 max-w-[160px]"
                  aria-label="Customer account menu"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span className="truncate text-xs">
                    {customer.fullName.split(" ")[0]}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="text-xs">
                  <p className="font-semibold truncate">{customer.fullName}</p>
                  <p className="text-muted-foreground font-normal truncate">
                    {customer.email}
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => {
                    toast.info("Available in Profile");
                  }}
                >
                  Log out all devices
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-red-700"
                  onSelect={() => {
                    logout();
                    navigate("/my/login", { replace: true });
                  }}
                >
                  <LogOut className="h-3.5 w-3.5 mr-2" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6">
        <Outlet />
      </main>

      {/* Mobile Bottom Bar (< md) */}
      <nav
        aria-label="Mobile navigation"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border bg-card grid grid-cols-5"
      >
        {CUSTOMER_NAV.map(({ label, to, icon: Icon }) => {
          const active = location.pathname.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              className={cn(
                "flex flex-col items-center justify-center py-2 text-[10px] font-medium gap-0.5",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="truncate max-w-full px-1">{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

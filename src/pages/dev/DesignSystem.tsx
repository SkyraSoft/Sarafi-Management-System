import { useState } from "react";
import { Link } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import {
  ArrowLeft,
  History,
  KeyRound,
  Printer,
} from "lucide-react";
import { toast } from "sonner";
import { BRAND_CONFIG, BrandLogo } from "@/config/brand";
import {
  BRANCH_IDS,
  BRANCH_REGISTRY,
  type BranchId,
} from "@/config/branches";
import { CURRENCY_CODES, type CurrencyCode } from "@/config/currencies";
import { createMoney } from "@/lib/money";
import { formatBranchClock } from "@/lib/format";
import { useDevBranchStore } from "@/stores/devBranchStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ConfirmDialog,
  CurrencyChip,
  CurrencyTabs,
  DataTable,
  DocumentCapturePlaceholder,
  EmptyState,
  ErrorState,
  FormField,
  MoneyDisplay,
  NotificationBell,
  PageHeader,
  PinPrompt,
  PrintDialog,
  QuickActionMenu,
  SectionCard,
  StatCard,
  StatusPill,
  Stepper,
  TimeframeFilter,
  TimelineDrawer,
  STATUS_PRESETS,
  type MockNotificationItem,
  type StatusPreset,
  type TimeframeValue,
  type TimelineEvent,
} from "@/components/sarafi";

interface SampleRow {
  id: string;
  customer: string;
  type: string;
  currency: CurrencyCode;
  amount: string;
  status: StatusPreset;
}

const SAMPLE_ROWS: SampleRow[] = [
  {
    id: "TX-9001",
    customer: "Al-Mansoor Trading LLC",
    type: "Cash Deposit",
    currency: "AED",
    amount: "45000.00",
    status: "Completed",
  },
  {
    id: "TX-9002",
    customer: "Tariq Mahmood",
    type: "Hawala Transfer",
    currency: "PKR",
    amount: "1250000.00",
    status: "Ready Now",
  },
  {
    id: "TX-9003",
    customer: "Riyadh Horizon Est.",
    type: "Currency Swap",
    currency: "SAR",
    amount: "18500.50",
    status: "Pending",
  },
  {
    id: "TX-9004",
    customer: "Bilal Ahmed",
    type: "Loan Repayment",
    currency: "AED",
    amount: "3200.00",
    status: "Overdue",
  },
  {
    id: "TX-9005",
    customer: "Sanaullah Khan",
    type: "Cash Withdrawal",
    currency: "PKR",
    amount: "400000.00",
    status: "Cancelled",
  },
];

const SAMPLE_COLUMNS: ColumnDef<SampleRow>[] = [
  {
    accessorKey: "id",
    header: "Ref",
    cell: ({ row }) => (
      <span className="font-mono text-xs font-medium">{row.original.id}</span>
    ),
  },
  { accessorKey: "customer", header: "Customer" },
  { accessorKey: "type", header: "Type" },
  {
    accessorKey: "currency",
    header: "Currency",
    cell: ({ row }) => <CurrencyChip currency={row.original.currency} />,
  },
  {
    accessorKey: "amount",
    header: "Amount",
    cell: ({ row }) => (
      <MoneyDisplay
        value={createMoney(row.original.amount, row.original.currency)}
      />
    ),
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => <StatusPill preset={row.original.status} />,
  },
];

const SAMPLE_TIMELINE: TimelineEvent[] = [
  {
    id: "ev-1",
    timestamp: "2026-12-03 09:15",
    actor: "Teller (UAE)",
    title: "Transaction created",
    detail: "Customer presented Emirates ID and deposited 45,000.00 AED.",
    status: "Completed",
  },
  {
    id: "ev-2",
    timestamp: "2026-12-03 09:18",
    actor: "Branch Manager",
    title: "Manager PIN verified",
    detail: "Verified high-value cash intake threshold.",
    status: "Active",
  },
  {
    id: "ev-3",
    timestamp: "2026-12-03 09:20",
    actor: "System",
    title: "Receipt printed",
    detail: "Customer Copy & Office Copy generated.",
  },
];

const ALL_PRESETS = Object.keys(STATUS_PRESETS) as StatusPreset[];

const SAMPLE_NOTIFICATIONS: MockNotificationItem[] = [
  {
    id: "ds-1",
    title: "Sample Alert",
    detail: "Notification bell preview item.",
    timeLabel: "2m ago",
    status: "Due Today",
    unread: true,
  },
];

export function DesignSystemPage() {
  const activeBranchId = useDevBranchStore((s) => s.activeBranchId);
  const setActiveBranchId = useDevBranchStore((s) => s.setActiveBranchId);
  const branch = BRANCH_REGISTRY[activeBranchId];

  const [now] = useState(() => new Date());
  const [currencyTab, setCurrencyTab] = useState<CurrencyCode>("AED");
  const [timeframe, setTimeframe] = useState<TimeframeValue>({ preset: "Today" });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);

  const filteredRows = SAMPLE_ROWS.filter((r) => r.currency === currencyTab);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Prototype Banner */}
      <div className="no-print bg-amber-50 border-b border-amber-200 px-4 py-1 text-center text-xs font-medium text-amber-900">
        PROTOTYPE — mock data, not for operational use
      </div>

      {/* Dev Header */}
      <header className="no-print border-b border-border bg-card px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <BrandLogo className="h-8 w-8 text-primary" />
          <div>
            <p className="text-sm font-semibold">{BRAND_CONFIG.productName}</p>
            <p className="text-xs text-muted-foreground">
              Developer Design System & Component Showcase
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Dev-only Branch Switcher */}
          <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Dev Branch Preview:
            </span>
            <Select
              value={activeBranchId}
              onValueChange={(v) => setActiveBranchId(v as BranchId)}
            >
              <SelectTrigger className="h-7 w-40 text-xs bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BRANCH_IDS.map((id) => (
                  <SelectItem key={id} value={id} className="text-xs">
                    {BRANCH_REGISTRY[id].id} ({BRANCH_REGISTRY[id].primaryCurrency})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-xs font-mono text-muted-foreground hidden md:inline">
              {formatBranchClock(now, branch.ianaTimezone)}
            </span>
          </div>

          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link to="/branch/dashboard">
              <ArrowLeft className="h-4 w-4" />
              Back to Branch Portal
            </Link>
          </Button>
        </div>
      </header>

      <main className="no-print max-w-[1440px] mx-auto p-6 space-y-6">
        <PageHeader
          title="Design System & Shared Components"
          description="Live showcase of tokens, typography, currency displays, dialogs, tables, and print sheets."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <TimeframeFilter value={timeframe} onChange={setTimeframe} />
              <NotificationBell items={SAMPLE_NOTIFICATIONS} />
              <QuickActionMenu />
            </div>
          }
        />

        {/* Tokens & Typography */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SectionCard
            title="Brand & Semantic Palette"
            description="Light theme only, deep teal accent (#0f766e), neutral slate surfaces."
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-md border border-border p-2.5">
                <div className="h-8 rounded bg-primary mb-2" />
                <p className="font-medium">Primary</p>
                <p className="font-mono text-muted-foreground">#0f766e</p>
              </div>
              <div className="rounded-md border border-border p-2.5">
                <div className="h-8 rounded bg-emerald-600 mb-2" />
                <p className="font-medium">Success</p>
                <p className="font-mono text-muted-foreground">emerald-600</p>
              </div>
              <div className="rounded-md border border-border p-2.5">
                <div className="h-8 rounded bg-amber-500 mb-2" />
                <p className="font-medium">Warning</p>
                <p className="font-mono text-muted-foreground">amber-500</p>
              </div>
              <div className="rounded-md border border-border p-2.5">
                <div className="h-8 rounded bg-destructive mb-2" />
                <p className="font-medium">Destructive</p>
                <p className="font-mono text-muted-foreground">red-600</p>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="MoneyDisplay & Currencies"
            description="decimal.js precision, tabular-nums monospace alignment, and distinct currency chips."
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {CURRENCY_CODES.map((code) => (
                  <CurrencyChip key={code} currency={code} showName />
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div className="rounded-md border border-border p-3">
                  <p className="text-xs text-muted-foreground mb-1">Standard</p>
                  <MoneyDisplay value={createMoney("125430.50", "AED")} />
                </div>
                <div className="rounded-md border border-border p-3">
                  <p className="text-xs text-muted-foreground mb-1">Large</p>
                  <MoneyDisplay
                    value={createMoney("2450000.00", "PKR")}
                    className="text-lg font-semibold"
                  />
                </div>
                <div className="rounded-md border border-border p-3">
                  <p className="text-xs text-muted-foreground mb-1">Negative</p>
                  <MoneyDisplay
                    value={createMoney("-1250.75", "SAR")}
                    className="text-red-700"
                  />
                </div>
              </div>
            </div>
          </SectionCard>
        </div>

        {/* StatCards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Drawer Balance (AED)"
            value={createMoney("184250.00", "AED")}
            subLabel="Counter #1 physical cash"
          />
          <StatCard
            title="Vault Balance (PKR)"
            value={createMoney("8420000.00", "PKR")}
            subLabel="Verified at morning open"
          />
          <StatCard
            title="Pending Hawala Payouts"
            value={createMoney("92500.00", "SAR")}
            subLabel="Awaiting customer pickup"
          />
          <StatCard
            title="Overdue Commitments"
            value={createMoney("14800.00", "AED")}
            subLabel="Requires branch follow-up"
            onClick={() => toast.info("Clicked StatCard")}
          />
        </div>

        {/* StatusPills & Stepper */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SectionCard title="StatusPill Presets" description="All 12 operational status presets.">
            <div className="flex flex-wrap gap-2">
              {ALL_PRESETS.map((preset) => (
                <StatusPill key={preset} preset={preset} />
              ))}
            </div>
          </SectionCard>

          <SectionCard title="Stepper" description="Multi-step workflow indicator.">
            <Stepper
              currentStep={1}
              steps={[
                { id: "1", title: "Customer", description: "Select or verify" },
                { id: "2", title: "Amounts", description: "Currency & rate" },
                { id: "3", title: "Confirm", description: "PIN & receipt" },
              ]}
            />
          </SectionCard>
        </div>

        {/* DataTable with CurrencyTabs */}
        <SectionCard
          title="DataTable & CurrencyTabs"
          description="TanStack Table with search, column sorting, pagination, and currency filter tabs."
          actions={
            <CurrencyTabs value={currencyTab} onValueChange={setCurrencyTab} />
          }
        >
          <DataTable
            columns={SAMPLE_COLUMNS}
            data={filteredRows}
            searchPlaceholder="Search mock transactions..."
            pageSize={5}
          />
        </SectionCard>

        {/* FormField, DocumentCapturePlaceholder & Interactive Modals */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SectionCard
            title="FormField & DocumentCapturePlaceholder"
            description="Labeled form wrapper and mock ID capture actions."
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label="Customer Full Name"
                  htmlFor="ds-name"
                  required
                  hint="As shown on national ID or passport."
                >
                  <Input id="ds-name" placeholder="e.g. Tariq Mahmood" />
                </FormField>
                <FormField
                  label="Amount (AED)"
                  htmlFor="ds-amount"
                  required
                  error="Amount must be greater than 0.00"
                >
                  <Input
                    id="ds-amount"
                    defaultValue="0.00"
                    className="font-mono"
                    aria-invalid="true"
                  />
                </FormField>
              </div>
              <DocumentCapturePlaceholder />
            </div>
          </SectionCard>

          <SectionCard
            title="Interactive Overlays & Print Sheet"
            description="ConfirmDialog, PinPrompt (PIN: 1234), TimelineDrawer, and A4 PrintDialog."
          >
            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmOpen(true)}
              >
                Open ConfirmDialog
              </Button>
              <Button
                type="button"
                variant="outline"
                className="gap-1.5"
                onClick={() => setPinOpen(true)}
              >
                <KeyRound className="h-4 w-4" />
                Open PinPrompt
              </Button>
              <Button
                type="button"
                variant="outline"
                className="gap-1.5"
                onClick={() => setTimelineOpen(true)}
              >
                <History className="h-4 w-4" />
                Open TimelineDrawer
              </Button>
              <Button
                type="button"
                className="gap-1.5"
                onClick={() => setPrintOpen(true)}
              >
                <Printer className="h-4 w-4" />
                Open PrintDialog
              </Button>
            </div>
          </SectionCard>
        </div>

        {/* EmptyState & ErrorState */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <EmptyState
            title="No pending hawala payouts"
            description="Incoming branch transfers awaiting pickup will appear here."
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => toast.info("Mock queue refreshed")}
              >
                Refresh Queue
              </Button>
            }
          />
          <ErrorState
            title="Mock Connection Interrupted"
            description="Simulated error boundary or failed mock request state."
            onRetry={() => toast.success("Recovered mock state")}
          />
        </div>
      </main>

      {/* Modals / Drawers */}
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Cancel Hawala Transfer?"
        description="This action marks the mock transfer as Cancelled and logs an audit entry."
        confirmLabel="Cancel Transfer"
        destructive
        onConfirm={() => toast.success("Confirmed mock action")}
      />

      <PinPrompt
        open={pinOpen}
        onOpenChange={setPinOpen}
        variant="Manager PIN"
        reason="Authorize high-value cash payout above branch threshold."
        onVerified={() => toast.success("Manager PIN verified (mock)")}
      />

      <TimelineDrawer
        open={timelineOpen}
        onOpenChange={setTimelineOpen}
        title="Audit Timeline — TX-9001"
        subtitle="Al-Mansoor Trading LLC · 45,000.00 AED"
        events={SAMPLE_TIMELINE}
      />

      <PrintDialog
        open={printOpen}
        onOpenChange={setPrintOpen}
        title="Cash Deposit Receipt"
        referenceCode="TX-9001"
        branchLabel={branch.label}
        timestamp={formatBranchClock(now, branch.ianaTimezone)}
        watermark="ORIGINAL"
      >
        <div className="grid grid-cols-2 gap-y-1.5 gap-x-4">
          <span className="text-slate-500">Customer:</span>
          <span className="font-medium">Al-Mansoor Trading LLC</span>
          <span className="text-slate-500">Transaction Type:</span>
          <span className="font-medium">Cash Deposit</span>
          <span className="text-slate-500">Amount Received:</span>
          <span className="font-mono font-semibold">45,000.00 AED</span>
          <span className="text-slate-500">Handled By:</span>
          <span>Teller / Branch Manager</span>
        </div>
      </PrintDialog>
    </div>
  );
}

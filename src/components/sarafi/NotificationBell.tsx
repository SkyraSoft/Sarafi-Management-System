import { Bell } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { StatusPill, type StatusPreset } from "./StatusPill"

export interface MockNotificationItem {
  id: string
  title: string
  detail: string
  timeLabel: string
  status: StatusPreset
  unread?: boolean
}

const DEFAULT_NOTIFICATIONS: MockNotificationItem[] = [
  {
    id: "n-1",
    title: "Day-Start Opening Confirmed",
    detail: "Vault & drawer balances verified for today's business day.",
    timeLabel: "09:05",
    status: "Completed",
    unread: true,
  },
  {
    id: "n-2",
    title: "Scheduled Payout Due Today",
    detail: "HW-10045-L2 ready in Payout Queue for beneficiary verification.",
    timeLabel: "09:20",
    status: "Due Today",
    unread: true,
  },
  {
    id: "n-3",
    title: "Loan Receivable Reminder",
    detail: "LN-REC-4201 instalment scheduled (no late fees).",
    timeLabel: "Yesterday",
    status: "Upcoming",
    unread: false,
  },
]

export interface NotificationBellProps {
  items?: MockNotificationItem[]
}

export function NotificationBell({ items = DEFAULT_NOTIFICATIONS }: NotificationBellProps) {
  const unreadCount = items.filter((item) => item.unread).length

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="relative h-8 w-8 p-0"
          aria-label={`Notifications (${unreadCount} unread)`}
        >
          <Bell className="h-4 w-4 text-slate-700" aria-hidden="true" />
          {unreadCount > 0 ? (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-700 px-1 text-[10px] font-semibold text-white tabular-nums">
              {unreadCount}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between text-xs">
          <span>Branch Notification Center</span>
          <StatusPill preset="Mock" />
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.map((item) => (
          <DropdownMenuItem key={item.id} className="flex flex-col items-start gap-1 py-2.5">
            <div className="flex w-full items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900">{item.title}</span>
              <span className="text-[11px] text-slate-500 tabular-nums">{item.timeLabel}</span>
            </div>
            <p className="text-xs text-slate-600">{item.detail}</p>
            <StatusPill preset={item.status} />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

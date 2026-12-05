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

export interface NotificationBellProps {
  items?: MockNotificationItem[]
}

export function NotificationBell({ items = [] }: NotificationBellProps) {
  const unreadCount = items.filter((item) => item.unread).length

  return (
    <div className="relative inline-flex">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            aria-label={`Notifications (${unreadCount} unread)`}
          >
            <Bell className="h-4 w-4 text-slate-700" aria-hidden="true" />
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
      {unreadCount > 0 ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-700 px-1 text-[10px] font-semibold text-white tabular-nums"
        >
          {unreadCount}
        </span>
      ) : null}
    </div>
  )
}

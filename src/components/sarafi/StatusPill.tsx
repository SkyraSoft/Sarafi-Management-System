import {
  AlertCircle,
  AlertTriangle,
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  FlaskConical,
  Info,
  Lock,
  ShieldAlert,
  Sparkles,
  XCircle,
  type LucideIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"

export type StatusVariant = "neutral" | "success" | "warning" | "danger" | "info"

export type StatusPreset =
  | "Pending"
  | "Ready Now"
  | "Due Today"
  | "Upcoming"
  | "Overdue"
  | "Completed"
  | "Cancelled"
  | "Pending Activation"
  | "Active"
  | "Frozen"
  | "Defaulted"
  | "Overdue Alert"
  | "Extension Pending HQ"
  | "Repaid"
  | "Reversed"
  | "Pending HQ approval"
  | "Scheduled"
  | "Partially Paid"
  | "Hybrid in Progress"
  | "Paid"
  | "Promised"
  | "Mock"

interface PresetConfig {
  variant: StatusVariant
  icon: LucideIcon
}

export const STATUS_PRESETS: Record<StatusPreset, PresetConfig> = {
  Pending: { variant: "neutral", icon: Clock },
  "Ready Now": { variant: "info", icon: Sparkles },
  "Due Today": { variant: "warning", icon: AlertTriangle },
  Upcoming: { variant: "info", icon: CalendarClock },
  Overdue: { variant: "danger", icon: AlertCircle },
  Completed: { variant: "success", icon: CheckCircle2 },
  Cancelled: { variant: "neutral", icon: XCircle },
  "Pending Activation": { variant: "neutral", icon: Clock },
  Active: { variant: "success", icon: CheckCircle2 },
  Frozen: { variant: "info", icon: Lock },
  Defaulted: { variant: "danger", icon: ShieldAlert },
  "Overdue Alert": { variant: "danger", icon: AlertTriangle },
  "Extension Pending HQ": { variant: "warning", icon: Clock },
  Repaid: { variant: "success", icon: CheckCircle2 },
  Reversed: { variant: "neutral", icon: XCircle },
  "Pending HQ approval": { variant: "warning", icon: Clock },
  Scheduled: { variant: "info", icon: CalendarClock },
  "Partially Paid": { variant: "warning", icon: Clock },
  "Hybrid in Progress": { variant: "info", icon: Clock },
  Paid: { variant: "success", icon: CheckCircle2 },
  Promised: { variant: "info", icon: CalendarClock },
  Mock: { variant: "neutral", icon: FlaskConical },
}

const VARIANT_CLASSES: Record<StatusVariant, string> = {
  neutral: "bg-slate-100 text-slate-700 border-slate-300",
  success: "bg-emerald-50 text-emerald-800 border-emerald-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  danger: "bg-red-50 text-red-800 border-red-200",
  info: "bg-sky-50 text-sky-800 border-sky-200",
}

const VARIANT_ICONS: Record<StatusVariant, LucideIcon> = {
  neutral: Ban,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertCircle,
  info: Info,
}

export interface StatusPillProps {
  preset?: StatusPreset
  label?: string
  variant?: StatusVariant
  icon?: LucideIcon
  className?: string
}

export function StatusPill({
  preset,
  label,
  variant,
  icon,
  className,
}: StatusPillProps) {
  const presetCfg = preset ? STATUS_PRESETS[preset] : undefined
  const resolvedVariant = variant ?? presetCfg?.variant ?? "neutral"
  const ResolvedIcon = icon ?? presetCfg?.icon ?? VARIANT_ICONS[resolvedVariant]
  const resolvedLabel = label ?? preset ?? "Status"

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        VARIANT_CLASSES[resolvedVariant],
        className,
      )}
    >
      <ResolvedIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{resolvedLabel}</span>
    </span>
  )
}

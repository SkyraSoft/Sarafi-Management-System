import { ArrowUpRight } from "lucide-react"
import type { Money } from "@/lib/money"
import { cn } from "@/lib/utils"
import { CurrencyChip } from "./CurrencyChip"
import { MoneyDisplay } from "./MoneyDisplay"

export interface StatCardProps {
  title: string
  value: Money
  subLabel?: string
  onClick?: () => void
  className?: string
}

export function StatCard({ title, value, subLabel, onClick, className }: StatCardProps) {
  const interactive = typeof onClick === "function"
  const Comp = interactive ? "button" : "div"

  return (
    <Comp
      type={interactive ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "w-full rounded-lg border border-slate-200 bg-white p-4 text-left shadow-xs transition-colors",
        interactive &&
          "cursor-pointer hover:border-teal-600/50 hover:bg-teal-50/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-600">{title}</span>
        <div className="flex items-center gap-1.5">
          <CurrencyChip currency={value.currency} />
          {interactive ? (
            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          ) : null}
        </div>
      </div>
      <div className="mt-2">
        <MoneyDisplay value={value} className="text-xl font-semibold tracking-tight" />
      </div>
      {subLabel ? (
        <p className="mt-1 text-xs text-slate-500">{subLabel}</p>
      ) : null}
    </Comp>
  )
}

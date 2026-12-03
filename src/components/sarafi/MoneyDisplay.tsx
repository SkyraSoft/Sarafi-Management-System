import { formatMoney, type Money } from "@/lib/money"
import { cn } from "@/lib/utils"

export interface MoneyProps {
  value: Money
  alignRight?: boolean
  showCurrency?: boolean
  className?: string
}

export function MoneyDisplay({
  value,
  alignRight = false,
  showCurrency = true,
  className,
}: MoneyProps) {
  return (
    <span
      className={cn(
        "tabular-nums font-medium text-slate-900",
        alignRight && "block text-right",
        className,
      )}
    >
      {formatMoney(value, { showCurrency })}
    </span>
  )
}

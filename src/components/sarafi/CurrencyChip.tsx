import { CURRENCY_CODES, getCurrencyConfig, type CurrencyCode } from "@/config/currencies"
import { cn } from "@/lib/utils"

export interface CurrencyChipProps {
  currency: CurrencyCode
  showName?: boolean
  className?: string
}

export function CurrencyChip({ currency, showName = false, className }: CurrencyChipProps) {
  const config = getCurrencyConfig(currency)

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold tracking-wide",
        config.chipClassName,
        className,
      )}
    >
      <span>{config.code}</span>
      {showName ? <span className="font-normal opacity-80">· {config.name}</span> : null}
    </span>
  )
}

export interface CurrencyTabsProps {
  value: CurrencyCode
  onValueChange: (currency: CurrencyCode) => void
  className?: string
}

export function CurrencyTabs({ value, onValueChange, className }: CurrencyTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Currency"
      className={cn(
        "inline-flex h-9 items-center justify-center rounded-lg bg-muted p-1 text-muted-foreground",
        className,
      )}
    >
      {CURRENCY_CODES.map((code) => {
        const active = value === code
        return (
          <button
            key={code}
            type="button"
            role="tab"
            aria-selected={active}
            data-state={active ? "active" : "inactive"}
            onClick={() => onValueChange(code)}
            className={cn(
              "inline-flex items-center justify-center whitespace-nowrap rounded-md px-4 py-1 text-sm font-semibold ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              active
                ? "bg-background text-foreground shadow"
                : "hover:text-foreground",
            )}
          >
            {code}
          </button>
        )
      })}
    </div>
  )
}

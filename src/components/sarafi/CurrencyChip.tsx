import { CURRENCY_CODES, getCurrencyConfig, type CurrencyCode } from "@/config/currencies"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
    <Tabs
      value={value}
      onValueChange={(next) => onValueChange(next as CurrencyCode)}
      className={className}
    >
      <TabsList>
        {CURRENCY_CODES.map((code) => (
          <TabsTrigger key={code} value={code} className="px-4 font-semibold">
            {code}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}

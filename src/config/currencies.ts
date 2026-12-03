export type CurrencyCode = "AED" | "PKR" | "SAR"

export interface CurrencyConfig {
  code: CurrencyCode
  name: string
  symbolLabel: string
  decimals: number
  chipClassName: string
}

export const CURRENCY_CODES: readonly CurrencyCode[] = ["AED", "PKR", "SAR"] as const

export const CURRENCY_REGISTRY: Record<CurrencyCode, CurrencyConfig> = {
  AED: {
    code: "AED",
    name: "UAE Dirham",
    symbolLabel: "AED",
    decimals: 2,
    chipClassName: "bg-teal-50 text-teal-800 border-teal-200",
  },
  PKR: {
    code: "PKR",
    name: "Pakistani Rupee",
    symbolLabel: "PKR",
    decimals: 2,
    chipClassName: "bg-sky-50 text-sky-800 border-sky-200",
  },
  SAR: {
    code: "SAR",
    name: "Saudi Riyal",
    symbolLabel: "SAR",
    decimals: 2,
    chipClassName: "bg-amber-50 text-amber-800 border-amber-200",
  },
}

export function getCurrencyConfig(code: CurrencyCode): CurrencyConfig {
  return CURRENCY_REGISTRY[code]
}

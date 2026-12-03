import type { CurrencyCode } from "./currencies"

export type BranchId = "UAE" | "Pakistan" | "KSA"

export interface BranchConfig {
  id: BranchId
  label: string
  utcOffsetLabel: string
  ianaTimezone: string
  primaryCurrency: CurrencyCode
  secondaryCurrencies: readonly CurrencyCode[]
}

export const BRANCH_REGISTRY: Record<BranchId, BranchConfig> = {
  UAE: {
    id: "UAE",
    label: "Branch: UAE",
    utcOffsetLabel: "UTC+4",
    ianaTimezone: "Asia/Dubai",
    primaryCurrency: "AED",
    secondaryCurrencies: ["PKR", "SAR"],
  },
  Pakistan: {
    id: "Pakistan",
    label: "Branch: Pakistan",
    utcOffsetLabel: "UTC+5",
    ianaTimezone: "Asia/Karachi",
    primaryCurrency: "PKR",
    secondaryCurrencies: ["AED", "SAR"],
  },
  KSA: {
    id: "KSA",
    label: "Branch: KSA",
    utcOffsetLabel: "UTC+3",
    ianaTimezone: "Asia/Riyadh",
    primaryCurrency: "SAR",
    secondaryCurrencies: ["AED", "PKR"],
  },
}

export const DEFAULT_BRANCH_ID: BranchId = "UAE"

export const BRANCH_IDS: readonly BranchId[] = ["UAE", "Pakistan", "KSA"] as const

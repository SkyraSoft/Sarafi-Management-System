import Decimal from "decimal.js"
import { getCurrencyConfig, type CurrencyCode } from "@/config/currencies"

export interface Money {
  amount: string
  currency: CurrencyCode
}

function assertSameCurrency(a: Money, b: Money, operation: string): void {
  if (a.currency !== b.currency) {
    throw new Error(
      `Currency mismatch in ${operation}: cannot combine ${a.currency} and ${b.currency}. Currencies must never be combined or totalled.`,
    )
  }
}

export function createMoney(amount: string | number, currency: CurrencyCode): Money {
  const decimals = getCurrencyConfig(currency).decimals
  const parsed = new Decimal(amount)
  if (!parsed.isFinite()) {
    throw new Error(`Invalid money amount: ${String(amount)}`)
  }
  return {
    amount: parsed.toFixed(decimals),
    currency,
  }
}

export function addMoney(a: Money, b: Money): Money {
  assertSameCurrency(a, b, "addMoney")
  const decimals = getCurrencyConfig(a.currency).decimals
  return {
    amount: new Decimal(a.amount).plus(new Decimal(b.amount)).toFixed(decimals),
    currency: a.currency,
  }
}

export function subMoney(a: Money, b: Money): Money {
  assertSameCurrency(a, b, "subMoney")
  const decimals = getCurrencyConfig(a.currency).decimals
  return {
    amount: new Decimal(a.amount).minus(new Decimal(b.amount)).toFixed(decimals),
    currency: a.currency,
  }
}

export function compareMoney(a: Money, b: Money): -1 | 0 | 1 {
  assertSameCurrency(a, b, "compareMoney")
  const cmp = new Decimal(a.amount).comparedTo(new Decimal(b.amount))
  if (cmp < 0) return -1
  if (cmp > 0) return 1
  return 0
}

export function formatMoney(
  money: Money,
  options: { showCurrency?: boolean } = {},
): string {
  const { showCurrency = true } = options
  const config = getCurrencyConfig(money.currency)
  const d = new Decimal(money.amount)
  const isNegative = d.isNegative()
  const fixed = d.abs().toFixed(config.decimals)
  const [intPart, fracPart] = fixed.split(".")
  const withSeparators = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
  const formattedNumber = `${isNegative ? "-" : ""}${withSeparators}${fracPart ? `.${fracPart}` : ""}`
  return showCurrency ? `${config.symbolLabel} ${formattedNumber}` : formattedNumber
}

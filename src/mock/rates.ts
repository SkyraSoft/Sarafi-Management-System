import Decimal from "decimal.js";
import type { CurrencyCode } from "@/config/currencies";

export type DirectedCurrencyPair =
  | "AED->PKR"
  | "PKR->AED"
  | "AED->SAR"
  | "SAR->AED"
  | "SAR->PKR"
  | "PKR->SAR";

export const SPOT_GUARDRAIL_PCT = 1.5;

/**
 * Illustrative directed reference rates.
 * Each pair is quoted directly; reverse pairs are intentionally NOT exact reciprocals.
 */
export const REFERENCE_RATES: Record<DirectedCurrencyPair, string> = {
  "AED->PKR": "77.00",
  "PKR->AED": "0.0128",
  "AED->SAR": "1.0210",
  "SAR->AED": "0.9780",
  "SAR->PKR": "75.40",
  "PKR->SAR": "0.0131",
};

export function getDirectedPair(
  from: CurrencyCode,
  to: CurrencyCode,
): DirectedCurrencyPair | null {
  if (from === to) return null;
  return `${from}->${to}` as DirectedCurrencyPair;
}

export function getReferenceRate(pair: DirectedCurrencyPair): string {
  return REFERENCE_RATES[pair];
}

export function convertCurrencyAmount(amountStr: string, rateStr: string): string {
  const amt = new Decimal(amountStr || "0");
  const rate = new Decimal(rateStr || "0");
  if (!amt.isFinite() || !rate.isFinite() || amt.lte(0) || rate.lte(0)) {
    return "0.00";
  }
  return amt.mul(rate).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

export function isRateWithinGuardrail(
  pair: DirectedCurrencyPair,
  enteredRateStr: string,
): { valid: boolean; withinGuardrail: boolean; variancePct: number } {
  try {
    const ref = new Decimal(REFERENCE_RATES[pair]);
    const entered = new Decimal(enteredRateStr);
    if (!entered.isFinite() || entered.lte(0)) {
      return { valid: false, withinGuardrail: false, variancePct: 0 };
    }
    const variancePct = entered
      .sub(ref)
      .abs()
      .div(ref)
      .mul(100)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      .toNumber();
    return {
      valid: true,
      withinGuardrail: variancePct <= SPOT_GUARDRAIL_PCT,
      variancePct,
    };
  } catch {
    return { valid: false, withinGuardrail: false, variancePct: 0 };
  }
}

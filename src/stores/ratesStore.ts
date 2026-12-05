import Decimal from "decimal.js";
import { create } from "zustand";
import {
  REFERENCE_RATES,
  SPOT_GUARDRAIL_PCT,
  type DirectedCurrencyPair,
} from "@/mock/rates";

export const DIRECTED_PAIRS: DirectedCurrencyPair[] = [
  "AED->PKR",
  "PKR->AED",
  "AED->SAR",
  "SAR->AED",
  "SAR->PKR",
  "PKR->SAR",
];

export interface GuardrailBounds {
  min: string;
  max: string;
}

export function computeGuardrailBounds(
  refRateStr: string,
  guardrailPct = SPOT_GUARDRAIL_PCT,
): GuardrailBounds {
  const ref = new Decimal(refRateStr);
  const factor = new Decimal(guardrailPct).div(100);
  const min = ref.mul(new Decimal(1).sub(factor));
  const max = ref.mul(new Decimal(1).add(factor));
  return {
    min: min.toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toFixed(4),
    max: max.toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toFixed(4),
  };
}

export function checkRateAgainstRef(
  refRateStr: string,
  enteredRateStr: string,
  guardrailPct = SPOT_GUARDRAIL_PCT,
): { valid: boolean; withinGuardrail: boolean; variancePct: number } {
  try {
    const ref = new Decimal(refRateStr);
    const entered = new Decimal(enteredRateStr);
    if (!ref.isFinite() || ref.lte(0) || !entered.isFinite() || entered.lte(0)) {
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
      withinGuardrail: variancePct <= guardrailPct,
      variancePct,
    };
  } catch {
    return { valid: false, withinGuardrail: false, variancePct: 0 };
  }
}

interface RatesState {
  rates: Record<DirectedCurrencyPair, string>;
  lastUpdatedAt: Record<DirectedCurrencyPair, string>;
  guardrailPct: number;
  updateReferenceRate: (
    pair: DirectedCurrencyPair,
    newRateStr: string,
    updatedAtLabel: string,
  ) => void;
  setGuardrailPct: (pct: number) => void;
  resetRates: () => void;
}

const INITIAL_UPDATED_AT: Record<DirectedCurrencyPair, string> = {
  "AED->PKR": "2026-12-04 08:30",
  "PKR->AED": "2026-12-04 08:30",
  "AED->SAR": "2026-12-04 08:30",
  "SAR->AED": "2026-12-04 08:30",
  "SAR->PKR": "2026-12-04 08:30",
  "PKR->SAR": "2026-12-04 08:30",
};

export const useRatesStore = create<RatesState>((set) => ({
  rates: { ...REFERENCE_RATES },
  lastUpdatedAt: { ...INITIAL_UPDATED_AT },
  guardrailPct: SPOT_GUARDRAIL_PCT,

  updateReferenceRate: (pair, newRateStr, updatedAtLabel) =>
    set((state) => ({
      rates: { ...state.rates, [pair]: newRateStr },
      lastUpdatedAt: { ...state.lastUpdatedAt, [pair]: updatedAtLabel },
    })),

  setGuardrailPct: (guardrailPct) => set({ guardrailPct }),

  resetRates: () =>
    set({
      rates: { ...REFERENCE_RATES },
      lastUpdatedAt: { ...INITIAL_UPDATED_AT },
      guardrailPct: SPOT_GUARDRAIL_PCT,
    }),
}));

export function getLiveReferenceRate(pair: DirectedCurrencyPair): string {
  return useRatesStore.getState().rates[pair];
}

export function isLiveRateWithinGuardrail(
  pair: DirectedCurrencyPair,
  enteredRateStr: string,
): { valid: boolean; withinGuardrail: boolean; variancePct: number } {
  const { rates, guardrailPct } = useRatesStore.getState();
  return checkRateAgainstRef(rates[pair], enteredRateStr, guardrailPct);
}

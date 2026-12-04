import type { CurrencyCode } from "./currencies";

/**
 * Configurable bank-note denominations per currency (notes only; no coins).
 */
export const NOTE_DENOMINATIONS: Record<CurrencyCode, readonly number[]> = {
  AED: [1000, 500, 200, 100, 50, 20, 10, 5],
  PKR: [5000, 1000, 500, 100, 50, 20, 10],
  SAR: [500, 200, 100, 50, 10, 5],
};

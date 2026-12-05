import Decimal from "decimal.js";
import type { CurrencyCode } from "@/config/currencies";
import { createMoney, type Money } from "@/lib/money";

export type CurrencyPairKey = "AED/PKR" | "AED/SAR" | "SAR/PKR";

export interface PairDirectionLine {
  direction: string;
  realized: Money;
  provisional: Money;
  committed: Money;
  estimated: Money;
}

export interface PairPnlCardData {
  pair: CurrencyPairKey;
  marginCurrency: CurrencyCode;
  netRealized: Money;
  provisional: Money;
  committed: Money;
  estimated: Money;
  expensesAndFees: Money;
  unrealizedValuation: Money;
  directions: PairDirectionLine[];
}

/**
 * Seeded HQ-only per-currency-pair business P&L (illustrative mock data).
 * Never added across pairs in the primary view.
 * Labelled "Proposed default, OD-11 open".
 */
export const SEEDED_PAIR_PNL: PairPnlCardData[] = [
  {
    pair: "AED/PKR",
    marginCurrency: "PKR",
    netRealized: createMoney("1425000.00", "PKR"),
    provisional: createMoney("185000.00", "PKR"),
    committed: createMoney("310000.00", "PKR"),
    estimated: createMoney("95000.00", "PKR"),
    expensesAndFees: createMoney("64200.00", "PKR"),
    unrealizedValuation: createMoney("48000.00", "PKR"),
    directions: [
      {
        direction: "AED -> PKR",
        realized: createMoney("980000.00", "PKR"),
        provisional: createMoney("120000.00", "PKR"),
        committed: createMoney("215000.00", "PKR"),
        estimated: createMoney("60000.00", "PKR"),
      },
      {
        direction: "PKR -> AED",
        realized: createMoney("445000.00", "PKR"),
        provisional: createMoney("65000.00", "PKR"),
        committed: createMoney("95000.00", "PKR"),
        estimated: createMoney("35000.00", "PKR"),
      },
    ],
  },
  {
    pair: "AED/SAR",
    marginCurrency: "SAR",
    netRealized: createMoney("42800.00", "SAR"),
    provisional: createMoney("6400.00", "SAR"),
    committed: createMoney("11200.00", "SAR"),
    estimated: createMoney("3900.00", "SAR"),
    expensesAndFees: createMoney("2150.00", "SAR"),
    unrealizedValuation: createMoney("1850.00", "SAR"),
    directions: [
      {
        direction: "AED -> SAR",
        realized: createMoney("26500.00", "SAR"),
        provisional: createMoney("4100.00", "SAR"),
        committed: createMoney("7200.00", "SAR"),
        estimated: createMoney("2400.00", "SAR"),
      },
      {
        direction: "SAR -> AED",
        realized: createMoney("16300.00", "SAR"),
        provisional: createMoney("2300.00", "SAR"),
        committed: createMoney("4000.00", "SAR"),
        estimated: createMoney("1500.00", "SAR"),
      },
    ],
  },
  {
    pair: "SAR/PKR",
    marginCurrency: "PKR",
    netRealized: createMoney("890000.00", "PKR"),
    provisional: createMoney("112000.00", "PKR"),
    committed: createMoney("168000.00", "PKR"),
    estimated: createMoney("54000.00", "PKR"),
    expensesAndFees: createMoney("38500.00", "PKR"),
    unrealizedValuation: createMoney("29500.00", "PKR"),
    directions: [
      {
        direction: "SAR -> PKR",
        realized: createMoney("610000.00", "PKR"),
        provisional: createMoney("78000.00", "PKR"),
        committed: createMoney("118000.00", "PKR"),
        estimated: createMoney("36000.00", "PKR"),
      },
      {
        direction: "PKR -> SAR",
        realized: createMoney("280000.00", "PKR"),
        provisional: createMoney("34000.00", "PKR"),
        committed: createMoney("50000.00", "PKR"),
        estimated: createMoney("18000.00", "PKR"),
      },
    ],
  },
];

export function convertPairNetToPkr(
  card: PairPnlCardData,
  sarToPkrRateStr: string,
): Money {
  const amt = new Decimal(card.netRealized.amount);
  if (card.marginCurrency === "PKR") {
    return createMoney(amt.toFixed(2), "PKR");
  }
  const converted = amt
    .mul(new Decimal(sarToPkrRateStr))
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  return createMoney(converted.toFixed(2), "PKR");
}

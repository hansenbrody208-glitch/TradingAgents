import { type CurrencyCode, type Decimal, dec } from "@invest/core";

/** What you own, as you entered it. */
export interface Holding {
  readonly symbol: string;
  readonly quantity: Decimal;
  /** Per share, in `currency`. */
  readonly averageCost: Decimal;
  readonly currency: CurrencyCode;
}

export function costOf({ quantity, averageCost }: Holding): Decimal {
  return quantity.times(averageCost);
}

/** Adds up the same stock held in several accounts. The average cost is weighted by shares. */
export function mergeHoldings(holdings: Iterable<Holding>): Holding[] {
  const merged = new Map<string, Holding>();
  for (const holding of holdings) {
    const existing = merged.get(holding.symbol);
    if (!existing) {
      merged.set(holding.symbol, holding);
      continue;
    }
    if (existing.currency !== holding.currency) {
      throw new RangeError(
        `${holding.symbol} has costs in both ${existing.currency} and ${holding.currency}`,
      );
    }
    const quantity = existing.quantity.plus(holding.quantity);
    const cost = costOf(existing).plus(costOf(holding));
    merged.set(holding.symbol, {
      symbol: holding.symbol,
      quantity,
      averageCost: quantity.isZero() ? dec("0") : cost.div(quantity),
      currency: holding.currency,
    });
  }
  return [...merged.values()];
}

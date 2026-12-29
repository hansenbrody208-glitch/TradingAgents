import { type CurrencyCode, type Decimal, isAvailable, notAvailable, toInstant } from "@invest/core";
import type { QuoteReading } from "./resolve";

/** A price someone typed in because no provider covers the stock. */
export interface ManualPrice {
  readonly symbol: string;
  readonly price: Decimal;
  readonly currency: CurrencyCode;
  readonly asOf: Date;
  readonly enteredAt: Date;
}

/**
 * Adds typed-in prices. A provider's price wins, unless there is none or it is stale and older than what was
 * typed in.
 */
export function withManualPrices(
  quotes: ReadonlyMap<string, QuoteReading>,
  manualPrices: readonly ManualPrice[],
): Map<string, QuoteReading> {
  const result = new Map(quotes);
  for (const { symbol, price, currency, asOf, enteredAt } of manualPrices) {
    const quote = result.get(symbol);
    if (!quote) continue;
    const label = isAvailable(quote.price) ? quote.price.label : null;
    const provided = label !== null && (label.status !== "STALE" || Date.parse(label.asOf) >= asOf.getTime());
    if (provided) continue;
    result.set(symbol, {
      price: {
        value: price,
        label: {
          status: "MANUAL",
          currency,
          source: "manual",
          asOf: toInstant(asOf.getTime()),
          fetchedAt: toInstant(enteredAt.getTime()),
          freshUntil: null,
        },
      },
      previousClose: notAvailable("A price you typed in has no previous close"),
    });
  }
  return result;
}

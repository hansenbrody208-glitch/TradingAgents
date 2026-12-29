import {
  type DataStatus,
  type Decimal,
  isAvailable,
  type Labeled,
  notAvailable,
  type Reading,
  type RealStatus,
} from "@invest/core";
import { ProviderError, type ProviderFailure, type Quote, type QuoteProvider } from "./quotes";

/** What the rest of the app sees: a price with its label, or the reason there is none. */
export interface QuoteReading<S extends DataStatus = DataStatus> {
  readonly price: Reading<Decimal, S>;
  readonly previousClose: Reading<Decimal, S>;
}

/** Remembers the last good quote for each symbol. */
export interface QuoteStore<S extends DataStatus = RealStatus> {
  load(symbols: readonly string[]): Promise<ReadonlyMap<string, Quote<S>>>;
  save(quotes: ReadonlyMap<string, Quote<S>>): Promise<void>;
}

const FAILED: Record<ProviderFailure, (name: string) => string> = {
  rate_limited: (name) => `${name} is over its request limit`,
  timeout: (name) => `${name} did not answer in time`,
  unauthorized: (name) => `${name} refused the API key`,
  bad_response: (name) => `${name} sent data that could not be read`,
  unreachable: (name) => `${name} could not be reached`,
};

function asStale<S extends DataStatus>(
  { value, label }: Labeled<Decimal, S>,
  staleReason: string,
): Labeled<Decimal, "STALE"> {
  const { currency, source, asOf, fetchedAt, freshUntil } = label;
  return { value, label: { currency, source, asOf, fetchedAt, freshUntil, status: "STALE", staleReason } };
}

/**
 * Asks the provider for prices. When it fails, each symbol falls back to its last good price, marked STALE with
 * the reason, or to "not available" when there has never been one. There is no other fallback.
 */
export async function resolveQuotes<S extends DataStatus>(
  provider: QuoteProvider<S> | null,
  store: QuoteStore<S>,
  symbols: readonly string[],
): Promise<Map<string, QuoteReading<S | "STALE">>> {
  if (provider === null) {
    const missing = notAvailable("No price provider is connected");
    return new Map(symbols.map((symbol) => [symbol, { price: missing, previousClose: missing }]));
  }

  let fresh: ReadonlyMap<string, Quote<S>> = new Map();
  let reasonFor = (symbol: string) => `${provider.name} has no price for ${symbol}`;
  try {
    fresh = await provider.getQuotes(symbols);
    await store.save(fresh);
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    const reason = FAILED[error.failure](provider.name);
    reasonFor = () => reason;
  }

  const missing = symbols.filter((symbol) => !fresh.has(symbol));
  const lastGood = missing.length > 0 ? await store.load(missing) : new Map<string, Quote<S>>();

  return new Map(
    symbols.map((symbol): [string, QuoteReading<S | "STALE">] => {
      const quote = fresh.get(symbol);
      if (quote) return [symbol, quote];
      const reason = reasonFor(symbol);
      const last = lastGood.get(symbol);
      if (!last) return [symbol, { price: notAvailable(reason), previousClose: notAvailable(reason) }];
      const { price, previousClose } = last;
      return [
        symbol,
        {
          price: asStale(price, reason),
          previousClose: isAvailable(previousClose) ? asStale(previousClose, reason) : previousClose,
        },
      ];
    }),
  );
}

export function createMemoryStore<S extends DataStatus>(): QuoteStore<S> {
  const quotes = new Map<string, Quote<S>>();
  return {
    async load(symbols) {
      return new Map(
        symbols.flatMap((symbol) => {
          const quote = quotes.get(symbol);
          return quote ? [[symbol, quote] as const] : [];
        }),
      );
    },
    async save(fresh) {
      for (const [symbol, quote] of fresh) quotes.set(symbol, quote);
    },
  };
}

import type { DataStatus, Decimal, Labeled, Reading, RealStatus, SourceId } from "@invest/core";

export interface Quote<S extends DataStatus = RealStatus> {
  readonly price: Labeled<Decimal, S>;
  /** The official close of the session before the one `price` belongs to. */
  readonly previousClose: Reading<Decimal, S>;
}

/**
 * Every price source implements this. `S` lists the statuses it can produce. For a real provider that is
 * `RealStatus`, which leaves SIMULATED out, so live code that returns simulated data does not compile.
 */
export interface QuoteProvider<S extends DataStatus = RealStatus> {
  readonly source: SourceId;
  readonly name: string;
  /**
   * Leaves out symbols it does not cover. Throws a ProviderError when the request as a whole fails, and never
   * makes up a price.
   */
  getQuotes(symbols: readonly string[]): Promise<ReadonlyMap<string, Quote<S>>>;
}

export type ProviderFailure = "rate_limited" | "timeout" | "unauthorized" | "bad_response" | "unreachable";

export class ProviderError extends Error {
  override readonly name = "ProviderError";
  constructor(readonly failure: ProviderFailure) {
    super(`Provider failed: ${failure}`);
  }
}

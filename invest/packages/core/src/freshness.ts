import { lastRegularSession, nextRegularSession, sessionAt } from "./calendar";
import type { CurrencyCode, LabelOf, SourceId } from "./labels";
import { minutes, toInstant } from "./time";

/** How a provider delivers prices. */
export type Feed =
  | { readonly kind: "realtime" }
  | { readonly kind: "delayed"; readonly minutes: number }
  | { readonly kind: "eod" };

export interface QuoteTiming {
  readonly feed: Feed;
  readonly source: SourceId;
  readonly currency: CurrencyCode;
  /** When the price was set: the last trade, or the close for an end-of-day feed. */
  readonly asOf: number;
  readonly fetchedAt: number;
}

export interface FreshnessPolicy {
  /** How long a price from a real-time or delayed feed stays good once fetched. */
  readonly maxAgeMs: number;
  /** How long after the close an end-of-day provider may take to publish. */
  readonly eodLagMs: number;
}

export const DEFAULT_POLICY: FreshnessPolicy = { maxAgeMs: minutes(2), eodLagMs: minutes(180) };

/** A closing auction can print a few minutes late and is still the official close. */
const CLOSING_PRINT_MS = minutes(5);

type QuoteStatus = "LIVE" | "DELAYED" | "EOD" | "STALE";

/**
 * The label a price deserves at the moment it was fetched, with the deadline after which it is stale.
 * Use `labelAt` to read it later.
 */
export function labelQuote(
  { feed, source, currency, asOf, fetchedAt }: QuoteTiming,
  policy: FreshnessPolicy = DEFAULT_POLICY,
): LabelOf<QuoteStatus> {
  const base = { currency, source, asOf: toInstant(asOf), fetchedAt: toInstant(fetchedAt) };

  if (feed.kind === "eod") {
    const replacedAt = nextRegularSession(asOf).closesAt + policy.eodLagMs;
    if (fetchedAt > replacedAt) {
      return {
        ...base,
        status: "STALE",
        freshUntil: null,
        staleReason: "A newer close should be out by now",
      };
    }
    return { ...base, status: "EOD", freshUntil: toInstant(replacedAt) };
  }

  // A delayed feed shows the market as it was `delay` ago, so judge it by that clock.
  const delay = feed.kind === "delayed" ? minutes(feed.minutes) : 0;
  const feedClock = fetchedAt - delay;
  const session = sessionAt(feedClock);
  const nextRefresh = toInstant(fetchedAt + policy.maxAgeMs);

  if (session.kind !== "closed" && asOf >= session.startsAt) {
    return feed.kind === "delayed"
      ? { ...base, status: "DELAYED", delayMinutes: feed.minutes, freshUntil: nextRefresh }
      : { ...base, status: "LIVE", freshUntil: nextRefresh };
  }

  const last = lastRegularSession(feedClock);
  if (asOf >= last.opensAt && asOf <= last.closesAt + CLOSING_PRINT_MS) {
    // Yesterday's close stays right until the next open. During the session it means "has not traded yet".
    const freshUntil =
      session.kind === "regular"
        ? nextRefresh
        : toInstant(nextRegularSession(feedClock).opensAt + delay + policy.maxAgeMs);
    return { ...base, status: "EOD", freshUntil };
  }

  const reason =
    asOf > last.closesAt ? "Extended-hours price from an earlier session" : "No trade in the last session";
  return { ...base, status: "STALE", freshUntil: null, staleReason: reason };
}

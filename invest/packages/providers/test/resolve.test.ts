import { dec, isAvailable, type LabelOf, notAvailable, type RealStatus, toText } from "@invest/core";
import { describe, expect, it } from "vitest";
import {
  createMemoryStore,
  type ManualPrice,
  ProviderError,
  type ProviderFailure,
  type Quote,
  type QuoteProvider,
  type QuoteReading,
  resolveQuotes,
  withManualPrices,
} from "../src/index";

const label: LabelOf<"LIVE"> = {
  status: "LIVE",
  currency: "USD",
  source: "finnhub",
  asOf: "2026-12-28T17:00:00.000Z",
  fetchedAt: "2026-12-28T17:00:01.000Z",
  freshUntil: "2026-12-28T17:02:01.000Z",
};
const quote = (price: string): Quote => ({
  price: { value: dec(price), label },
  previousClose: { value: dec("10"), label: { ...label, status: "EOD" } },
});

/** A provider that answers each request with the next item in the list. */
function scripted(...answers: (Record<string, Quote> | Error)[]): QuoteProvider {
  return {
    source: "finnhub",
    name: "Finnhub",
    async getQuotes() {
      const answer = answers.shift();
      if (answer === undefined) throw new Error("No answer left");
      if (answer instanceof Error) throw answer;
      return new Map(Object.entries(answer));
    },
  };
}

const FAILURES: [ProviderFailure, string][] = [
  ["rate_limited", "Finnhub is over its request limit"],
  ["timeout", "Finnhub did not answer in time"],
  ["unauthorized", "Finnhub refused the API key"],
  ["bad_response", "Finnhub sent data that could not be read"],
  ["unreachable", "Finnhub could not be reached"],
];

describe("when a provider fails", () => {
  it.each(FAILURES)("%s: shows the last good price as STALE and says why", async (failure, reason) => {
    const provider = scripted({ AAA: quote("12") }, new ProviderError(failure));
    const store = createMemoryStore<RealStatus>();
    await resolveQuotes(provider, store, ["AAA"]);
    const later = (await resolveQuotes(provider, store, ["AAA"])).get("AAA");

    expect(later?.price).toMatchObject({
      label: { status: "STALE", staleReason: reason, source: "finnhub", asOf: label.asOf },
    });
    expect(later && isAvailable(later.price) && toText(later.price.value)).toBe("12");
    expect(later?.previousClose).toMatchObject({ label: { status: "STALE" } });
  });

  it.each(FAILURES)("%s: shows no price when there has never been one", async (failure, reason) => {
    const quotes = await resolveQuotes(scripted(new ProviderError(failure)), createMemoryStore(), ["AAA"]);
    expect(quotes.get("AAA")).toEqual({ price: notAvailable(reason), previousClose: notAvailable(reason) });
  });

  it("never remembers the failure as a good price", async () => {
    const provider = scripted({ AAA: quote("12") }, new ProviderError("timeout"), { AAA: quote("13") });
    const store = createMemoryStore<RealStatus>();
    const statuses: unknown[] = [];
    for (let i = 0; i < 3; i += 1) {
      const price = (await resolveQuotes(provider, store, ["AAA"])).get("AAA")?.price;
      statuses.push(price && isAvailable(price) ? [price.label.status, toText(price.value)] : null);
    }
    expect(statuses).toEqual([
      ["LIVE", "12"],
      ["STALE", "12"],
      ["LIVE", "13"],
    ]);
  });

  it("does not hide a bug in our own code behind a stale price", async () => {
    await expect(
      resolveQuotes(scripted(new TypeError("oops")), createMemoryStore(), ["AAA"]),
    ).rejects.toThrow("oops");
  });
});

describe("when a provider answers", () => {
  it("reports the one symbol it does not cover", async () => {
    const quotes = await resolveQuotes(scripted({ AAA: quote("12") }), createMemoryStore(), ["AAA", "GONE"]);
    expect(quotes.get("AAA")?.price).toMatchObject({ label: { status: "LIVE" } });
    expect(quotes.get("GONE")?.price).toEqual(notAvailable("Finnhub has no price for GONE"));
  });

  it("says so when no provider is connected", async () => {
    const quotes = await resolveQuotes(null, createMemoryStore<RealStatus>(), ["AAA"]);
    expect(quotes.get("AAA")?.price).toEqual(notAvailable("No price provider is connected"));
  });
});

describe("a price you typed in", () => {
  const manual = (asOf: string): ManualPrice => ({
    symbol: "AAA",
    price: dec("0.2"),
    currency: "USD",
    asOf: new Date(asOf),
    enteredAt: new Date("2026-12-28T20:00:00Z"),
  });
  const status = (reading: QuoteReading, asOf: string) => {
    const price = withManualPrices(new Map([["AAA", reading]]), [manual(asOf)]).get("AAA")?.price;
    return price && isAvailable(price) ? price.label.status : "NOT_AVAILABLE";
  };
  const missing: QuoteReading = { price: notAvailable("None"), previousClose: notAvailable("None") };
  const stale: QuoteReading = {
    price: { value: dec("12"), label: { ...label, status: "STALE", staleReason: "Late" } },
    previousClose: notAvailable("None"),
  };

  it("fills in for a missing one, marked MANUAL", () => {
    expect(status(missing, "2026-12-28T18:00:00Z")).toBe("MANUAL");
  });

  it("does not replace a good one from a provider", () => {
    expect(status(quote("12"), "2026-12-28T18:00:00Z")).toBe("LIVE");
  });

  it("replaces a stale one only when it is newer", () => {
    expect(status(stale, "2026-12-28T18:00:00Z")).toBe("MANUAL");
    expect(status(stale, "2026-12-20T18:00:00Z")).toBe("STALE");
  });

  it("is ignored for a stock nobody asked about", () => {
    expect(withManualPrices(new Map(), [manual("2026-12-28T18:00:00Z")]).size).toBe(0);
  });
});

import {
  type DataStatus,
  dec,
  isAvailable,
  type Label,
  notAvailable,
  type Reading,
  sum,
  toText,
} from "@invest/core";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { type Holding, type MarketPrice, mergeHoldings, topMovers, valuePortfolio } from "../src/index";

const label = (status: Exclude<DataStatus, "DELAYED" | "STALE">, currency = "USD"): Label => ({
  status,
  currency,
  source: "tiingo",
  asOf: "2026-12-28T21:00:00.000Z",
  fetchedAt: "2026-12-28T22:00:00.000Z",
  freshUntil: null,
});
const stale: Label = { ...label("EOD"), status: "STALE", staleReason: "Provider failed" };

const holding = (symbol: string, quantity: string, averageCost: string): Holding => ({
  symbol,
  quantity: dec(quantity),
  averageCost: dec(averageCost),
  currency: "USD",
});

const market = (price: string, previousClose: string | null, priceLabel = label("LIVE")): MarketPrice => ({
  price: { value: dec(price), label: priceLabel },
  previousClose:
    previousClose === null ? notAvailable("No history") : { value: dec(previousClose), label: label("EOD") },
});

const text = (reading: Reading<ReturnType<typeof dec>>, places?: number) => {
  if (!isAvailable(reading)) return reading.reason;
  return places === undefined ? toText(reading.value) : reading.value.toFixed(places);
};

/**
 * Worked by hand:
 *   AAA  10 shares at $8, now $12, was $11.50   value 120.00  cost  80.00  gain +40.00  day +5.00
 *   BBB  4.5 shares at $20, now $16, was $16.40 value  72.00  cost  90.00  gain -18.00  day -1.80
 *   total                                       value 192.00  cost 170.00  gain +22.00  day +3.20
 *   gain 22 / 170 = 12.9412%, day 3.20 / (192.00 - 3.20 = 188.80) = 1.6949%
 *   weights 120 / 192 = 62.5% and 72 / 192 = 37.5%
 */
describe("a portfolio worked by hand", () => {
  const prices: Record<string, MarketPrice> = { AAA: market("12", "11.50"), BBB: market("16", "16.40") };
  const portfolio = valuePortfolio(
    [holding("AAA", "10", "8"), holding("BBB", "4.5", "20")],
    (symbol) => prices[symbol] as MarketPrice,
    "USD",
  );
  const [aaa, bbb] = portfolio.holdings;

  it("values each holding", () => {
    expect(aaa && [text(aaa.value), text(aaa.gain.amount), text(aaa.gain.ratio)]).toEqual([
      "120",
      "40",
      "0.5",
    ]);
    expect(bbb && [text(bbb.value), text(bbb.gain.amount), text(bbb.gain.ratio)]).toEqual([
      "72",
      "-18",
      "-0.2",
    ]);
    expect(aaa && [text(aaa.dayChange.amount), text(aaa.dayChange.ratio, 6)]).toEqual(["5", "0.043478"]);
    expect(bbb && [text(bbb.dayChange.amount), text(bbb.dayChange.ratio, 6)]).toEqual(["-1.8", "-0.024390"]);
    expect([aaa, bbb].map((item) => item && text(item.weight))).toEqual(["0.625", "0.375"]);
  });

  it("adds them up", () => {
    expect(text(portfolio.value)).toBe("192");
    expect(toText(portfolio.cost)).toBe("170");
    expect([text(portfolio.gain.amount), text(portfolio.gain.ratio, 6)]).toEqual(["22", "0.129412"]);
    expect([text(portfolio.dayChange.amount), text(portfolio.dayChange.ratio, 6)]).toEqual([
      "3.2",
      "0.016949",
    ]);
  });

  it("marks percentages as having no currency", () => {
    expect(isAvailable(portfolio.gain.ratio) && portfolio.gain.ratio.label.currency).toBeNull();
    expect(isAvailable(portfolio.gain.amount) && portfolio.gain.amount.label.currency).toBe("USD");
  });
});

describe("status", () => {
  const value = (prices: Record<string, MarketPrice>) =>
    valuePortfolio(
      Object.keys(prices).map((symbol) => holding(symbol, "1", "1")),
      (symbol) => prices[symbol] as MarketPrice,
      "USD",
    );

  it("of the total is the weakest, and the total names it", () => {
    const { value: total, holdings } = value({ AAA: market("2", "1"), LATE: market("2", "1", stale) });
    expect(total).toMatchObject({ label: { status: "STALE", staleReason: "Out of date: LATE" } });
    // AAA itself is live, but its share of a stale total is stale.
    expect(holdings[0]).toMatchObject({
      value: { label: { status: "LIVE" } },
      weight: { label: { status: "STALE" } },
    });
  });

  it("of a day change follows the current price, because an official close is settled", () => {
    expect(value({ AAA: market("2", "1") }).dayChange.amount).toMatchObject({ label: { status: "LIVE" } });
  });

  it("of a day change is weaker when the previous close is", () => {
    const guessed = { ...market("2", "1"), previousClose: { value: dec("1"), label: label("ESTIMATED") } };
    expect(value({ AAA: guessed }).dayChange.amount).toMatchObject({ label: { status: "ESTIMATED" } });
  });

  it("of a day change is dated by the current price, whatever the previous close is", () => {
    const [before, now] = ["2026-12-24T18:00:00.000Z", "2026-12-28T21:00:00.000Z"];
    for (const [current, previous] of [
      ["SIMULATED", "SIMULATED"],
      ["EOD", "ESTIMATED"],
    ] as const) {
      const quote: MarketPrice = {
        price: { value: dec("2"), label: { ...label(current), asOf: now } },
        previousClose: { value: dec("1"), label: { ...label(previous), asOf: before } },
      };
      expect(value({ AAA: quote }).dayChange.amount).toMatchObject({
        label: { asOf: now, status: previous },
      });
    }
  });
});

describe("missing data", () => {
  const priceOf = (symbol: string): MarketPrice => {
    if (symbol === "NOPRICE")
      return { price: notAvailable("Not covered"), previousClose: notAvailable("Not covered") };
    if (symbol === "MANUAL") return market("0.20", null, label("MANUAL"));
    return market("12", "10");
  };

  it("leaves an unpriced holding out of both value and cost, and says so", () => {
    const portfolio = valuePortfolio(
      [holding("AAA", "1", "8"), holding("NOPRICE", "5", "100")],
      priceOf,
      "USD",
    );
    expect(portfolio.unpriced).toEqual(["NOPRICE"]);
    expect(text(portfolio.value)).toBe("12");
    // Measured against AAA's cost of 8. Counting NOPRICE's 500 would show a loss nobody can confirm.
    expect(text(portfolio.gain.amount)).toBe("4");
    expect(toText(portfolio.cost)).toBe("508");
    expect(portfolio.holdings[1]).toMatchObject({
      value: { status: "NOT_AVAILABLE", reason: "Not covered" },
      weight: { status: "NOT_AVAILABLE" },
    });
  });

  it("values a manual price but leaves it out of the day change", () => {
    const portfolio = valuePortfolio(
      [holding("AAA", "1", "8"), holding("MANUAL", "10", "0.10")],
      priceOf,
      "USD",
    );
    expect(portfolio.unpriced).toEqual([]);
    expect(portfolio.withoutDayChange).toEqual(["MANUAL"]);
    expect(text(portfolio.value)).toBe("14");
    expect([text(portfolio.dayChange.amount), text(portfolio.dayChange.ratio)]).toEqual(["2", "0.2"]);
    expect(portfolio.value).toMatchObject({ label: { status: "MANUAL" } });
    expect(portfolio.dayChange.amount).toMatchObject({ label: { status: "LIVE" } });
  });

  it("has no total when nothing has a price", () => {
    const portfolio = valuePortfolio([holding("NOPRICE", "5", "100")], priceOf, "USD");
    expect([portfolio.value, portfolio.gain.amount, portfolio.dayChange.amount].map((r) => text(r))).toEqual([
      "No price",
      "No price",
      "No price",
    ]);
  });

  it("has no percentage gain on shares that cost nothing", () => {
    const portfolio = valuePortfolio([holding("AAA", "1", "0")], priceOf, "USD");
    expect(text(portfolio.gain.amount)).toBe("12");
    expect(text(portfolio.gain.ratio)).toBe("The cost is zero");
  });

  it("refuses to add two currencies", () => {
    const foreign = (): MarketPrice => ({
      ...market("12", null),
      price: { value: dec("1"), label: label("EOD", "TWD") },
    });
    expect(() => valuePortfolio([holding("AAA", "1", "8")], foreign, "USD")).toThrow("Convert it first");
    expect(() => valuePortfolio([{ ...holding("AAA", "1", "8"), currency: "CAD" }], priceOf, "USD")).toThrow(
      "CAD",
    );
  });
});

describe("the same stock in two accounts", () => {
  it("has a cost weighted by shares", () => {
    // 10 at $8 plus 30 at $12 is 40 shares for $440, or $11 each.
    const [merged, other] = mergeHoldings([
      holding("AAA", "10", "8"),
      holding("BBB", "1", "1"),
      holding("AAA", "30", "12"),
    ]);
    expect(merged && [toText(merged.quantity), toText(merged.averageCost)]).toEqual(["40", "11"]);
    expect(other?.symbol).toBe("BBB");
  });

  it("cannot mix currencies", () => {
    expect(() =>
      mergeHoldings([holding("AAA", "1", "1"), { ...holding("AAA", "1", "1"), currency: "CAD" }]),
    ).toThrow("both USD and CAD");
  });
});

describe("top movers", () => {
  it("ranks by size of the move, up or down, and skips what did not move or cannot be measured", () => {
    const prices: Record<string, MarketPrice> = {
      UP3: market("103", "100"),
      DOWN9: market("91", "100"),
      FLAT: market("100", "100"),
      UP5: market("105", "100"),
      UNKNOWN: market("100", null),
    };
    const portfolio = valuePortfolio(
      Object.keys(prices).map((symbol) => holding(symbol, "1", "1")),
      (symbol) => prices[symbol] as MarketPrice,
      "USD",
    );
    const names = (count: number) => topMovers(portfolio.holdings, count).map((item) => item.holding.symbol);
    expect(names(10)).toEqual(["DOWN9", "UP5", "UP3"]);
    expect(names(2)).toEqual(["DOWN9", "UP5"]);
  });
});

describe("for any portfolio", () => {
  const amount = fc.integer({ min: 1, max: 100_000_000 }).map((n) => (n / 10_000).toFixed(4));
  const position = fc.record({ quantity: amount, cost: amount, price: amount, previous: amount });
  const positions = fc.array(position, { minLength: 1, maxLength: 20 });

  const build = (list: { quantity: string; cost: string; price: string; previous: string }[]) =>
    valuePortfolio(
      list.map(({ quantity, cost }, index) => holding(`T${index}`, quantity, cost)),
      (symbol) => {
        const item = list[Number(symbol.slice(1))];
        if (!item) throw new Error(symbol);
        return market(item.price, item.previous);
      },
      "USD",
    );
  const values = (readings: readonly Reading<ReturnType<typeof dec>>[]) =>
    readings.map((reading) => {
      if (!isAvailable(reading)) throw new Error(reading.reason);
      return reading.value;
    });

  it("weights sum to 100%", () => {
    fc.assert(
      fc.property(positions, (list) => {
        const weights = values(build(list).holdings.map(({ weight }) => weight));
        expect(sum(weights).minus("1").abs().lt("1e-30")).toBe(true);
      }),
    );
  });

  it("the parts add up to the whole, exactly", () => {
    fc.assert(
      fc.property(positions, (list) => {
        const { holdings, value, gain, dayChange, cost } = build(list);
        const [total, totalGain, totalDay] = values([value, gain.amount, dayChange.amount]);
        expect(sum(values(holdings.map((item) => item.gain.amount))).eq(totalGain ?? "0")).toBe(true);
        expect(sum(values(holdings.map((item) => item.dayChange.amount))).eq(totalDay ?? "0")).toBe(true);
        expect(cost.plus(totalGain ?? "0").eq(total ?? "0")).toBe(true);
      }),
    );
  });

  it("holding a stock in two accounts is worth the same as holding it in one", () => {
    fc.assert(
      fc.property(position, amount, amount, ({ cost, price, previous }, first, second) => {
        const priceOf = () => market(price, previous);
        const lots = [holding("AAA", first, cost), holding("AAA", second, cost)];
        const apart = valuePortfolio(lots, priceOf, "USD");
        const together = valuePortfolio(mergeHoldings(lots), priceOf, "USD");
        const [a, b] = values([apart.value, together.value]);
        expect(a?.eq(b ?? "0")).toBe(true);
      }),
    );
  });
});

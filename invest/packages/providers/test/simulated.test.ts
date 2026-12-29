import {
  type Decimal,
  dateIn,
  instantAt,
  isAvailable,
  MARKET_ZONE,
  minutes,
  regularSessionOn,
  toText,
} from "@invest/core";
import { describe, expect, it } from "vitest";
import example from "../../../seed/portfolio.example.json" with { type: "json" };
import { SIMULATED_STOCKS } from "../src/simulated/catalog";
import { createSimulatedProvider } from "../src/simulated/index";

const et = (date: string, time: string) => instantAt(date, time, MARKET_ZONE);
const symbols = Object.keys(SIMULATED_STOCKS);

async function quoteAt(symbol: string, now: number) {
  const quote = (await createSimulatedProvider(() => now).getQuotes([symbol])).get(symbol);
  if (!quote || !isAvailable(quote.previousClose)) throw new Error(`No quote for ${symbol}`);
  return { price: quote.price, previousClose: quote.previousClose };
}
const ratio = (a: Decimal, b: Decimal) => a.div(b).toNumber();

describe("the simulated market", () => {
  it("marks every number SIMULATED, at any hour", async () => {
    for (const time of ["03:00", "08:00", "12:00", "17:00", "20:30"]) {
      const quotes = await createSimulatedProvider(() => et("2026-12-28", time)).getQuotes(symbols);
      expect(quotes.size).toBe(symbols.length);
      for (const { price, previousClose } of quotes.values()) {
        expect(price.label).toMatchObject({ status: "SIMULATED", source: "simulated" });
        expect(previousClose).toMatchObject({ label: { status: "SIMULATED", source: "simulated" } });
      }
    }
  });

  it("shows everyone the same price at the same moment", async () => {
    const now = et("2026-12-28", "11:23");
    expect(await quoteAt("HLDN", now)).toEqual(await quoteAt("HLDN", now));
  });

  it("holds the last close while the market is shut", async () => {
    const saturday = await quoteAt("HLDN", et("2026-12-26", "12:00"));
    expect(saturday.price.label.asOf).toBe(new Date(et("2026-12-24", "13:00")).toISOString());
    expect(saturday.previousClose.label.asOf).toBe(new Date(et("2026-12-23", "16:00")).toISOString());

    const mondayMorning = await quoteAt("HLDN", et("2026-12-28", "10:00"));
    expect(toText(mondayMorning.previousClose.value)).toBe(toText(saturday.price.value));
  });

  it("moves during the day and ends on the close", async () => {
    const day = regularSessionOn("2026-12-28");
    if (!day) throw new Error("Not a trading day");
    const prices = await Promise.all(
      Array.from({ length: 13 }, (_, i) => quoteAt("HLDN", day.opensAt + minutes(i * 30))),
    );
    expect(new Set(prices.map(({ price }) => toText(price.value))).size).toBeGreaterThan(8);
    const [lastMinute, close] = [
      await quoteAt("HLDN", day.closesAt - 1),
      await quoteAt("HLDN", day.closesAt),
    ];
    expect(Math.abs(ratio(lastMinute.price.value, close.price.value) - 1)).toBeLessThan(0.005);
  });

  it("moves about as much each day as the catalog says", async () => {
    const moves: number[] = [];
    for (let now = et("2026-02-02", "18:00"); now < et("2026-12-28", "18:00"); now += minutes(24 * 60)) {
      if (!regularSessionOn(dateIn(MARKET_ZONE, now))) continue;
      const { price, previousClose } = await quoteAt("CRGN", now);
      moves.push(Math.log(ratio(price.value, previousClose.value)));
    }
    const deviation = Math.sqrt(moves.reduce((total, move) => total + move * move, 0) / moves.length);
    expect(moves.length).toBeGreaterThan(200);
    expect(deviation / (SIMULATED_STOCKS.CRGN?.dailyMove ?? 0)).toBeCloseTo(1, 0.7);
  });

  it("covers every company in the example portfolio except the one that stands for a stock with no data", () => {
    const missing = example.instruments
      .map(({ symbol }) => symbol)
      .filter((symbol) => !(symbol in SIMULATED_STOCKS));
    expect(missing).toEqual(["TNRWQ"]);
  });
});

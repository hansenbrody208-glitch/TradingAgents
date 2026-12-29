import {
  type Decimal,
  dateIn,
  dec,
  type Labeled,
  lastRegularSession,
  MARKET_ZONE,
  minutes,
  type RegularSession,
  regularSessionOn,
  toInstant,
} from "@invest/core";
import type { Quote, QuoteProvider } from "../quotes";
import { SIMULATED_STOCKS, type SimulatedStock } from "./catalog";
import { closeLevel, intradayLevel } from "./walk";

const toPrice = (price: number): Decimal => dec(price.toFixed(price < 1 ? 4 : 2));

function sessionInProgress(now: number): RegularSession | null {
  const today = regularSessionOn(dateIn(MARKET_ZONE, now));
  return today && now >= today.opensAt && now < today.closesAt ? today : null;
}

function quoteAt(symbol: string, { price, dailyMove }: SimulatedStock, now: number): Quote<"SIMULATED"> {
  const open = sessionInProgress(now);
  const session = open ?? lastRegularSession(now);
  const before = lastRegularSession(session.opensAt);
  const from = closeLevel(symbol, dailyMove, before.tradeDate);
  const to = closeLevel(symbol, dailyMove, session.tradeDate);

  const label = (value: number, asOf: number): Labeled<Decimal, "SIMULATED"> => ({
    value: toPrice(price * Math.exp(value)),
    label: {
      status: "SIMULATED",
      currency: "USD",
      source: "simulated",
      asOf: toInstant(asOf),
      fetchedAt: toInstant(now),
      freshUntil: null,
    },
  });

  const previousClose = label(from, before.closesAt);
  if (!open) return { price: label(to, session.closesAt), previousClose };

  const minute = Math.floor((now - open.opensAt) / minutes(1));
  const level = intradayLevel(symbol, dailyMove, {
    from,
    to,
    date: open.tradeDate,
    minute,
    minutes: (open.closesAt - open.opensAt) / minutes(1),
  });
  return { price: label(level, open.opensAt + minutes(minute)), previousClose };
}

/** Prices for Demo mode. Everything it returns is marked SIMULATED, and the type says so. */
export function createSimulatedProvider(clock: () => number = Date.now): QuoteProvider<"SIMULATED"> {
  return {
    source: "simulated",
    name: "The simulated market",
    async getQuotes(symbols) {
      const now = clock();
      return new Map(
        symbols.flatMap((symbol) => {
          const stock = SIMULATED_STOCKS[symbol];
          return stock ? [[symbol, quoteAt(symbol, stock, now)] as const] : [];
        }),
      );
    },
  };
}

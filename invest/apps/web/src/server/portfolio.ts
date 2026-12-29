import "server-only";
import {
  type Decimal,
  instantAt,
  type Label,
  MARKET_ZONE,
  mapReading,
  type Reading,
  toInstant,
  toText,
} from "@invest/core";
import { type Account, readAccounts, readManualPrices, readWatchlists, withUser } from "@invest/db";
import {
  type Change,
  type Holding,
  type MarketPrice,
  mergeHoldings,
  type PortfolioValuation,
  priceChange,
  topMovers,
  type ValuedHolding,
  valuePortfolio,
} from "@invest/finance";
import { withManualPrices } from "@invest/providers";
import type { HoldingView, Portfolio, PortfolioView, WatchlistsView } from "@/lib/views";
import { getDatabase } from "./database";
import { getQuotes } from "./quotes";
import type { Viewer } from "./viewer";

const CURRENCY = "USD";
const MOVER_COUNT = 5;

const asText = (reading: Reading<Decimal>): Reading<string> => mapReading(reading, toText);
const changeView = ({ amount, ratio }: Change) => ({ amount: asText(amount), ratio: asText(ratio) });

/**
 * A total's label lists every input. Weights share the total's label, and repeating that list on each of them
 * would make the page many times larger. The column heading keeps the full version.
 */
function weightView(weight: Reading<Decimal>): Reading<string> {
  const text = asText(weight);
  return "label" in text ? { ...text, label: { ...text.label, inputs: undefined } } : text;
}

type Names = ReadonlyMap<string, string | null>;

function holdingView(item: ValuedHolding, names: Names): HoldingView {
  const { symbol, quantity, averageCost } = item.holding;
  return {
    symbol,
    name: names.get(symbol) ?? null,
    quantity: toText(quantity),
    averageCost: toText(averageCost),
    cost: toText(item.cost),
    price: asText(item.price),
    value: asText(item.value),
    gain: changeView(item.gain),
    dayChange: changeView(item.dayChange),
    weight: weightView(item.weight),
  };
}

type Entry = Pick<Account, "asOf" | "enteredAt">;

/** Share counts and costs are typed in by you, and true at the close of the day you gave. */
function enteredLabel({ asOf, enteredAt }: Entry): Label | null {
  if (asOf === null || enteredAt === null) return null;
  return {
    status: "MANUAL",
    currency: CURRENCY,
    source: "manual",
    asOf: toInstant(instantAt(asOf, "16:00", MARKET_ZONE)),
    fetchedAt: enteredAt.toISOString(),
    freshUntil: null,
  };
}

/** The oldest positions decide how old the total is. An account that holds nothing has no say. */
function oldestEntry(accounts: readonly Account[]): Entry {
  return accounts
    .filter(({ positions }) => positions.length > 0)
    .reduce<Entry>(
      (oldest, entry) =>
        oldest.asOf === null || (entry.asOf !== null && entry.asOf < oldest.asOf) ? entry : oldest,
      { asOf: null, enteredAt: null },
    );
}

function accountView(
  { id, name }: Pick<Account, "id" | "name">,
  entry: Entry,
  valued: PortfolioValuation,
  names: Names,
): Portfolio {
  return {
    id,
    name,
    asOf: entry.asOf,
    entered: enteredLabel(entry),
    currency: valued.currency,
    cost: toText(valued.cost),
    value: asText(valued.value),
    gain: changeView(valued.gain),
    dayChange: changeView(valued.dayChange),
    unpriced: [...valued.unpriced],
    withoutDayChange: [...valued.withoutDayChange],
    holdings: valued.holdings.map((item) => holdingView(item, names)),
  };
}

export async function loadPortfolio({ userId }: Viewer, now = Date.now()): Promise<PortfolioView> {
  const { accounts, manualPrices } = await withUser(await getDatabase(), userId, async (tx) => ({
    accounts: await readAccounts(tx),
    manualPrices: await readManualPrices(tx),
  }));

  const positions = accounts.flatMap((account) => account.positions);
  const names: Names = new Map(positions.map(({ symbol, name }) => [symbol, name]));
  const quotes = withManualPrices(await getQuotes([...names.keys()]), manualPrices);
  const priceOf = (symbol: string): MarketPrice => {
    const quote = quotes.get(symbol);
    if (!quote) throw new Error("A holding was priced without asking for its quote");
    return quote;
  };
  const valued = (holdings: readonly Holding[]) => valuePortfolio(holdings, priceOf, CURRENCY);

  const everything = valued(mergeHoldings(positions));
  return {
    loadedAt: toInstant(now),
    total: accountView({ id: "all", name: "All accounts" }, oldestEntry(accounts), everything, names),
    movers: topMovers(everything.holdings, MOVER_COUNT).map(({ holding }) => holding.symbol),
    accounts: accounts.map((account) => accountView(account, account, valued(account.positions), names)),
  };
}

export async function loadWatchlists({ userId }: Viewer, now = Date.now()): Promise<WatchlistsView> {
  const { lists, manualPrices } = await withUser(await getDatabase(), userId, async (tx) => ({
    lists: await readWatchlists(tx),
    manualPrices: await readManualPrices(tx),
  }));
  const symbols = [...new Set(lists.flatMap(({ items }) => items.map(({ symbol }) => symbol)))];
  const quotes = withManualPrices(await getQuotes(symbols), manualPrices);
  return {
    loadedAt: toInstant(now),
    lists: lists.map(({ id, name, items }) => ({
      id,
      name,
      items: items.flatMap((item) => {
        const quote = quotes.get(item.symbol);
        if (!quote) return [];
        return [{ ...item, price: asText(quote.price), dayChange: changeView(priceChange(quote)) }];
      }),
    })),
  };
}

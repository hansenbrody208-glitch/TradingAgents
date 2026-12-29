import { asc, eq } from "drizzle-orm";
import { instruments, watchlistItems, watchlists } from "../schema/index";
import type { Transaction } from "../session";

export interface WatchlistItem {
  readonly symbol: string;
  readonly name: string | null;
}

export interface Watchlist {
  readonly id: string;
  readonly name: string;
  readonly items: readonly WatchlistItem[];
}

export async function readWatchlists(tx: Transaction): Promise<Watchlist[]> {
  const rows = await tx
    .select({
      id: watchlists.id,
      name: watchlists.name,
      symbol: instruments.symbol,
      companyName: instruments.name,
    })
    .from(watchlists)
    .leftJoin(watchlistItems, eq(watchlistItems.watchlistId, watchlists.id))
    .leftJoin(instruments, eq(instruments.id, watchlistItems.instrumentId))
    .orderBy(asc(watchlists.sortOrder), asc(watchlists.name), asc(watchlistItems.sortOrder));

  const found = new Map<string, Watchlist & { items: WatchlistItem[] }>();
  for (const { id, name, symbol, companyName } of rows) {
    let list = found.get(id);
    if (!list) {
      list = { id, name, items: [] };
      found.set(id, list);
    }
    if (symbol !== null) list.items.push({ symbol, name: companyName });
  }
  return [...found.values()];
}

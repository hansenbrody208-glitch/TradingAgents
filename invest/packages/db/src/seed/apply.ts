import { eq, sql } from "drizzle-orm";
import { hideValues } from "../errors";
import {
  accounts,
  allocationTargets,
  instruments,
  manualPrices,
  positionSnapshotLines,
  positionSnapshots,
  watchlistItems,
  watchlists,
} from "../schema/index";
import { becomeUser, type Database, type Transaction } from "../session";
import type { PortfolioSeed } from "./format";

export interface SeedSummary {
  readonly accounts: number;
  readonly positions: number;
  readonly targets: number;
  /** Zero when you already had watchlists: they are left alone so your edits survive. */
  readonly watchlistsAdded: number;
}

/**
 * Loads a seed file for one user. Running it twice changes nothing. Positions for the same account and day, and
 * the targets, are replaced by what the file says.
 *
 * It adds tickers to the shared list, which the app's own role cannot do, so `db` needs the migration role.
 */
export function applySeed(db: Database, userId: string, seed: PortfolioSeed): Promise<SeedSummary> {
  return hideValues(() =>
    db.transaction(async (tx) => {
      const idOf = await saveInstruments(tx, seed);
      await becomeUser(tx, userId);
      const positions = await savePositions(tx, seed, idOf);
      await saveTargets(tx, seed, idOf);
      await saveManualPrices(tx, seed, idOf);
      const watchlistsAdded = await saveWatchlists(tx, seed, idOf);
      return {
        accounts: seed.accounts.length,
        positions,
        targets: Object.keys(seed.targets).length,
        watchlistsAdded,
      };
    }),
  );
}

type IdOf = (symbol: string) => string;

async function saveInstruments(tx: Transaction, seed: PortfolioSeed): Promise<IdOf> {
  const names = new Map(seed.instruments.map(({ symbol, name }) => [symbol, name]));
  const symbols = new Set([
    ...seed.accounts.flatMap(({ positions }) => positions.map(({ symbol }) => symbol)),
    ...Object.keys(seed.targets),
    ...seed.watchlists.flatMap((list) => list.symbols),
    ...seed.manualPrices.map(({ symbol }) => symbol),
    ...names.keys(),
  ]);
  if (symbols.size === 0) return () => "";

  const rows = await tx
    .insert(instruments)
    .values([...symbols].sort().map((symbol) => ({ symbol, name: names.get(symbol) ?? null })))
    .onConflictDoUpdate({
      target: instruments.symbol,
      set: { name: sql`coalesce(excluded.name, ${instruments.name})` },
    })
    .returning({ id: instruments.id, symbol: instruments.symbol });

  const ids = new Map(rows.map(({ id, symbol }) => [symbol, id]));
  return (symbol) => {
    const id = ids.get(symbol);
    if (id === undefined) throw new Error("The seed refers to a ticker that was not saved");
    return id;
  };
}

async function savePositions(tx: Transaction, seed: PortfolioSeed, idOf: IdOf): Promise<number> {
  let count = 0;
  for (const [sortOrder, { name, kind, positions }] of seed.accounts.entries()) {
    const [account] = await tx
      .insert(accounts)
      .values({ name, kind, sortOrder })
      .onConflictDoUpdate({ target: [accounts.userId, accounts.name], set: { kind, sortOrder } })
      .returning({ id: accounts.id });
    if (!account) throw new Error("The account was not saved");

    const [snapshot] = await tx
      .insert(positionSnapshots)
      .values({ accountId: account.id, asOf: seed.asOf })
      .onConflictDoUpdate({
        target: [positionSnapshots.accountId, positionSnapshots.asOf],
        set: { asOf: seed.asOf },
      })
      .returning({ id: positionSnapshots.id });
    if (!snapshot) throw new Error("The positions were not saved");

    await tx.delete(positionSnapshotLines).where(eq(positionSnapshotLines.snapshotId, snapshot.id));
    if (positions.length > 0) {
      await tx.insert(positionSnapshotLines).values(
        positions.map(({ symbol, shares, averageCost }) => ({
          snapshotId: snapshot.id,
          instrumentId: idOf(symbol),
          quantity: shares,
          averageCost,
        })),
      );
    }
    count += positions.length;
  }
  return count;
}

async function saveTargets(tx: Transaction, { targets }: PortfolioSeed, idOf: IdOf): Promise<void> {
  // Row-level security limits this to the user's own targets.
  await tx.delete(allocationTargets);
  const rows = Object.entries(targets).map(([symbol, percent]) => ({ instrumentId: idOf(symbol), percent }));
  if (rows.length > 0) await tx.insert(allocationTargets).values(rows);
}

async function saveManualPrices(tx: Transaction, seed: PortfolioSeed, idOf: IdOf): Promise<void> {
  if (seed.manualPrices.length === 0) return;
  await tx
    .insert(manualPrices)
    .values(
      seed.manualPrices.map(({ symbol, price, asOf }) => ({
        instrumentId: idOf(symbol),
        price,
        asOf: new Date(asOf),
      })),
    )
    .onConflictDoUpdate({
      target: [manualPrices.userId, manualPrices.instrumentId, manualPrices.asOf],
      set: { price: sql`excluded.price` },
    });
}

async function saveWatchlists(tx: Transaction, seed: PortfolioSeed, idOf: IdOf): Promise<number> {
  const existing = await tx.select({ id: watchlists.id }).from(watchlists).limit(1);
  if (existing.length > 0) return 0;
  for (const [sortOrder, { name, symbols }] of seed.watchlists.entries()) {
    const [list] = await tx.insert(watchlists).values({ name, sortOrder }).returning({ id: watchlists.id });
    if (!list) throw new Error("The watchlist was not saved");
    if (symbols.length > 0) {
      await tx.insert(watchlistItems).values(
        symbols.map((symbol, index) => ({
          watchlistId: list.id,
          instrumentId: idOf(symbol),
          sortOrder: index,
        })),
      );
    }
  }
  return seed.watchlists.length;
}

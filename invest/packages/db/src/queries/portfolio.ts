import { type CalendarDate, type CurrencyCode, type Decimal, dec } from "@invest/core";
import { asc, desc, eq } from "drizzle-orm";
import {
  type accountKind,
  accounts,
  instruments,
  manualPrices,
  positionSnapshotLines,
  positionSnapshots,
} from "../schema/index";
import type { Transaction } from "../session";

export type AccountKind = (typeof accountKind.enumValues)[number];

export interface Position {
  readonly symbol: string;
  readonly name: string | null;
  readonly quantity: Decimal;
  readonly averageCost: Decimal;
  readonly currency: CurrencyCode;
}

export interface Account {
  readonly id: string;
  readonly name: string;
  readonly kind: AccountKind;
  /** The day the positions were true. Null when none have ever been entered. */
  readonly asOf: CalendarDate | null;
  readonly enteredAt: Date | null;
  readonly positions: readonly Position[];
}

/** Every account with its most recent positions. */
export async function readAccounts(tx: Transaction): Promise<Account[]> {
  const latest = tx
    .selectDistinctOn([positionSnapshots.accountId], {
      id: positionSnapshots.id,
      accountId: positionSnapshots.accountId,
      asOf: positionSnapshots.asOf,
      enteredAt: positionSnapshots.createdAt,
    })
    .from(positionSnapshots)
    .orderBy(positionSnapshots.accountId, desc(positionSnapshots.asOf))
    .as("latest");

  const rows = await tx
    .select({
      id: accounts.id,
      name: accounts.name,
      kind: accounts.kind,
      asOf: latest.asOf,
      enteredAt: latest.enteredAt,
      line: {
        quantity: positionSnapshotLines.quantity,
        averageCost: positionSnapshotLines.averageCost,
        currency: positionSnapshotLines.currency,
      },
      symbol: instruments.symbol,
      companyName: instruments.name,
    })
    .from(accounts)
    .leftJoin(latest, eq(latest.accountId, accounts.id))
    .leftJoin(positionSnapshotLines, eq(positionSnapshotLines.snapshotId, latest.id))
    .leftJoin(instruments, eq(instruments.id, positionSnapshotLines.instrumentId))
    .orderBy(asc(accounts.sortOrder), asc(accounts.name), asc(instruments.symbol));

  const found = new Map<string, Account & { positions: Position[] }>();
  for (const { id, name, kind, asOf, enteredAt, line, symbol, companyName } of rows) {
    let account = found.get(id);
    if (!account) {
      account = { id, name, kind, asOf, enteredAt, positions: [] };
      found.set(id, account);
    }
    if (line === null || symbol === null) continue;
    account.positions.push({
      symbol,
      name: companyName,
      quantity: dec(line.quantity),
      averageCost: dec(line.averageCost),
      currency: line.currency,
    });
  }
  return [...found.values()];
}

export interface ManualPrice {
  readonly symbol: string;
  readonly price: Decimal;
  readonly currency: CurrencyCode;
  readonly asOf: Date;
  readonly enteredAt: Date;
}

/** The latest price you typed in for each stock. */
export async function readManualPrices(tx: Transaction): Promise<ManualPrice[]> {
  const rows = await tx
    .selectDistinctOn([manualPrices.instrumentId], {
      symbol: instruments.symbol,
      price: manualPrices.price,
      currency: manualPrices.currency,
      asOf: manualPrices.asOf,
      enteredAt: manualPrices.createdAt,
    })
    .from(manualPrices)
    .innerJoin(instruments, eq(instruments.id, manualPrices.instrumentId))
    .orderBy(manualPrices.instrumentId, desc(manualPrices.asOf));
  return rows.map((row) => ({ ...row, price: dec(row.price) }));
}

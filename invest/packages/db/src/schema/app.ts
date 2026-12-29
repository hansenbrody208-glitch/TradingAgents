import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  date,
  foreignKey,
  integer,
  numeric,
  pgPolicy,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { authenticatedRole, authUid, authUsers } from "drizzle-orm/supabase";
import { instruments } from "./market";
import { createdAt, currency, finite, hasLength, holds, isCurrency } from "./shared";

/**
 * Everything that belongs to a user. Three rules hold for every table here, and test/rls.test.ts checks them
 * on each one, including tables added later:
 *
 * 1. `user_id` is filled in by the database from the session, and deleting the user deletes the row.
 * 2. Row-level security shows you your own rows and nothing else.
 * 3. A link to another user table carries `user_id` too. Foreign keys ignore row-level security, so without
 *    it one user could attach a row to another user's account by guessing its id.
 */
export const app = pgSchema("app");

const userId = () =>
  uuid("user_id")
    .notNull()
    .default(sql`auth.uid()`)
    .references(() => authUsers.id, { onDelete: "cascade" });

const ownerOnly = (column: AnyPgColumn) =>
  pgPolicy("owner only", {
    for: "all",
    to: authenticatedRole,
    using: sql`${column} = ${authUid}`,
    withCheck: sql`${column} = ${authUid}`,
  });

const instrumentId = () =>
  uuid("instrument_id")
    .notNull()
    .references(() => instruments.id);

export const accountKind = app.enum("account_kind", ["brokerage", "roth_ira"]);

export const accounts = app
  .table(
    "accounts",
    {
      id: uuid("id").primaryKey().defaultRandom(),
      userId: userId(),
      name: text("name").notNull(),
      kind: accountKind("kind").notNull(),
      sortOrder: integer("sort_order").notNull().default(0),
      createdAt: createdAt(),
    },
    (table) => [
      unique("accounts_user_id_name_key").on(table.userId, table.name),
      unique("accounts_id_user_id_key").on(table.id, table.userId),
      hasLength("accounts_name_length", table.name, 80),
      ownerOnly(table.userId),
    ],
  )
  .enableRLS();

/** What an account held on one day. It says nothing about how the positions got there. */
export const positionSnapshots = app
  .table(
    "position_snapshots",
    {
      id: uuid("id").primaryKey().defaultRandom(),
      userId: userId(),
      accountId: uuid("account_id").notNull(),
      asOf: date("as_of", { mode: "string" }).notNull(),
      createdAt: createdAt(),
    },
    (table) => [
      foreignKey({
        name: "position_snapshots_account_fkey",
        columns: [table.accountId, table.userId],
        foreignColumns: [accounts.id, accounts.userId],
      }).onDelete("cascade"),
      unique("position_snapshots_account_id_as_of_key").on(table.accountId, table.asOf),
      unique("position_snapshots_id_user_id_key").on(table.id, table.userId),
      ownerOnly(table.userId),
    ],
  )
  .enableRLS();

export const positionSnapshotLines = app
  .table(
    "position_snapshot_lines",
    {
      snapshotId: uuid("snapshot_id").notNull(),
      userId: userId(),
      instrumentId: instrumentId(),
      quantity: numeric("quantity").notNull(),
      /** Per share. */
      averageCost: numeric("average_cost").notNull(),
      currency: currency(),
    },
    (table) => [
      primaryKey({ name: "position_snapshot_lines_pkey", columns: [table.snapshotId, table.instrumentId] }),
      foreignKey({
        name: "position_snapshot_lines_snapshot_fkey",
        columns: [table.snapshotId, table.userId],
        foreignColumns: [positionSnapshots.id, positionSnapshots.userId],
      }).onDelete("cascade"),
      holds(
        "position_snapshot_lines_quantity_range",
        sql`${table.quantity} > 0 and ${finite(table.quantity)}`,
      ),
      holds(
        "position_snapshot_lines_cost_range",
        sql`${table.averageCost} >= 0 and ${finite(table.averageCost)}`,
      ),
      isCurrency("position_snapshot_lines_currency_format", table.currency),
      ownerOnly(table.userId),
    ],
  )
  .enableRLS();

/** Prices you typed in for stocks no provider covers. The latest `as_of` is the one in use. */
export const manualPrices = app
  .table(
    "manual_prices",
    {
      userId: userId(),
      instrumentId: instrumentId(),
      price: numeric("price").notNull(),
      currency: currency(),
      asOf: timestamp("as_of", { withTimezone: true }).notNull(),
      createdAt: createdAt(),
    },
    (table) => [
      primaryKey({ name: "manual_prices_pkey", columns: [table.userId, table.instrumentId, table.asOf] }),
      holds("manual_prices_price_range", sql`${table.price} >= 0 and ${finite(table.price)}`),
      isCurrency("manual_prices_currency_format", table.currency),
      ownerOnly(table.userId),
    ],
  )
  .enableRLS();

export const allocationTargets = app
  .table(
    "allocation_targets",
    {
      userId: userId(),
      instrumentId: instrumentId(),
      percent: numeric("percent").notNull(),
    },
    (table) => [
      primaryKey({ name: "allocation_targets_pkey", columns: [table.userId, table.instrumentId] }),
      holds("allocation_targets_percent_range", sql`${table.percent} > 0 and ${table.percent} <= 100`),
      ownerOnly(table.userId),
    ],
  )
  .enableRLS();

export const watchlists = app
  .table(
    "watchlists",
    {
      id: uuid("id").primaryKey().defaultRandom(),
      userId: userId(),
      name: text("name").notNull(),
      sortOrder: integer("sort_order").notNull().default(0),
      createdAt: createdAt(),
    },
    (table) => [
      unique("watchlists_user_id_name_key").on(table.userId, table.name),
      unique("watchlists_id_user_id_key").on(table.id, table.userId),
      hasLength("watchlists_name_length", table.name, 80),
      ownerOnly(table.userId),
    ],
  )
  .enableRLS();

export const watchlistItems = app
  .table(
    "watchlist_items",
    {
      watchlistId: uuid("watchlist_id").notNull(),
      userId: userId(),
      instrumentId: instrumentId(),
      sortOrder: integer("sort_order").notNull().default(0),
    },
    (table) => [
      primaryKey({ name: "watchlist_items_pkey", columns: [table.watchlistId, table.instrumentId] }),
      foreignKey({
        name: "watchlist_items_watchlist_fkey",
        columns: [table.watchlistId, table.userId],
        foreignColumns: [watchlists.id, watchlists.userId],
      }).onDelete("cascade"),
      ownerOnly(table.userId),
    ],
  )
  .enableRLS();

export const palette = app.enum("palette", ["standard", "colorblind"]);

export const userSettings = app
  .table(
    "user_settings",
    {
      userId: userId().primaryKey(),
      palette: palette("palette").notNull().default("standard"),
      updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [ownerOnly(table.userId)],
  )
  .enableRLS();

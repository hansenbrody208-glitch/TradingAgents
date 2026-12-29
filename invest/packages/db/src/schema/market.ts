import { sql } from "drizzle-orm";
import { pgPolicy, pgSchema, text, unique, uuid } from "drizzle-orm/pg-core";
import { authenticatedRole } from "drizzle-orm/supabase";
import { createdAt, currency, holds, isCurrency } from "./shared";

/** Facts about the market. They belong to nobody: any signed-in user can read them and none can change them. */
export const market = pgSchema("market");

export const instruments = market
  .table(
    "instruments",
    {
      id: uuid("id").primaryKey().defaultRandom(),
      symbol: text("symbol").notNull(),
      /** Null until it has been checked against an official source. */
      name: text("name"),
      /** The currency it trades in, which can differ from the one the company reports in. */
      currency: currency(),
      createdAt: createdAt(),
    },
    (table) => [
      unique("instruments_symbol_key").on(table.symbol),
      holds("instruments_symbol_format", sql`${table.symbol} ~ '^[A-Z][A-Z0-9.-]{0,9}$'`),
      isCurrency("instruments_currency_format", table.currency),
      pgPolicy("signed-in users can read", { for: "select", to: authenticatedRole, using: sql`true` }),
    ],
  )
  .enableRLS();

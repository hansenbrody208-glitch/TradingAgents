import { type SQL, sql } from "drizzle-orm";
import { type AnyPgColumn, check, text, timestamp } from "drizzle-orm/pg-core";

export const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/** ISO 4217. */
export const currency = () => text("currency").notNull().default("USD");

export const isCurrency = (name: string, column: AnyPgColumn) => check(name, sql`${column} ~ '^[A-Z]{3}$'`);

export const hasLength = (name: string, column: AnyPgColumn, max: number) =>
  check(name, sql`char_length(${column}) between 1 and ${sql.raw(String(max))}`);

/** Postgres `numeric` also stores NaN and Infinity, and it sorts NaN above every number, so NaN > 0 is true. */
export const finite = (column: AnyPgColumn) => sql`${column} < 'Infinity'`;

export const holds = (name: string, condition: SQL) => check(name, condition);

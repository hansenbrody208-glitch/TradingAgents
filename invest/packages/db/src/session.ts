import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { hideValues } from "./errors";

export type Database = PgDatabase<PgQueryResultHKT, Record<string, never>>;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** Makes the rest of the transaction act as one user, the way Supabase's own API does. */
export async function becomeUser(tx: Transaction, userId: string): Promise<void> {
  const claims = JSON.stringify({ sub: userId, role: "authenticated" });
  await tx.execute(
    sql`select set_config('request.jwt.claims', ${claims}, true), set_config('role', 'authenticated', true)`,
  );
}

/**
 * The only way the app reads or writes user data. Row-level security is on for the whole transaction, and both
 * settings end with it, so a pooled connection never carries one user's identity into the next request.
 */
export function withUser<T>(db: Database, userId: string, run: (tx: Transaction) => Promise<T>): Promise<T> {
  return hideValues(() =>
    db.transaction(async (tx) => {
      await becomeUser(tx, userId);
      return run(tx);
    }),
  );
}

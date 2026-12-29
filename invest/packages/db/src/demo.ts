import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import example from "../../../seed/portfolio.example.json" with { type: "json" };
import { DEMO_USER_ID } from "./demo-user";
import { migrations } from "./migrations.generated";
import { applySeed, portfolioSeedSchema } from "./seed/index";
import type { Database } from "./session";
import { SUPABASE_SHIM } from "./supabase-shim";

const DEMO_EMAIL = "demo@example.invalid";

/**
 * A complete Postgres in memory, with the same migrations and the same row-level security as the real one,
 * holding invented positions in invented companies. It is gone when the server stops.
 */
export async function createDemoDatabase(): Promise<Database> {
  const client = new PGlite();
  await client.exec(SUPABASE_SHIM);
  for (const { sql } of migrations) await client.exec(sql);
  await client.query("insert into private.allowed_emails (email) values ($1)", [DEMO_EMAIL]);
  await client.query("insert into auth.users (id, email) values ($1, $2)", [DEMO_USER_ID, DEMO_EMAIL]);

  const db: Database = drizzle(client);
  await applySeed(db, DEMO_USER_ID, portfolioSeedSchema.parse(example));

  // From here on the demo has the same limited rights as the web server has in production.
  await client.exec("set session authorization app_server");
  return db;
}

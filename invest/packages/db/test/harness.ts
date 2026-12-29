import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import example from "../../../seed/portfolio.example.json" with { type: "json" };
import { migrations } from "../src/migrations.generated";
import { portfolioSeedSchema } from "../src/seed/index";
import type { Database } from "../src/session";
import { SUPABASE_SHIM } from "../src/supabase-shim";

/**
 * Tests run on PGlite. Set TEST_DATABASE_URL to a superuser connection to run the same tests on a real
 * Postgres server as well, which CI does: each file gets its own database there and drops it afterwards.
 */
export const REAL_POSTGRES_URL = process.env.TEST_DATABASE_URL;

export interface TestDatabase {
  /** The migration role: it owns the tables and is not limited by row-level security. */
  readonly admin: Database;
  /** What the web server connects as. */
  readonly server: Database;
  /** Runs SQL as the migration role and returns the rows. */
  query<Row>(text: string, params?: unknown[]): Promise<Row[]>;
  addUser(email?: string): Promise<string>;
  close(): Promise<void>;
}

export const exampleSeed = portfolioSeedSchema.parse(example);

type AnyDatabase = PgDatabase<PgQueryResultHKT, Record<string, never>>;

function withUsers(database: Omit<TestDatabase, "addUser">): TestDatabase {
  return {
    ...database,
    async addUser(email = `${randomUUID()}@example.invalid`) {
      await database.query("insert into private.allowed_emails (email) values ($1) on conflict do nothing", [
        email.toLowerCase(),
      ]);
      const [user] = await database.query<{ id: string }>(
        "insert into auth.users (email) values ($1) returning id",
        [email],
      );
      if (!user) throw new Error("The user was not created");
      return user.id;
    },
  };
}

async function createPglite(): Promise<TestDatabase> {
  const client = new PGlite();
  await client.exec(SUPABASE_SHIM);
  for (const { sql } of migrations) await client.exec(sql);
  const db: AnyDatabase = drizzlePglite(client);

  // PGlite has one connection, so "log in as the web server" means switching it for each transaction.
  const server = new Proxy(db, {
    get(target, property, receiver) {
      if (property !== "transaction") return Reflect.get(target, property, receiver);
      return async (run: Parameters<AnyDatabase["transaction"]>[0]) => {
        await client.exec("set session authorization app_server");
        try {
          return await target.transaction(run);
        } finally {
          // PGlite accepts RESET SESSION AUTHORIZATION but does nothing.
          await client.exec("set session authorization postgres");
        }
      };
    },
  });
  return withUsers({
    admin: db,
    server,
    query: async <Row>(text: string, params?: unknown[]) => (await client.query<Row>(text, params)).rows,
    close: () => client.close(),
  });
}

/** Any number will do, as long as every test file asks for the same one. */
const PREPARING = 1;

async function createPostgres(url: string): Promise<TestDatabase> {
  const name = `invest_test_${randomUUID().replaceAll("-", "")}`;
  const root = postgres(url, { max: 1, onnotice: () => {} });
  await root.unsafe(`create database ${name}`);

  const adminUrl = new URL(url);
  adminUrl.pathname = `/${name}`;
  const admin = postgres(adminUrl.href, { max: 1, onnotice: () => {} });

  // Roles belong to the whole server, so test files running side by side take turns at creating them.
  await root`select pg_advisory_lock(${PREPARING})`;
  try {
    await admin.unsafe(SUPABASE_SHIM);
    for (const { sql } of migrations) await admin.unsafe(sql);
    await admin.unsafe("alter role app_server login password 'test-only'");
  } finally {
    await root`select pg_advisory_unlock(${PREPARING})`;
  }
  const serverUrl = new URL(adminUrl);
  serverUrl.username = "app_server";
  serverUrl.password = "test-only";
  const server = postgres(serverUrl.href, { max: 2, prepare: false, onnotice: () => {} });

  return withUsers({
    admin: drizzlePostgres(admin),
    server: drizzlePostgres(server),
    query: async <Row>(text: string, params: unknown[] = []) =>
      (await admin.unsafe(text, params as never[])) as unknown as Row[],
    async close() {
      await Promise.all([admin.end(), server.end()]);
      await root.unsafe(`drop database ${name} with (force)`);
      await root.end();
    },
  });
}

export const engines: readonly (readonly [string, () => Promise<TestDatabase>])[] = [
  ["PGlite", createPglite],
  ...(REAL_POSTGRES_URL ? [["Postgres", () => createPostgres(REAL_POSTGRES_URL)] as const] : []),
];

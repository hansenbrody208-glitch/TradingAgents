import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { saveSettings } from "../src/queries/settings";
import { applySeed } from "../src/seed/index";
import { withUser } from "../src/session";
import { engines, exampleSeed, type TestDatabase } from "./harness";

interface TableInfo {
  schema: string;
  name: string;
  enabled: boolean;
  forced: boolean;
}

/** Read from the database itself, so a table added in a later phase is covered without touching this file. */
const TABLES = `
  select n.nspname as schema, c.relname as name, c.relrowsecurity as enabled, c.relforcerowsecurity as forced
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where c.relkind in ('r', 'p') and n.nspname in ('app', 'market', 'ops', 'private')
  order by 1, 2`;

describe.each(engines)("row-level security on %s", (_engine, create) => {
  let database: TestDatabase;
  let owner: string;
  let stranger: string;
  let tables: TableInfo[];
  let userTables: string[];

  beforeAll(async () => {
    database = await create();
    owner = await database.addUser();
    stranger = await database.addUser();
    await applySeed(database.admin, owner, exampleSeed);
    await withUser(database.server, owner, (tx) => saveSettings(tx, { palette: "colorblind" }));
    tables = await database.query<TableInfo>(TABLES);
    userTables = tables.filter(({ schema }) => schema === "app").map(({ name }) => name);
  }, 60_000);

  afterAll(() => database.close());

  const countAs = async (userId: string, table: string) =>
    withUser(database.server, userId, async (tx) => {
      const [row] = await tx.select({ count: sql<string>`count(*)` }).from(sql.raw(`app.${table}`));
      return Number(row?.count);
    });

  it("is on and forced for every table", () => {
    expect(userTables.length).toBeGreaterThanOrEqual(8);
    expect(tables.filter(({ enabled, forced }) => !enabled || !forced)).toEqual([]);
  });

  it("gives every user table one policy, for its owner only", async () => {
    const policies = await database.query<Record<string, string | string[]>>(
      `select tablename, cmd, permissive, roles::text as roles, qual, with_check from pg_policies
       where schemaname = 'app' order by tablename`,
    );
    expect(policies.map(({ tablename }) => tablename)).toEqual(userTables);
    for (const policy of policies) {
      expect(policy).toMatchObject({ cmd: "ALL", permissive: "PERMISSIVE", roles: "{authenticated}" });
      expect(policy.qual).toBe("(user_id = ( SELECT auth.uid() AS uid))");
      expect(policy.with_check).toBe(policy.qual);
    }
  });

  it("ties every user table to the user, and deletes with them", async () => {
    const links = await database.query<{ name: string }>(
      `select c.relname as name from pg_constraint k
         join pg_class c on c.oid = k.conrelid join pg_namespace n on n.oid = c.relnamespace
         join pg_attribute a on a.attrelid = c.oid and a.attnum = k.conkey[1]
       where n.nspname = 'app' and k.contype = 'f' and k.confrelid = 'auth.users'::regclass
         and k.confdeltype = 'c' and a.attname = 'user_id' and a.attnotnull
       order by 1`,
    );
    expect(links.map(({ name }) => name)).toEqual(userTables);
  });

  it("makes links between user tables carry the user", async () => {
    const loose = await database.query(
      `select k.conname from pg_constraint k
         join pg_class c on c.oid = k.conrelid join pg_namespace n on n.oid = c.relnamespace
         join pg_class p on p.oid = k.confrelid join pg_namespace pn on pn.oid = p.relnamespace
       where k.contype = 'f' and n.nspname = 'app' and pn.nspname = 'app'
         and not exists (
           select from pg_attribute a
           where a.attrelid = c.oid and a.attname = 'user_id' and a.attnum = any(k.conkey))`,
    );
    expect(loose).toEqual([]);
  });

  it("shows the owner their rows and a second user nothing, on every table", async () => {
    for (const table of userTables) {
      expect(
        await countAs(owner, table),
        `${table} needs a row, or this test proves nothing`,
      ).toBeGreaterThan(0);
      expect(await countAs(stranger, table), table).toBe(0);
    }
  });

  it("lets a second user change nothing, on every table", async () => {
    for (const table of userTables) {
      const before = await countAs(owner, table);
      await withUser(database.server, stranger, async (tx) => {
        await tx.execute(sql.raw(`update app.${table} set user_id = user_id`));
        await tx.execute(sql.raw(`delete from app.${table}`));
      });
      expect(await countAs(owner, table), table).toBe(before);
    }
  });

  it("refuses a row written in someone else's name", async () => {
    const attempt = withUser(database.server, stranger, (tx) =>
      tx.execute(
        sql`insert into app.accounts (user_id, name, kind) values (${owner}, 'Mine now', 'brokerage')`,
      ),
    );
    await expect(attempt).rejects.toMatchObject({ name: "DatabaseError", code: "42501" });
  });

  it("refuses a row given away to someone else", async () => {
    const attempt = withUser(database.server, owner, (tx) =>
      tx.execute(sql`update app.accounts set user_id = ${stranger}`),
    );
    await expect(attempt).rejects.toMatchObject({ code: "42501" });
  });

  it("refuses a row attached to someone else's account, even with the right id", async () => {
    const [account] = await database.query<{ id: string }>("select id from app.accounts where user_id = $1", [
      owner,
    ]);
    const attempt = withUser(database.server, stranger, (tx) =>
      tx.execute(
        sql`insert into app.position_snapshots (account_id, as_of) values (${account?.id}, '2030-01-01')`,
      ),
    );
    await expect(attempt).rejects.toMatchObject({
      code: "23503",
      constraint: "position_snapshots_account_fkey",
    });
  });

  it("shows nothing to a session with no user", async () => {
    const count = await database.server.transaction(async (tx) => {
      await tx.execute(sql`set local role authenticated`);
      const [row] = await tx.select({ count: sql<string>`count(*)` }).from(sql`app.accounts`);
      return Number(row?.count);
    });
    expect(count).toBe(0);
  });

  it("refuses the web server when a query forgets to say who it is for", async () => {
    const forgotten = database.server.transaction((tx) => tx.execute(sql`select * from app.accounts`));
    await expect(forgotten).rejects.toMatchObject({ cause: { code: "42501" } });
  });

  it("does not leave one user's identity behind for the next query", async () => {
    await countAs(owner, "accounts");
    const [after] = await database.server.transaction((tx) =>
      tx
        .select({
          role: sql<string>`current_user`,
          claims: sql<string | null>`nullif(current_setting('request.jwt.claims', true), '')`,
        })
        .from(sql`(select 1) as one`),
    );
    expect(after).toEqual({ role: "app_server", claims: null });
  });

  it("lets signed-in users read market data and change none of it", async () => {
    const visible = await withUser(database.server, stranger, (tx) =>
      tx.select({ count: sql<string>`count(*)` }).from(sql`market.instruments`),
    );
    expect(Number(visible[0]?.count)).toBeGreaterThan(0);
    for (const statement of ["update market.instruments set name = 'x'", "delete from market.instruments"]) {
      const attempt = withUser(database.server, owner, (tx) => tx.execute(sql.raw(statement)));
      await expect(attempt, statement).rejects.toMatchObject({ code: "42501" });
    }
  });

  it("gives nobody but the migration role the server's own tables", async () => {
    const grants = await database.query(
      `select r.rolname, t.schemaname || '.' || t.tablename as name
       from pg_tables t cross join pg_roles r
       where t.schemaname in ('ops', 'private') and r.rolname in ('anon', 'authenticated', 'service_role', 'app_server')
         and has_table_privilege(r.rolname, format('%I.%I', t.schemaname, t.tablename), 'select, insert, update, delete')`,
    );
    expect(grants).toEqual([]);
  });

  it("gives visitors who are not signed in no access to any schema", async () => {
    const usable = await database.query(
      `select nspname from pg_namespace where nspname in ('app', 'market', 'ops', 'private')
       and has_schema_privilege('anon', nspname, 'usage')`,
    );
    expect(usable).toEqual([]);
  });

  it("deletes everything a user owned when the user is deleted", async () => {
    const leaving = await database.addUser();
    await applySeed(database.admin, leaving, exampleSeed);
    await withUser(database.server, leaving, (tx) => saveSettings(tx, { palette: "standard" }));
    await database.query("delete from auth.users where id = $1", [leaving]);
    for (const table of userTables) {
      const [row] = await database.query<{ count: string }>(
        `select count(*)::text as count from app.${table} where user_id = $1`,
        [leaving],
      );
      expect(row?.count, table).toBe("0");
    }
  });
});

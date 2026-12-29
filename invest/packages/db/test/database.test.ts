import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { toText } from "@invest/core";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { renderMigrations } from "../scripts/bundle-migrations";
import { createDemoDatabase } from "../src/demo";
import {
  DEMO_USER_ID,
  hitRateLimit,
  readAccounts,
  readManualPrices,
  readSettings,
  readWatchlists,
  saveSettings,
} from "../src/index";
import { applySeed, type PortfolioSeed, portfolioSeedSchema } from "../src/seed/index";
import { withUser } from "../src/session";
import { engines, exampleSeed, type TestDatabase } from "./harness";

const read = (database: TestDatabase, userId: string) =>
  withUser(database.server, userId, async (tx) => ({
    accounts: await readAccounts(tx),
    prices: await readManualPrices(tx),
    watchlists: await readWatchlists(tx),
  }));

describe.each(engines)("the database on %s", (_engine, create) => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await create();
  }, 60_000);
  afterAll(() => database.close());

  describe("seeding", () => {
    it("stores what the file says", async () => {
      const user = await database.addUser();
      const summary = await applySeed(database.admin, user, exampleSeed);
      expect(summary).toEqual({ accounts: 3, positions: 14, targets: 12, watchlistsAdded: 7 });

      const { accounts, prices, watchlists } = await read(database, user);
      expect(accounts.map(({ name, kind, asOf, positions }) => [name, kind, asOf, positions.length])).toEqual(
        [
          ["Individual brokerage", "brokerage", "2026-12-28", 12],
          ["Roth IRA", "roth_ira", "2026-12-28", 2],
          ["Joint brokerage", "brokerage", "2026-12-28", 0],
        ],
      );
      expect(accounts[0]?.positions.find(({ symbol }) => symbol === "VNTB")).toMatchObject({
        name: "Ventabren Robotics",
        currency: "USD",
      });
      expect(prices.map(({ symbol, price }) => [symbol, toText(price)])).toEqual([["TNRWQ", "0.21"]]);
      expect(watchlists.map(({ name }) => name)).toEqual(exampleSeed.watchlists.map(({ name }) => name));
      expect(watchlists[0]?.items.map(({ symbol }) => symbol)).toEqual(["HLDN", "KSTL", "MRGD", "OBLK"]);
      expect(watchlists.at(-1)?.items).toEqual([]);
    });

    it("changes nothing the second time", async () => {
      const user = await database.addUser();
      await applySeed(database.admin, user, exampleSeed);
      const first = await read(database, user);
      expect(await applySeed(database.admin, user, exampleSeed)).toMatchObject({ watchlistsAdded: 0 });
      expect(await read(database, user)).toEqual(first);
    });

    it("replaces the positions of the same day and keeps earlier days", async () => {
      const user = await database.addUser();
      const on = (asOf: string, shares: string): PortfolioSeed => ({
        ...exampleSeed,
        asOf,
        accounts: [
          { name: "Main", kind: "brokerage", positions: [{ symbol: "HLDN", shares, averageCost: "10" }] },
        ],
      });
      await applySeed(database.admin, user, on("2026-12-28", "1"));
      await applySeed(database.admin, user, on("2026-12-28", "2"));
      await applySeed(database.admin, user, on("2027-01-04", "3"));
      const { accounts } = await read(database, user);
      expect(accounts).toMatchObject([{ name: "Main", asOf: "2027-01-04", positions: [{ symbol: "HLDN" }] }]);
      expect(accounts[0]?.positions.map(({ quantity }) => toText(quantity))).toEqual(["3"]);
      const history = await database.query<{ count: string }>(
        "select count(*)::text as count from app.position_snapshots where user_id = $1",
        [user],
      );
      expect(history).toEqual([{ count: "2" }]);
    });

    it("does not erase a company name when a later file leaves it out", async () => {
      const user = await database.addUser();
      await applySeed(database.admin, user, exampleSeed);
      await applySeed(database.admin, user, { ...exampleSeed, instruments: [] });
      const { accounts } = await read(database, user);
      expect(accounts[1]?.positions.map(({ name }) => name)).toEqual([
        "Datum International ETF",
        "Datum Total Market ETF",
      ]);
    });

    it("keeps every digit", async () => {
      const user = await database.addUser();
      const shares = "12345678901234567890.123456789012345678";
      await applySeed(database.admin, user, {
        ...exampleSeed,
        accounts: [
          { name: "Main", kind: "brokerage", positions: [{ symbol: "HLDN", shares, averageCost: "0.1" }] },
        ],
      });
      const { accounts } = await read(database, user);
      expect(accounts[0]?.positions.map(({ quantity }) => toText(quantity))).toEqual([shares]);
    });
  });

  it("stores settings for each user", async () => {
    const [first, second] = [await database.addUser(), await database.addUser()];
    const settings = (user: string) => withUser(database.server, user, readSettings);
    expect(await settings(first)).toEqual({ palette: "standard" });
    await withUser(database.server, first, (tx) => saveSettings(tx, { palette: "colorblind" }));
    await withUser(database.server, first, (tx) => saveSettings(tx, { palette: "colorblind" }));
    expect(await settings(first)).toEqual({ palette: "colorblind" });
    expect(await settings(second)).toEqual({ palette: "standard" });
  });

  it.each([["NaN"], ["Infinity"], ["0"], ["-1"]])("refuses a position of %s shares", async (quantity) => {
    const user = await database.addUser();
    await applySeed(database.admin, user, exampleSeed);
    const attempt = withUser(database.server, user, (tx) =>
      tx.execute(sql`update app.position_snapshot_lines set quantity = ${quantity}::numeric`),
    );
    await expect(attempt).rejects.toMatchObject({ constraint: "position_snapshot_lines_quantity_range" });
  });

  it("reports a failed query without the numbers that were in it", async () => {
    const user = await database.addUser();
    const attempt = withUser(database.server, user, (tx) =>
      tx.execute(
        sql`insert into app.allocation_targets (instrument_id, percent) values (gen_random_uuid(), ${"47.4747"})`,
      ),
    );
    const error = await attempt.then(
      () => null,
      (reason: unknown) => reason,
    );
    expect(error).toMatchObject({ name: "DatabaseError", code: "23503" });
    const { inspect } = await import("node:util");
    expect(inspect(error, { depth: 10, showHidden: true })).not.toContain("47.4747");
  });

  describe("sign-ups", () => {
    const signUp = (email: string) => database.query("insert into auth.users (email) values ($1)", [email]);

    it("are refused for an address that is not on the list", async () => {
      await expect(signUp("stranger@example.invalid")).rejects.toMatchObject({ code: "42501" });
    });

    it("ignore capitals in an address that is", async () => {
      await database.query("insert into private.allowed_emails (email) values ('owner@example.invalid')");
      await expect(signUp("Owner@Example.invalid")).resolves.toEqual([]);
    });

    it("cannot be worked around by changing the address later", async () => {
      const user = await database.addUser();
      const change = database.query("update auth.users set email = 'new@example.invalid' where id = $1", [
        user,
      ]);
      await expect(change).rejects.toMatchObject({ code: "42501" });
    });
  });

  describe("rate limits", () => {
    const hit = (key: string, windowSeconds = 60) =>
      hitRateLimit(database.server, { key, limit: 3, windowSeconds });

    it("allow the limit, refuse the next, and count each key separately", async () => {
      expect([await hit("a"), await hit("a"), await hit("a"), await hit("a")]).toEqual([
        true,
        true,
        true,
        false,
      ]);
      expect(await hit("b")).toBe(true);
    });

    it("start again when the window has passed", async () => {
      for (let i = 0; i < 4; i += 1) await hit("c");
      expect(await hit("c")).toBe(false);
      await database.query(
        "update ops.rate_limits set window_started_at = now() - interval '61 seconds' where key = 'c'",
      );
      expect(await hit("c")).toBe(true);
    });

    it("forget keys after a day", async () => {
      await hit("old");
      await database.query(
        "update ops.rate_limits set window_started_at = now() - interval '25 hours' where key = 'old'",
      );
      await hit("new");
      expect(await database.query("select key from ops.rate_limits where key = 'old'")).toEqual([]);
    });
  });
});

describe("the seed file", () => {
  const issues = (change: (seed: PortfolioSeed) => unknown) => {
    const result = portfolioSeedSchema.safeParse(change(structuredClone(exampleSeed)));
    return result.success ? [] : result.error.issues.map(({ message }) => message);
  };

  it("accepts the example", () => {
    expect(issues((seed) => seed)).toEqual([]);
  });

  it("refuses targets that do not sum to 100, and says what they sum to", () => {
    expect(issues((seed) => ({ ...seed, targets: { HLDN: "60", KSTL: "39.5" } }))).toEqual([
      "Targets must sum to 100, not 99.5",
    ]);
  });

  it("refuses numbers without quotes", () => {
    expect(issues((seed) => ({ ...seed, targets: { HLDN: 100 } }))[0]).toContain("in quotes");
  });

  it("refuses the same stock twice in one account", () => {
    const line = { symbol: "HLDN", shares: "1", averageCost: "1" };
    const seed = (base: PortfolioSeed) => ({
      ...base,
      accounts: [{ name: "Main", kind: "brokerage", positions: [line, line] }],
    });
    expect(issues(seed)).toEqual(["This symbol appears twice"]);
  });

  it("refuses fields it does not know, so a typo cannot be ignored", () => {
    expect(issues((seed) => ({ ...seed, target: {} }))).toHaveLength(1);
  });
});

describe("the demo database", () => {
  it("runs with the web server's limited rights", async () => {
    const db = await createDemoDatabase();
    const accounts = await withUser(db, DEMO_USER_ID, readAccounts);
    expect(accounts).toHaveLength(3);
    await expect(db.execute(sql`select * from app.accounts`)).rejects.toMatchObject({
      cause: { code: "42501" },
    });
  }, 60_000);

  it("uses the same migrations as a real one", () => {
    const generated = readFileSync(join(import.meta.dirname, "../src/migrations.generated.ts"), "utf8");
    expect(generated, "Run npm run db:generate").toBe(renderMigrations());
    expect(readdirSync(join(import.meta.dirname, "../migrations"))).toContain("0000_schema.sql");
  });
});

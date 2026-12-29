/** Loads seed/portfolio.local.json, or the file you name, into your account. Prints counts, never holdings. */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { type Connection, connect } from "../src/index";
import { applySeed, type PortfolioSeed, portfolioSeedSchema } from "../src/seed/index";
import { ROOT, readSettings, runScript } from "./settings";

const DEFAULT_FILE = "seed/portfolio.local.json";

function readSeed(file: string): PortfolioSeed {
  const location = path.resolve(ROOT, file);
  if (!existsSync(location)) {
    throw new Error(`There is no ${file}. Copy seed/portfolio.example.json and put your own numbers in it.`);
  }
  const result = portfolioSeedSchema.safeParse(JSON.parse(readFileSync(location, "utf8")));
  if (!result.success) throw new Error(`${file} has mistakes:\n${z.prettifyError(result.error)}`);
  return result.data;
}

async function findOwner({ db }: Connection, email: string): Promise<string> {
  const [owner] = await db.execute<{ id: string }>(
    sql`select id from auth.users where lower(email) = ${email}`,
  );
  if (!owner) throw new Error("You have no account yet. Run npm run db:setup first.");
  return owner.id;
}

await runScript(async () => {
  const seed = readSeed(process.argv[2] ?? DEFAULT_FILE);
  const { MIGRATION_DATABASE_URL, DATABASE_CA_CERT, OWNER_EMAIL } = readSettings();
  const admin = connect(MIGRATION_DATABASE_URL, { caCertificate: DATABASE_CA_CERT, maxConnections: 1 });
  try {
    const saved = await applySeed(admin.db, await findOwner(admin, OWNER_EMAIL), seed);
    console.log(`Accounts: ${saved.accounts}. Positions: ${saved.positions}. Targets: ${saved.targets}.`);
    console.log(
      saved.watchlistsAdded > 0
        ? `Watchlists: ${saved.watchlistsAdded} added.`
        : "Watchlists: left as they are, because you already have some.",
    );
  } finally {
    await admin.close();
  }
});

/** Prepares a Supabase project for the app. Safe to run again: it only does what is still missing. */
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { type Connection, connect } from "../src/index";
import { scramVerifier } from "./scram";
import { ROOT, readSettings, runScript, type Settings } from "./settings";

const APP_ROLE = "app_server";

/** Through Supabase's pooler, the user name is the role and the project: app_server.abcdefgh */
function readAppLogin(databaseUrl: string): { password: string } {
  const { username, password } = new URL(databaseUrl);
  const isAppRole = username === APP_ROLE || username.startsWith(`${APP_ROLE}.`);
  if (!isAppRole)
    throw new Error(`The user name in DATABASE_URL must be ${APP_ROLE}, not the administrator.`);
  if (!/^[\w-]{16,}$/.test(password)) {
    throw new Error("The password in DATABASE_URL needs 16 or more letters and digits: openssl rand -hex 24");
  }
  return { password };
}

async function allowAppLogin({ db }: Connection, password: string): Promise<void> {
  const [row] = await db.execute<{ command: string }>(
    sql`select format('alter role %I login password %L', ${APP_ROLE}::text, ${scramVerifier(password)}::text) as command`,
  );
  if (!row) throw new Error("The app's login could not be prepared");
  await db.execute(sql.raw(row.command));
}

/** Exactly one address may have an account. Changing OWNER_EMAIL and running this again moves it. */
async function allowOwner({ db }: Connection, email: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(sql`delete from private.allowed_emails where email <> ${email}`);
    await tx.execute(
      sql`insert into private.allowed_emails (email) values (${email}) on conflict do nothing`,
    );
  });
}

async function createOwner({ SUPABASE_URL, SUPABASE_SECRET_KEY, OWNER_EMAIL }: Settings): Promise<string> {
  const { auth } = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await auth.admin.createUser({ email: OWNER_EMAIL, email_confirm: true });
  if (!error) return "created";
  if (error.code === "email_exists") return "already there";
  throw new Error(`Supabase did not create your account: ${error.code ?? error.message}`);
}

/** Signs in the way the app will. Returns what the database said when that fails, or null. */
async function findLoginProblem({ DATABASE_URL, DATABASE_CA_CERT }: Settings): Promise<string | null> {
  const app = connect(DATABASE_URL, { caCertificate: DATABASE_CA_CERT, maxConnections: 1 });
  try {
    await app.db.execute(sql`select 1`);
    return null;
  } catch (error) {
    const reason = error instanceof Error && error.cause ? error.cause : error;
    return reason instanceof Error ? reason.message : String(reason);
  } finally {
    await app.close();
  }
}

/** Leaves a login that works alone. Even setting the same password again makes the pooler refuse the app at first. */
async function prepareAppLogin(admin: Connection, settings: Settings, password: string): Promise<void> {
  const [role] = await admin.db.execute<{ canLogin: boolean }>(
    sql`select rolcanlogin as "canLogin" from pg_roles where rolname = ${APP_ROLE}`,
  );
  if (role?.canLogin && (await findLoginProblem(settings)) === null) return;

  await allowAppLogin(admin, password);
  let problem: string | null = null;
  // Supabase's pooler learns a new password from the first try that fails, or within 15 seconds.
  for (const wait of [0, 0, 16_000]) {
    if (wait > 0) console.log("App login: waiting 16 seconds for Supabase to learn the new password");
    await sleep(wait);
    problem = await findLoginProblem(settings);
    if (problem === null) return;
  }
  throw new Error(`The app could not sign in to the database with DATABASE_URL. The answer was: ${problem}`);
}

await runScript(async () => {
  const settings = readSettings();
  const { password } = readAppLogin(settings.DATABASE_URL);
  const admin = connect(settings.MIGRATION_DATABASE_URL, {
    caCertificate: settings.DATABASE_CA_CERT,
    maxConnections: 1,
  });
  try {
    await migrate(admin.db, { migrationsFolder: path.join(ROOT, "packages/db/migrations") });
    console.log("Tables: up to date");
    await prepareAppLogin(admin, settings, password);
    console.log("App login: works");
    await allowOwner(admin, settings.OWNER_EMAIL);
    console.log("Sign-ups: closed to everyone but you");
  } finally {
    await admin.close();
  }
  console.log(`Your account: ${await createOwner(settings)}`);
});

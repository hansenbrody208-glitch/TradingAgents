/** Prepares a Supabase project for the app. Safe to run again: it only does what is still missing. */
import path from "node:path";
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

/** Signs in the way the app will. This is where a mistake in DATABASE_URL shows up. */
async function checkAppLogin({ DATABASE_URL, DATABASE_CA_CERT }: Settings): Promise<void> {
  const app = connect(DATABASE_URL, { caCertificate: DATABASE_CA_CERT, maxConnections: 1 });
  try {
    await app.db.execute(sql`select 1`);
  } catch {
    throw new Error("The app could not sign in to the database. Check the address in DATABASE_URL.");
  } finally {
    await app.close();
  }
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
    await allowAppLogin(admin, password);
    console.log("App login: ready");
    await allowOwner(admin, settings.OWNER_EMAIL);
    console.log("Sign-ups: closed to everyone but you");
  } finally {
    await admin.close();
  }
  console.log(`Your account: ${await createOwner(settings)}`);
  await checkAppLogin(settings);
  console.log("Connection from the app: works");
});

/**
 * Runs the sign-in tests against a real Supabase on this computer: it starts one with Docker, prepares it with the
 * same scripts as a hosted project, and signs in with codes from its test mailbox. Nothing leaves the computer.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { z } from "zod";
import { emptyMailbox, listEmails, openEmail } from "./mailbox";

const ROOT = path.join(import.meta.dirname, "../../../..");
const SUPABASE = ["--yes", "supabase@3.8.0"];
const NOT_NEEDED = [
  "edge-runtime",
  "imgproxy",
  "logflare",
  "postgres-meta",
  "postgrest",
  "realtime",
  "storage-api",
  "studio",
  "vector",
];

function run(command: string, args: string[], output: "show" | "read" = "show"): string {
  const result = spawnSync(command, args, {
    cwd: ROOT,
    stdio: ["ignore", output === "read" ? "pipe" : "inherit", "inherit"],
    encoding: "utf8",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
  return result.stdout;
}

const stackSchema = z.object({
  API_URL: z.url(),
  DB_URL: z.url(),
  MAILPIT_URL: z.url(),
  PUBLISHABLE_KEY: z.string(),
  SECRET_KEY: z.string(),
});

/**
 * On a new stack, the mailer starts before the server that hands it our email, and sends Supabase's own text until
 * it asks again ten seconds later. That text has no code in it.
 */
async function waitForOurEmail(owner: string, { API_URL, PUBLISHABLE_KEY }: z.infer<typeof stackSchema>) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    await emptyMailbox();
    await fetch(`${API_URL}/auth/v1/otp`, {
      method: "POST",
      headers: { apikey: PUBLISHABLE_KEY, "content-type": "application/json" },
      body: JSON.stringify({ email: owner, create_user: false }),
    });
    // Also the least time Supabase leaves between two emails to one address.
    await sleep(1100);
    const [email] = await listEmails();
    if (email && (await openEmail(email.ID)).code) return;
  }
  throw new Error("Supabase never sent the email in supabase/templates/sign-in.html");
}

process.env.DO_NOT_TRACK = "1";
run("npx", [...SUPABASE, "start", "-x", NOT_NEEDED.join(",")], "read");
const stack = stackSchema.parse(JSON.parse(run("npx", [...SUPABASE, "status", "-o", "json"], "read")));

// The pooler in supabase/config.jsonc. It wants the project's name after the role, and calls this one pooler-dev.
const appDatabase = new URL(stack.DB_URL);
appDatabase.port = "54329";
appDatabase.username = "app_server.pooler-dev";
appDatabase.password = "only-for-local-tests";

// Every setting is given here, so nothing from .env.local or .env.setup can point these tests at a real project.
Object.assign(process.env, {
  E2E_LIVE: "1",
  APP_MODE: "",
  SUPABASE_URL: stack.API_URL,
  SUPABASE_PUBLISHABLE_KEY: stack.PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY: stack.SECRET_KEY,
  DATABASE_URL: appDatabase.href,
  DATABASE_CA_CERT: "",
  MIGRATION_DATABASE_URL: stack.DB_URL,
  OWNER_EMAIL: "Owner@Example.com",
  SITE_URL: "http://localhost:3000",
  APP_SECRET: randomBytes(32).toString("hex"),
  MAILPIT_URL: stack.MAILPIT_URL,
});

run("npm", ["run", "db:setup"]);
run("npm", ["run", "db:seed", "--", "seed/portfolio.example.json"]);
await waitForOurEmail("owner@example.com", stack);
run("npm", ["run", "e2e", "--", ...process.argv.slice(2)]);

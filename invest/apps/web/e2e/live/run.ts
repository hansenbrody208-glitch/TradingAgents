/**
 * Runs the sign-in tests against a real Supabase on this computer: it starts one with Docker, prepares it with the
 * same scripts as a hosted project, and signs in with codes from its test mailbox. Nothing leaves the computer.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { z } from "zod";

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
  "supavisor",
  "vector",
];

function run(
  command: string,
  args: string[],
  env: Record<string, string> = {},
  output: "show" | "read" = "show",
) {
  const result = spawnSync(command, args, {
    cwd: ROOT,
    env: { DO_NOT_TRACK: "1", ...process.env, ...env },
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

run("npx", [...SUPABASE, "start", "-x", NOT_NEEDED.join(",")], {}, "read");
const stack = stackSchema.parse(JSON.parse(run("npx", [...SUPABASE, "status", "-o", "json"], {}, "read")));

const appDatabase = new URL(stack.DB_URL);
appDatabase.username = "app_server";
appDatabase.password = randomBytes(24).toString("hex");

// Every setting is given here, so nothing from .env.local or .env.setup can point these tests at a real project.
const env = {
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
};

run("npm", ["run", "db:setup"], env);
run("npm", ["run", "db:seed", "--", "seed/portfolio.example.json"], env);
run("npm", ["run", "e2e", "--", ...process.argv.slice(2)], env);

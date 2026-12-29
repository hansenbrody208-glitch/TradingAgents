import { existsSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

export const ROOT = path.join(import.meta.dirname, "../../..");

const postgresUrl = z.url({ protocol: /^postgres(ql)?$/ });

const settingsSchema = z.object({
  MIGRATION_DATABASE_URL: postgresUrl,
  DATABASE_URL: postgresUrl,
  DATABASE_CA_CERT: z.string().min(1).optional(),
  OWNER_EMAIL: z.email().toLowerCase(),
  SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  SUPABASE_SECRET_KEY: z.string().min(1),
});

export type Settings = z.infer<typeof settingsSchema>;

/** Reads the app's settings and the administrator ones. A variable that is already set wins over the files. */
export function readSettings(): Settings {
  for (const file of ["apps/web/.env.local", ".env.setup"]) {
    const location = path.join(ROOT, file);
    if (existsSync(location)) process.loadEnvFile(location);
  }
  const given = Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== ""));
  const result = settingsSchema.safeParse(given);
  if (result.success) return result.data;
  // Names only. The values are secrets.
  const names = [...new Set(result.error.issues.map(({ path: [name] }) => String(name)))];
  throw new Error(
    `Missing or not valid: ${names.join(", ")}. They belong in apps/web/.env.local and .env.setup.`,
  );
}

/** Runs a script, and prints the reason instead of a stack trace when it fails. */
export async function runScript(main: () => Promise<void>): Promise<void> {
  try {
    await main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}

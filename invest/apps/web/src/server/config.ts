import { z } from "zod";

/** Everything the app needs to run on real data. README.md says where each value comes from. */
const liveSettings = z.object({
  SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  OWNER_EMAIL: z.email().toLowerCase(),
  SITE_URL: z.url({ protocol: /^https?$/ }).transform((url) => new URL(url).origin),
  APP_SECRET: z.string().min(32),
  DATABASE_CA_CERT: z.string().min(1).optional(),
});

export type LiveSettings = z.infer<typeof liveSettings>;
export type Config = { readonly mode: "demo" } | { readonly mode: "live"; readonly settings: LiveSettings };

type Variables = Readonly<Record<string, string | undefined>>;

/**
 * Demo mode runs only when nothing has been set up, or when APP_MODE=demo asks for it. A half-finished setup is
 * an error: showing invented prices to someone who expects their own would be the worst way to fail.
 */
export function parseConfig(variables: Variables): Config {
  if (variables.APP_MODE === "demo") return { mode: "demo" };

  // A line left blank in .env.local counts as not set.
  const given = Object.fromEntries(
    Object.keys(liveSettings.shape).flatMap((name) => (variables[name] ? [[name, variables[name]]] : [])),
  );
  if (Object.keys(given).length === 0) return { mode: "demo" };

  const result = liveSettings.safeParse(given);
  if (result.success) return { mode: "live", settings: result.data };

  // Names only. The values are secrets.
  const names = [...new Set(result.error.issues.map(({ path }) => String(path[0])))];
  const missing = names.filter((name) => !(name in given));
  const invalid = names.filter((name) => name in given);
  throw new Error(
    [
      "The setup is not finished.",
      missing.length > 0 ? `Missing: ${missing.join(", ")}.` : "",
      invalid.length > 0 ? `Not valid: ${invalid.join(", ")}.` : "",
      "Fix them in .env.local, or remove them all to use Demo mode.",
    ]
      .filter(Boolean)
      .join(" "),
  );
}

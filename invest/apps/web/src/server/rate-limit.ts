import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { hitRateLimit } from "@invest/db";
import { headers } from "next/headers";
import { getDatabase } from "./database";
import { getConfig } from "./env";

const HOUR = 3600;

const LIMITS = {
  // Supabase refuses a second email to the same address within a minute. This gets there first, with a better answer.
  "code-request-again": { limit: 1, windowSeconds: 65 },
  "code-request-address": { limit: 10, windowSeconds: HOUR },
  "code-request-email": { limit: 5, windowSeconds: HOUR },
  "code-check-address": { limit: 20, windowSeconds: HOUR },
  "code-check-email": { limit: 10, windowSeconds: HOUR },
  api: { limit: 120, windowSeconds: 60 },
} as const;

const demoSecret = randomBytes(32);

/** Counts one attempt. Emails and IP addresses are hashed before they reach the database. */
export async function withinLimit(name: keyof typeof LIMITS, who: string): Promise<boolean> {
  const config = getConfig();
  const secret = config.mode === "live" ? config.settings.APP_SECRET : demoSecret;
  const hash = createHmac("sha256", secret).update(`${name}\n${who}`).digest("base64url");
  return hitRateLimit(await getDatabase(), { key: `${name}:${hash}`, ...LIMITS[name] });
}

/**
 * The hosting platform sets this header. Someone running the server with no proxy in front could be sent a false
 * one, so sign-in is also limited by email address.
 */
export async function clientAddress(): Promise<string> {
  const forwarded = (await headers()).get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "unknown";
}

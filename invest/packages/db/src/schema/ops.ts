import { sql } from "drizzle-orm";
import { index, integer, pgSchema, text, timestamp } from "drizzle-orm/pg-core";
import { holds } from "./shared";

/** Used by the server itself. Signed-in users have no access, and neither does the app's own login role. */
export const ops = pgSchema("ops");

/** Written only through `ops.hit_rate_limit`. Keys are hashed, so no email or IP address is stored. */
export const rateLimits = ops
  .table(
    "rate_limits",
    {
      key: text("key").primaryKey(),
      windowStartedAt: timestamp("window_started_at", { withTimezone: true }).notNull(),
      hits: integer("hits").notNull(),
    },
    (table) => [index("rate_limits_window_started_at_idx").on(table.windowStartedAt)],
  )
  .enableRLS();

export const privateSchema = pgSchema("private");

/** The only addresses that can have an account. A trigger on auth.users enforces it. */
export const allowedEmails = privateSchema
  .table("allowed_emails", { email: text("email").primaryKey() }, (table) => [
    holds("allowed_emails_lowercase", sql`${table.email} = lower(${table.email})`),
  ])
  .enableRLS();

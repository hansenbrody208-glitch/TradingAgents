import { sql } from "drizzle-orm";
import { hideValues } from "./errors";
import type { Database } from "./session";

export interface RateLimit {
  /** Hashed by the caller. It never holds an email or an IP address. */
  readonly key: string;
  readonly limit: number;
  readonly windowSeconds: number;
}

/** Counts one attempt. False means the caller has had enough for now. */
export function hitRateLimit(db: Database, { key, limit, windowSeconds }: RateLimit): Promise<boolean> {
  return hideValues(async () => {
    const [row] = await db
      .select({
        allowed: sql<boolean>`ops.hit_rate_limit(${key}, ${limit}, make_interval(secs => ${windowSeconds}))`,
      })
      .from(sql`(select 1) as one`);
    return row?.allowed ?? false;
  });
}

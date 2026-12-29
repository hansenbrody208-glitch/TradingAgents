import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";

export interface Connection {
  readonly db: PostgresJsDatabase<Record<string, never>>;
  close(): Promise<void>;
}

export interface ConnectOptions {
  /** The certificate Supabase offers for download, in PEM form. With it, the server's identity is checked. */
  readonly caCertificate?: string | undefined;
  readonly maxConnections?: number;
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function connect(url: string, { caCertificate, maxConnections = 5 }: ConnectOptions = {}): Connection {
  const isLocal = LOCAL_HOSTS.has(new URL(url).hostname);
  const client = postgres(url, {
    max: maxConnections,
    // Supabase's transaction pooler gives each transaction a different server connection, which would not know
    // a statement prepared on another one.
    prepare: false,
    // Without this, the driver opens a second connection to look up our enum types while a transaction waits.
    // When the pooler has none to spare, nobody can finish. Enums are read as text either way.
    fetch_types: false,
    connect_timeout: 10,
    idle_timeout: 30,
    ssl: caCertificate ? { ca: caCertificate, rejectUnauthorized: true } : isLocal ? false : "require",
    // Notices can quote row values.
    onnotice: () => {},
  });
  return { db: drizzle(client), close: () => client.end({ timeout: 5 }) };
}

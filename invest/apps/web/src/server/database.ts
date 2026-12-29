import "server-only";
import { connect, type Database } from "@invest/db";
import { getConfig } from "./env";

// Kept on globalThis so a code change in development does not open a second pool or reset the demo.
const cache = globalThis as { investDatabase?: Promise<Database> | undefined };

async function open(): Promise<Database> {
  const config = getConfig();
  if (config.mode === "demo") {
    const { createDemoDatabase } = await import("@invest/db/demo");
    return createDemoDatabase();
  }
  const { DATABASE_URL, DATABASE_CA_CERT } = config.settings;
  return connect(DATABASE_URL, { caCertificate: DATABASE_CA_CERT }).db;
}

export function getDatabase(): Promise<Database> {
  cache.investDatabase ??= open().catch((error: unknown) => {
    // Let the next request try again.
    cache.investDatabase = undefined;
    throw error;
  });
  return cache.investDatabase;
}

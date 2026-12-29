import "server-only";
import { getDatabase } from "./database";
import { getConfig } from "./env";

/** Checks the setup before the first visit. */
export async function start(): Promise<void> {
  let mode: ReturnType<typeof getConfig>["mode"];
  try {
    ({ mode } = getConfig());
  } catch (error) {
    // Thrown from here, it would leave a server running that answers every request with an error.
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
  console.log(`Starting in ${mode} mode`);
  if (mode === "demo") await getDatabase();
}

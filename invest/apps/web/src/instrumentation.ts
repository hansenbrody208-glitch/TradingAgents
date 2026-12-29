/** Runs once when the server starts, so a setup mistake shows up then and not on the first visit. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { getConfig } = await import("@/server/env");
  const { mode } = getConfig();
  console.log(`Starting in ${mode} mode`);
  if (mode === "demo") {
    const { getDatabase } = await import("@/server/database");
    await getDatabase();
  }
}

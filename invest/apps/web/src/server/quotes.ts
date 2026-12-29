import "server-only";
import type { RealStatus } from "@invest/core";
import { createMemoryStore, type QuoteReading, resolveQuotes } from "@invest/providers";
import { createSimulatedProvider } from "@invest/providers/simulated";
import { getConfig } from "./env";

const simulatedMarket = createSimulatedProvider();
const simulatedStore = createMemoryStore<"SIMULATED">();
const realStore = createMemoryStore<RealStatus>();

/**
 * The two modes never mix. The live branch is typed to real providers, so the simulated market cannot be passed
 * to it. Price providers arrive in Phase 2; until then live prices are honestly missing.
 */
export function getQuotes(symbols: readonly string[]): Promise<ReadonlyMap<string, QuoteReading>> {
  if (getConfig().mode === "demo") return resolveQuotes(simulatedMarket, simulatedStore, symbols);
  return resolveQuotes<RealStatus>(null, realStore, symbols);
}

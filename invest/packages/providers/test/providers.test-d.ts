import type { DataStatus } from "@invest/core";
import { describe, expectTypeOf, it } from "vitest";
import type { Quote, QuoteProvider } from "../src/index";
import { createSimulatedProvider } from "../src/simulated/index";

declare const simulatedQuote: Quote<"SIMULATED">;
declare const anyQuote: Quote<DataStatus>;

describe("a real provider", () => {
  it("cannot return simulated prices", () => {
    const honest: QuoteProvider = { source: "tiingo", name: "Tiingo", getQuotes: async () => new Map() };
    const cheating: QuoteProvider = {
      source: "tiingo",
      name: "Tiingo",
      // @ts-expect-error a simulated price from a real provider
      getQuotes: async () => new Map([["AAA", simulatedQuote]]),
    };
    const careless: QuoteProvider = {
      source: "tiingo",
      name: "Tiingo",
      // @ts-expect-error a price that might be simulated
      getQuotes: async () => new Map([["AAA", anyQuote]]),
    };
    expectTypeOf([honest, cheating, careless]).toBeArray();
  });

  it("cannot be the simulated one", () => {
    // @ts-expect-error Demo mode's provider in live code
    const live: QuoteProvider = createSimulatedProvider();
    expectTypeOf(live).toBeObject();
  });
});

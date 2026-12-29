import { describe, expect, it } from "vitest";
import { watchlistsView } from "@/lib/views";

const label = {
  status: "EOD",
  currency: "USD",
  source: "tiingo",
  asOf: "2026-12-28T21:00:00.000Z",
  fetchedAt: "2026-12-28T22:00:00.000Z",
  freshUntil: null,
};
const missing = { status: "NOT_AVAILABLE", reason: "No price" };

const viewWith = (price: unknown) => ({
  loadedAt: "2026-12-28T22:00:00.000Z",
  lists: [
    {
      id: "a",
      name: "List",
      items: [{ symbol: "AAA", name: null, price, dayChange: { amount: missing, ratio: missing } }],
    },
  ],
});
const isAccepted = (price: unknown) => watchlistsView.safeParse(viewWith(price)).success;

describe("numbers arriving in the browser", () => {
  it("are accepted with a label, or as missing with a reason", () => {
    expect(isAccepted({ value: "12.50", label })).toBe(true);
    expect(isAccepted(missing)).toBe(true);
  });

  it.each([
    ["no label", { value: "12.50" }],
    ["an unknown status", { value: "12.50", label: { ...label, status: "FRESH" } }],
    ["a stale status and no reason", { value: "12.50", label: { ...label, status: "STALE" } }],
    ["a delay and no minutes", { value: "12.50", label: { ...label, status: "DELAYED" } }],
    ["a floating-point value", { value: 12.5, label }],
    ["text that is not a number", { value: "NaN", label }],
    ["nothing at all", null],
    ["missing with no reason", { status: "NOT_AVAILABLE", reason: "" }],
  ])("are refused with %s", (_case, price) => {
    expect(isAccepted(price)).toBe(false);
  });
});

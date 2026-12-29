import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  combineLabels,
  DATA_STATUSES,
  type DataStatus,
  isAvailable,
  isNonEmpty,
  type Label,
  type LabelInput,
  labelAt,
  labelSchema,
  mapReading,
  notAvailable,
  rank,
  readingSchema,
  weakestInputs,
} from "../src/index";

const NOON = Date.parse("2026-12-28T17:00:00.000Z");
const at = (offsetMinutes: number) => new Date(NOON + offsetMinutes * 60_000).toISOString();

function label(status: DataStatus, overrides: Partial<Label> = {}): Label {
  const base = {
    currency: "USD",
    source: "finnhub",
    asOf: at(0),
    fetchedAt: at(0),
    freshUntil: null,
    ...overrides,
  } as const;
  if (status === "DELAYED") return { ...base, status, delayMinutes: 15 };
  if (status === "STALE") return { ...base, status, staleReason: "Not refreshed in time" };
  return { ...base, status };
}

const combine = (...inputs: [string, Label][]): Label => {
  const list: LabelInput[] = inputs.map(([key, inputLabel]) => ({ key, label: inputLabel }));
  if (!isNonEmpty(list)) throw new Error("needs an input");
  return combineLabels(list, "USD");
};

describe("a total takes the weakest status of its inputs", () => {
  it("names the one holding that is stale", () => {
    const total = combine(["AAA", label("LIVE")], ["BBB", label("STALE")], ["CCC", label("EOD")]);
    expect(total).toMatchObject({ status: "STALE", staleReason: "Out of date: BBB", source: "calculated" });
  });

  it("counts the rest when many are stale", () => {
    const stale = label("STALE");
    const total = combine(["A", stale], ["B", stale], ["C", stale], ["D", stale], ["E", stale]);
    expect(total).toMatchObject({ staleReason: "Out of date: A, B, C and 2 more" });
  });

  it("does not let a manual price hide a stale one", () => {
    expect(combine(["MANUALLY", label("MANUAL")], ["LATE", label("STALE")]).status).toBe("STALE");
  });

  it("keeps the longest delay", () => {
    const quick = { ...label("DELAYED"), delayMinutes: 5 } as Label;
    expect(combine(["A", quick], ["B", label("DELAYED")])).toMatchObject({ delayMinutes: 15 });
  });

  it("is as old as the oldest input that set its status", () => {
    const total = combine(
      ["A", label("EOD", { asOf: at(-60), fetchedAt: at(-50) })],
      ["B", label("EOD", { asOf: at(-90), fetchedAt: at(-10) })],
      ["C", label("LIVE", { asOf: at(-500), fetchedAt: at(-500) })],
    );
    expect(total).toMatchObject({ status: "EOD", asOf: at(-90), fetchedAt: at(-50) });
  });

  it("is never stronger than any input, in any order", () => {
    const statuses = fc.array(fc.constantFrom(...DATA_STATUSES), { minLength: 1, maxLength: 12 });
    fc.assert(
      fc.property(statuses, (list) => {
        const inputs = list.map((status, index) => ({ key: `T${index}`, label: label(status) }));
        const reversed = inputs.toReversed();
        if (!isNonEmpty(inputs) || !isNonEmpty(reversed)) return;
        const total = combineLabels(inputs, "USD");
        for (const input of inputs)
          expect(rank(total.status)).toBeGreaterThanOrEqual(rank(input.label.status));
        expect(list).toContain(total.status);
        expect(combineLabels(reversed, "USD").status).toBe(total.status);
        expect(weakestInputs(inputs).every((input) => input.label.status === total.status)).toBe(true);
      }),
    );
  });
});

describe("labels age", () => {
  const live = label("LIVE", { freshUntil: at(2) });

  it("turn stale only after their deadline", () => {
    expect(labelAt(live, NOON + 2 * 60_000)).toBe(live);
    expect(labelAt(live, NOON + 2 * 60_000 + 1)).toMatchObject({
      status: "STALE",
      staleReason: "Not refreshed in time",
      asOf: live.asOf,
    });
  });

  it("never expire without a deadline", () => {
    const manual = label("MANUAL");
    expect(labelAt(manual, NOON + 10 * 365 * 86_400_000)).toBe(manual);
  });

  it("pass their age on to a total", () => {
    const total = combine(["AAA", live], ["BBB", label("LIVE", { freshUntil: at(30) })]);
    expect(labelAt(total, NOON).status).toBe("LIVE");
    expect(labelAt(total, NOON + 5 * 60_000)).toMatchObject({
      status: "STALE",
      staleReason: "Out of date: AAA",
    });
    expect(labelAt(total, NOON + 31 * 60_000)).toMatchObject({ staleReason: "Out of date: AAA, BBB" });
  });

  it("never turn simulated data into anything else", () => {
    const simulated = label("SIMULATED", { source: "simulated", freshUntil: at(1) });
    expect(labelAt(simulated, NOON + 60 * 60_000).status).toBe("SIMULATED");
  });

  it("never get stronger with time", () => {
    const arbitrary = fc.record({
      status: fc.constantFrom(...DATA_STATUSES),
      deadline: fc.option(fc.integer({ min: -100, max: 100 })),
    });
    fc.assert(
      fc.property(
        fc.array(arbitrary, { minLength: 1, maxLength: 8 }),
        fc.nat(200),
        fc.nat(200),
        (list, a, b) => {
          const inputs = list.map(({ status, deadline }, index) => ({
            key: `T${index}`,
            label: label(status, { freshUntil: deadline === null ? null : at(deadline) }),
          }));
          if (!isNonEmpty(inputs)) return;
          const total = combineLabels(inputs, "USD");
          const [first, second] = [Math.min(a, b), Math.max(a, b)].map((m) =>
            labelAt(total, NOON + m * 60_000),
          );
          expect(rank(second?.status ?? "LIVE")).toBeGreaterThanOrEqual(rank(first?.status ?? "SIMULATED"));
        },
      ),
    );
  });
});

describe("readings", () => {
  it("keep the label when the value changes", () => {
    const reading = { value: "2", label: label("EOD") };
    expect(mapReading(reading, (value) => `${value}.00`)).toEqual({ value: "2.00", label: reading.label });
  });

  it("stay missing when they are missing", () => {
    const missing = notAvailable("No provider covers it");
    expect(mapReading(missing, () => "0")).toBe(missing);
    expect(isAvailable(missing)).toBe(false);
  });

  it("survive a trip through JSON", () => {
    const schema = readingSchema(z.string());
    const total = { value: "12.50", label: combine(["A", label("STALE")], ["B", label("DELAYED")]) };
    expect(schema.parse(JSON.parse(JSON.stringify(total)))).toEqual(total);
    expect(schema.parse({ status: "NOT_AVAILABLE", reason: "No data" })).toEqual(notAvailable("No data"));
  });

  it.each([
    ["no label", { value: "12.50" }],
    ["an unknown status", { value: "12.50", label: { ...label("LIVE"), status: "FRESH" } }],
    ["a delay with no minutes", { value: "12.50", label: { ...label("LIVE"), status: "DELAYED" } }],
    ["staleness with no reason", { value: "12.50", label: { ...label("LIVE"), status: "STALE" } }],
    ["no timestamp", { value: "12.50", label: { ...label("LIVE"), asOf: undefined } }],
    ["no reason for being missing", { status: "NOT_AVAILABLE" }],
  ])("are rejected with %s", (_name, damaged) => {
    expect(readingSchema(z.string()).safeParse(damaged).success).toBe(false);
  });

  it("reject a label with a source we do not know", () => {
    expect(labelSchema.safeParse({ ...label("LIVE"), source: "yahoo" }).success).toBe(false);
  });
});

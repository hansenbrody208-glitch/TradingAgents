import { describe, expectTypeOf, it } from "vitest";
import {
  dec,
  type Label,
  type Labeled,
  type LabelOf,
  labelQuote,
  type NotAvailable,
  type Reading,
  type RealStatus,
} from "../src/index";

declare const eod: LabelOf<"EOD">;
declare const simulated: LabelOf<"SIMULATED">;
declare const anyLabel: Label;

describe("a number cannot lose its label", () => {
  it("does not compile without one", () => {
    const good: Labeled<string> = { value: "12.50", label: eod };
    // @ts-expect-error a value with no label
    const bare: Labeled<string> = { value: "12.50" };
    // @ts-expect-error a plain string is not a reading
    const text: Reading<string> = "12.50";
    // @ts-expect-error a missing value must say why
    const missing: NotAvailable = { status: "NOT_AVAILABLE" };
    expectTypeOf([good, bare, text, missing]).toBeArray();
  });

  it("cannot be read before checking that it exists", () => {
    const read = (reading: Reading<string>) => {
      // @ts-expect-error the reading may be missing
      return reading.value;
    };
    expectTypeOf(read).toBeFunction();
  });

  it("must explain a delay and a stale value", () => {
    const base = { currency: "USD", source: "tiingo", asOf: "", fetchedAt: "", freshUntil: null } as const;
    // @ts-expect-error a delay needs its minutes
    const delayed: Label = { ...base, status: "DELAYED" };
    // @ts-expect-error staleness needs its reason
    const stale: Label = { ...base, status: "STALE" };
    expectTypeOf([delayed, stale]).toBeArray();
  });
});

describe("live code cannot produce simulated data", () => {
  it("refuses a simulated label where a real one is required", () => {
    const real: Labeled<string, RealStatus> = { value: "1", label: eod };
    // @ts-expect-error simulated data in live code
    const fake: Labeled<string, RealStatus> = { value: "1", label: simulated };
    // @ts-expect-error a label that might be simulated is not good enough
    const unsure: Labeled<string, RealStatus> = { value: "1", label: anyLabel };
    expectTypeOf([real, fake, unsure]).toBeArray();
  });

  it("types quote labels as real", () => {
    expectTypeOf(labelQuote).returns.toExtend<LabelOf<RealStatus>>();
  });
});

describe("money cannot start as a floating-point number", () => {
  it("refuses number", () => {
    // @ts-expect-error 0.1 is already imprecise
    expectTypeOf(dec(0.1)).toBeObject();
  });
});

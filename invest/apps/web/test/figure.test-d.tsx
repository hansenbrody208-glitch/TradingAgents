import type { Label } from "@invest/core";
import { describe, expectTypeOf, it } from "vitest";
import { Money, Price } from "@/components/ui/figure";

declare const label: Label;

describe("a number cannot be drawn without its status", () => {
  it("refuses a price that is only a price", () => {
    const good = <Price reading={{ value: "12.50", label }} />;
    const missing = <Price reading={{ status: "NOT_AVAILABLE", reason: "No price" }} />;
    // @ts-expect-error text with no status
    const text = <Price reading="12.50" />;
    // @ts-expect-error a number with no status
    const number = <Price reading={12.5} />;
    // @ts-expect-error a value whose label was dropped
    const bare = <Price reading={{ value: "12.50" }} />;
    // @ts-expect-error a label with no status
    const unlabeled = <Money reading={{ value: "12.50", label: { source: "tiingo", currency: "USD" } }} />;
    expectTypeOf([good, missing, text, number, bare, unlabeled]).toBeArray();
  });
});

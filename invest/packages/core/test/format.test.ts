import { describe, expect, it } from "vitest";
import {
  dec,
  formatDateTime,
  formatDay,
  formatMoney,
  formatMonthDay,
  formatPercent,
  formatPrice,
  formatQuantity,
  formatTime,
  formatWeekdayDay,
  formatWeekdayTime,
  formatWeight,
  sum,
  toText,
} from "../src/index";

describe("decimal math", () => {
  it("adds money exactly", () => {
    expect(toText(sum(["0.1", "0.2"].map(dec)))).toBe("0.3");
    expect(toText(dec("1234567.891").times("0.000001"))).toBe("1.234567891");
  });

  it("never writes scientific notation", () => {
    expect(toText(dec("0.000000001").times("0.001"))).toBe("0.000000000001");
    expect(toText(dec("10").pow(30))).toBe(`1${"0".repeat(30)}`);
  });

  it.each(["", " 1", "1e5", "0x10", "NaN", "Infinity", "1,000", "$5", ".5", "5."])("refuses %j", (text) => {
    expect(() => dec(text)).toThrow(RangeError);
  });
});

describe("formatting", () => {
  it("writes money", () => {
    expect(formatMoney("1234567.891", "USD")).toBe("$1,234,567.89");
    expect(formatMoney("-1234.5", "USD")).toBe("\u2212$1,234.50");
    expect(formatMoney("12.3", "USD", { signed: true })).toBe("+$12.30");
    expect(formatMoney("0", "USD", { signed: true })).toBe("$0.00");
    expect(formatMoney("45000", "TWD")).toBe("NT$45,000.00");
  });

  it("does not show a minus sign on an amount that rounds to zero", () => {
    expect(formatMoney("-0.001", "USD")).toBe("$0.00");
    expect(formatPercent("-0.00001")).toBe("0.00%");
  });

  it("reads digits a floating-point number would lose", () => {
    expect(formatMoney("9007199254740993.01", "USD")).toBe("$9,007,199,254,740,993.01");
  });

  it("gives prices under a dollar four decimals", () => {
    expect(formatPrice("0.1375", "USD")).toBe("$0.1375");
    expect(formatPrice("1.1375", "USD")).toBe("$1.14");
  });

  it("writes percentages from ratios", () => {
    expect(formatPercent("0.01234")).toBe("1.23%");
    expect(formatPercent("-0.01234", { signed: true })).toBe("\u22121.23%");
    expect(formatPercent("0.12", { digits: 0 })).toBe("12%");
  });

  it("keeps every digit of a fractional share", () => {
    expect(formatQuantity("1234.123456")).toBe("1,234.123456");
    expect(formatQuantity("10.000000")).toBe("10");
  });

  it("shows Pacific time, in winter and in summer", () => {
    expect(formatDateTime("2026-12-28T21:00:00.000Z")).toBe("Dec 28, 1:00 PM PT");
    expect(formatTime("2026-07-01T20:00:00.000Z")).toBe("1:00 PM PT");
    expect(formatWeekdayTime("2026-12-28T14:30:00.000Z")).toBe("Mon 6:30 AM PT");
  });

  it("does not shift a calendar day", () => {
    expect(formatDay("2026-12-28")).toBe("Dec 28, 2026");
    expect(formatMonthDay("2026-12-28")).toBe("Dec 28");
    expect(formatWeekdayDay("2026-12-28")).toBe("Mon, Dec 28");
  });
});

describe("weights", () => {
  it("shows one decimal", () => {
    expect(formatWeight("0.26049")).toBe("26.0%");
    expect(formatWeight("0.0005")).toBe("0.1%");
    expect(formatWeight("0")).toBe("0.0%");
  });

  it("never rounds a holding that is worth something down to nothing", () => {
    expect(formatWeight("0.00049")).toBe("<0.1%");
    expect(formatWeight("0.000000001")).toBe("<0.1%");
  });
});

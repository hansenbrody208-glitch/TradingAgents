import { instantAt, MARKET_ZONE } from "@invest/core";
import { describe, expect, it } from "vitest";
import { describeMarket } from "@/lib/market-status";

const at = (date: string, time: string) => {
  const line = describeMarket(instantAt(date, time, MARKET_ZONE));
  return `${line.text} ${line.time}`;
};

describe("the line about the market, in Pacific time", () => {
  it.each([
    ["regular hours", "2026-12-29", "12:00", "Market open until 1:00 PM PT"],
    ["an early close", "2026-12-24", "12:00", "Market open until 10:00 AM PT"],
    ["before the open", "2026-12-29", "08:00", "Pre-market, opens 6:30 AM PT"],
    ["after the close", "2026-12-29", "17:00", "After hours until 5:00 PM PT"],
    ["the pause before overnight", "2026-12-29", "20:30", "Market closed, opens Wed 6:30 AM PT"],
    ["overnight", "2026-12-29", "22:00", "Overnight trading until 1:00 AM PT"],
    ["a weekend", "2027-01-02", "12:00", "Market closed, opens Mon 6:30 AM PT"],
    ["a holiday", "2027-01-01", "12:00", "Market closed, opens Mon 6:30 AM PT"],
  ])("covers %s", (_case, date, time, expected) => {
    expect(at(date, time)).toBe(expected);
  });
});

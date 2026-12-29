import { describe, expect, it } from "vitest";
import { type Feed, instantAt, labelAt, labelQuote, MARKET_ZONE } from "../src/index";

const et = (date: string, time: string) => instantAt(date, time, MARKET_ZONE);
const iso = (date: string, time: string) => new Date(et(date, time)).toISOString();

const quote = (feed: Feed, asOf: number, fetchedAt: number) =>
  labelQuote({ feed, source: "finnhub", currency: "USD", asOf, fetchedAt });

const REALTIME: Feed = { kind: "realtime" };
const DELAYED: Feed = { kind: "delayed", minutes: 15 };
const EOD: Feed = { kind: "eod" };

// Thursday, December 24, 2026 closes at 1 p.m. Friday is Christmas. Monday, December 28 is a full day.

describe("a real-time feed", () => {
  it("is live while the market trades, for two minutes at a time", () => {
    const label = quote(REALTIME, et("2026-12-28", "11:59"), et("2026-12-28", "12:00"));
    expect(label).toMatchObject({ status: "LIVE", freshUntil: iso("2026-12-28", "12:02") });
    expect(labelAt(label, et("2026-12-28", "12:03")).status).toBe("STALE");
  });

  it.each([
    ["before the open", "08:00"],
    ["after the close", "17:30"],
  ])("is live %s when the stock is trading then", (_name, time) => {
    expect(quote(REALTIME, et("2026-12-28", time), et("2026-12-28", time)).status).toBe("LIVE");
  });

  it("shows the last close over a holiday weekend until just after Monday's open", () => {
    const label = quote(REALTIME, et("2026-12-24", "13:00"), et("2026-12-26", "10:00"));
    expect(label).toMatchObject({ status: "EOD", freshUntil: iso("2026-12-28", "09:32") });
    expect(labelAt(label, et("2026-12-28", "09:30")).status).toBe("EOD");
    expect(labelAt(label, et("2026-12-28", "09:33")).status).toBe("STALE");
  });

  it("accepts a closing print that arrives a few minutes late", () => {
    const label = quote(REALTIME, et("2026-12-24", "13:04"), et("2026-12-24", "18:00"));
    expect(label.status).toBe("EOD");
  });

  it("shows the last close for a stock that has not traded yet today", () => {
    const label = quote(REALTIME, et("2026-12-24", "13:00"), et("2026-12-28", "11:00"));
    expect(label).toMatchObject({ status: "EOD", freshUntil: iso("2026-12-28", "11:02") });
  });

  it("is stale when the last trade is older than the last session", () => {
    const label = quote(REALTIME, et("2026-12-22", "15:00"), et("2026-12-28", "11:00"));
    expect(label).toMatchObject({ status: "STALE", staleReason: "No trade in the last session" });
  });

  it("does not pass off an old after-hours price as a close", () => {
    const label = quote(REALTIME, et("2026-12-24", "16:30"), et("2026-12-26", "10:00"));
    expect(label).toMatchObject({
      status: "STALE",
      staleReason: "Extended-hours price from an earlier session",
    });
  });
});

describe("a delayed feed", () => {
  it("says how late it is", () => {
    const label = quote(DELAYED, et("2026-12-28", "11:45"), et("2026-12-28", "12:00"));
    expect(label).toMatchObject({
      status: "DELAYED",
      delayMinutes: 15,
      freshUntil: iso("2026-12-28", "12:02"),
    });
  });

  it("still shows the last close in the first minutes after the open", () => {
    const label = quote(DELAYED, et("2026-12-24", "13:00"), et("2026-12-28", "09:35"));
    expect(label).toMatchObject({ status: "EOD", freshUntil: iso("2026-12-28", "09:47") });
  });
});

describe("an end-of-day feed", () => {
  it("is good until the next close should have been published", () => {
    const label = quote(EOD, et("2026-12-24", "13:00"), et("2026-12-26", "10:00"));
    expect(label).toMatchObject({ status: "EOD", freshUntil: iso("2026-12-28", "19:00") });
    expect(labelAt(label, et("2026-12-28", "18:59")).status).toBe("EOD");
    expect(labelAt(label, et("2026-12-28", "19:01")).status).toBe("STALE");
  });

  it("is stale on arrival when a newer close exists", () => {
    const label = quote(EOD, et("2026-12-23", "16:00"), et("2026-12-26", "10:00"));
    expect(label).toMatchObject({ status: "STALE", staleReason: "A newer close should be out by now" });
  });
});

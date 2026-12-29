import { describe, expect, it } from "vitest";
import {
  addDays,
  dateIn,
  holidaysIn,
  instantAt,
  isEarlyClose,
  isTradingDay,
  lastRegularSession,
  MARKET_ZONE,
  nextRegularSession,
  regularSessionOn,
  sessionAt,
  upcomingClosures,
} from "../src/index";

const et = (date: string, time: string) => instantAt(date, time, MARKET_ZONE);

/**
 * The calendars NYSE Group published on December 22, 2026 (2027 to 2029) and in 2025 (2026).
 * https://www.nyse.com/trade/hours-calendars
 */
const PUBLISHED: Record<number, { closed: string[]; early: string[] }> = {
  2026: {
    closed: [
      "2026-01-01",
      "2026-01-19",
      "2026-02-16",
      "2026-04-03",
      "2026-05-25",
      "2026-06-19",
      "2026-07-03",
      "2026-09-07",
      "2026-11-26",
      "2026-12-25",
    ],
    early: ["2026-11-27", "2026-12-24"],
  },
  2027: {
    closed: [
      "2027-01-01",
      "2027-01-18",
      "2027-02-15",
      "2027-03-26",
      "2027-05-31",
      "2027-06-18",
      "2027-07-05",
      "2027-09-06",
      "2027-11-25",
      "2027-12-24",
    ],
    early: ["2027-11-26"],
  },
  2028: {
    // January 1, 2028 is a Saturday. NYSE does not observe it on the Friday.
    closed: [
      "2028-01-17",
      "2028-02-21",
      "2028-04-14",
      "2028-05-29",
      "2028-06-19",
      "2028-07-04",
      "2028-09-04",
      "2028-11-23",
      "2028-12-25",
    ],
    early: ["2028-07-03", "2028-11-24"],
  },
  2029: {
    closed: [
      "2029-01-01",
      "2029-01-15",
      "2029-02-19",
      "2029-03-30",
      "2029-05-28",
      "2029-06-19",
      "2029-07-04",
      "2029-09-03",
      "2029-11-22",
      "2029-12-25",
    ],
    early: ["2029-07-03", "2029-11-23", "2029-12-24"],
  },
};

function daysOf(year: number): string[] {
  const days: string[] = [];
  for (let day = `${year}-01-01`; day.startsWith(String(year)); day = addDays(day, 1)) days.push(day);
  return days;
}

describe("holidays", () => {
  it.each(Object.entries(PUBLISHED))("match NYSE's published closures for %s", (year, { closed }) => {
    expect([...holidaysIn(Number(year)).keys()].sort()).toEqual(closed);
  });

  it.each(Object.entries(PUBLISHED))("match NYSE's published 1 p.m. closes for %s", (year, { early }) => {
    expect(daysOf(Number(year)).filter(isEarlyClose)).toEqual(early);
  });

  it("know the closures no rule predicts", () => {
    expect(isTradingDay("2025-01-09")).toBe(false);
    expect(isTradingDay("2025-01-08")).toBe(true);
  });

  it("start Juneteenth in 2022", () => {
    expect(isTradingDay("2021-06-18")).toBe(true);
    expect(isTradingDay("2022-06-20")).toBe(false);
  });
});

describe("regular session", () => {
  it("follows daylight saving time in New York", () => {
    // March 8, 2026 is the change to daylight time, so the Friday and Monday opens differ by an hour in UTC.
    expect(new Date(regularSessionOn("2026-03-06")?.opensAt ?? 0).toISOString()).toBe(
      "2026-03-06T14:30:00.000Z",
    );
    expect(new Date(regularSessionOn("2026-03-09")?.opensAt ?? 0).toISOString()).toBe(
      "2026-03-09T13:30:00.000Z",
    );
  });

  it("ends at 1 p.m. on an early close", () => {
    const session = regularSessionOn("2026-12-24");
    expect(session?.isEarlyClose).toBe(true);
    expect(session?.closesAt).toBe(et("2026-12-24", "13:00"));
  });

  it("finds the last close and the next open across a holiday weekend", () => {
    // Friday, December 25, 2026 is a holiday, so the gap runs from Thursday 1 p.m. to Monday 9:30 a.m.
    const saturday = et("2026-12-26", "12:00");
    expect(lastRegularSession(saturday).tradeDate).toBe("2026-12-24");
    expect(nextRegularSession(saturday).tradeDate).toBe("2026-12-28");
  });

  it("does not count a session as finished until it closes", () => {
    expect(lastRegularSession(et("2026-12-28", "15:59")).tradeDate).toBe("2026-12-24");
    expect(lastRegularSession(et("2026-12-28", "16:00")).tradeDate).toBe("2026-12-28");
  });
});

describe("sessionAt", () => {
  it.each([
    ["Monday 3:59 a.m.", "2026-12-28", "03:59", "overnight", "2026-12-28"],
    ["Monday 4:00 a.m.", "2026-12-28", "04:00", "pre", "2026-12-28"],
    ["Monday 9:29 a.m.", "2026-12-28", "09:29", "pre", "2026-12-28"],
    ["Monday 9:30 a.m.", "2026-12-28", "09:30", "regular", "2026-12-28"],
    ["Monday 3:59 p.m.", "2026-12-28", "15:59", "regular", "2026-12-28"],
    ["Monday 4:00 p.m.", "2026-12-28", "16:00", "post", "2026-12-28"],
    ["Monday 9:00 p.m., for Tuesday", "2026-12-28", "21:00", "overnight", "2026-12-29"],
    ["Sunday 9:00 p.m., for Monday", "2026-12-27", "21:00", "overnight", "2026-12-28"],
    ["an early close at 1:00 p.m.", "2026-12-24", "13:00", "post", "2026-12-24"],
    ["the evening of a weekday holiday", "2029-07-04", "21:00", "overnight", "2029-07-05"],
  ])("is open at %s", (_name, date, time, kind, tradeDate) => {
    expect(sessionAt(et(date, time))).toMatchObject({ kind, tradeDate });
  });

  it.each([
    ["the pause between 8 and 9 p.m.", "2026-12-28", "20:30", "2026-12-28", "21:00"],
    ["Friday night", "2026-12-18", "20:00", "2026-12-20", "21:00"],
    ["Saturday", "2026-12-19", "12:00", "2026-12-20", "21:00"],
    [
      "after an early close's 5 p.m. finish, into a holiday weekend",
      "2026-12-24",
      "17:00",
      "2026-12-27",
      "21:00",
    ],
    ["the evening before a weekday holiday", "2029-07-03", "21:30", "2029-07-04", "21:00"],
  ])("is closed during %s", (_name, date, time, nextDate, nextTime) => {
    const session = sessionAt(et(date, time));
    expect(session.kind).toBe("closed");
    if (session.kind === "closed") expect(session.nextSession.startsAt).toBe(et(nextDate, nextTime));
  });

  it("names the holiday", () => {
    expect(sessionAt(et("2026-12-25", "12:00"))).toMatchObject({ kind: "closed", holiday: "Christmas Day" });
    expect(sessionAt(et("2026-12-26", "12:00"))).toMatchObject({ kind: "closed", holiday: null });
  });

  it("has no overnight session before exchanges began offering one", () => {
    expect(sessionAt(et("2026-12-03", "22:00")).kind).toBe("closed");
    expect(sessionAt(et("2026-12-06", "20:59")).kind).toBe("closed");
    expect(sessionAt(et("2026-12-06", "21:00"))).toMatchObject({
      kind: "overnight",
      tradeDate: "2026-12-07",
    });
  });

  it("leaves no gap or overlap in a year", () => {
    let now = et("2027-01-01", "00:00");
    const end = et("2028-01-01", "00:00");
    while (now < end) {
      const session = sessionAt(now);
      const until = session.kind === "closed" ? session.nextSession.startsAt : session.endsAt;
      expect(until).toBeGreaterThan(now);
      now = until;
    }
    expect(dateIn(MARKET_ZONE, now) >= "2027-12-31").toBe(true);
  });
});

describe("upcoming closures", () => {
  it("lists full closures and early closes in order", () => {
    expect(upcomingClosures(et("2026-12-23", "10:00"), 4)).toEqual([
      { date: "2026-12-24", name: "Christmas Eve", isEarlyClose: true },
      { date: "2026-12-25", name: "Christmas Day", isEarlyClose: false },
      { date: "2027-01-01", name: "New Year's Day", isEarlyClose: false },
      { date: "2027-01-18", name: "Martin Luther King, Jr. Day", isEarlyClose: false },
    ]);
  });

  it("includes today", () => {
    expect(upcomingClosures(et("2027-01-01", "12:00"), 1)[0]?.date).toBe("2027-01-01");
  });

  it("leaves out a holiday that falls on a weekend and is not observed", () => {
    // January 1, 2028 is a Saturday.
    expect(upcomingClosures(et("2027-12-31", "12:00"), 1)[0]?.date).toBe("2028-01-17");
  });
});

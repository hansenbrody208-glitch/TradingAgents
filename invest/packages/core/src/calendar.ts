import { addDays, type CalendarDate, dateIn, instantAt, MARKET_ZONE, weekday } from "./time";

/**
 * When US stocks trade. Holidays follow NYSE's rules; test/calendar.test.ts checks them against the
 * calendars NYSE has published, which currently run through 2029.
 */

export type SessionKind = "overnight" | "pre" | "regular" | "post" | "closed";

export interface MarketSession {
  readonly kind: Exclude<SessionKind, "closed">;
  /** The trading day the session counts toward. Overnight trading counts toward the next morning. */
  readonly tradeDate: CalendarDate;
  readonly startsAt: number;
  readonly endsAt: number;
}

export interface MarketClosed {
  readonly kind: "closed";
  /** Set when the market is closed for a named holiday today. */
  readonly holiday: string | null;
  readonly nextSession: MarketSession;
}

export interface RegularSession {
  readonly tradeDate: CalendarDate;
  readonly opensAt: number;
  readonly closesAt: number;
  readonly isEarlyClose: boolean;
}

/** Nasdaq and NYSE Arca began trading 9 p.m. to 4 a.m. ET on Sunday, December 6, 2026. */
const FIRST_OVERNIGHT_TRADE_DATE = "2026-12-07";

/** NYSE has observed Juneteenth since 2022. */
const FIRST_JUNETEENTH = 2022;

/** Closures no rule predicts. */
const SPECIAL_CLOSURES: Readonly<Record<CalendarDate, string>> = {
  "2001-09-11": "September 11 attacks",
  "2001-09-12": "September 11 attacks",
  "2001-09-13": "September 11 attacks",
  "2001-09-14": "September 11 attacks",
  "2004-06-11": "Day of mourning for President Reagan",
  "2007-01-02": "Day of mourning for President Ford",
  "2012-10-29": "Hurricane Sandy",
  "2012-10-30": "Hurricane Sandy",
  "2018-12-05": "Day of mourning for President George H. W. Bush",
  "2025-01-09": "Day of mourning for President Carter",
};

const SUNDAY = 0;
const MONDAY = 1;
const THURSDAY = 4;
const SATURDAY = 6;

const isWeekend = (date: CalendarDate) => weekday(date) === SUNDAY || weekday(date) === SATURDAY;
const ymd = (year: number, month: number, day: number): CalendarDate =>
  `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

function nthWeekday(year: number, month: number, day: number, nth: number): CalendarDate {
  const first = ymd(year, month, 1);
  return addDays(first, ((day - weekday(first) + 7) % 7) + (nth - 1) * 7);
}

function lastWeekday(year: number, month: number, day: number): CalendarDate {
  const last = addDays(month === 12 ? ymd(year + 1, 1, 1) : ymd(year, month + 1, 1), -1);
  return addDays(last, -((weekday(last) - day + 7) % 7));
}

/** Gregorian Easter (the anonymous algorithm). */
function easter(year: number): CalendarDate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  return ymd(year, Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1);
}

/** A holiday on Saturday is observed on Friday, and one on Sunday on Monday. */
function observed(date: CalendarDate): CalendarDate {
  if (weekday(date) === SATURDAY) return addDays(date, -1);
  if (weekday(date) === SUNDAY) return addDays(date, 1);
  return date;
}

function buildHolidays(year: number): Map<CalendarDate, string> {
  const holidays = new Map<CalendarDate, string>();
  // The one exception to the rule above: NYSE does not close on December 31 for a Saturday January 1.
  const newYear = ymd(year, 1, 1);
  if (weekday(newYear) !== SATURDAY) holidays.set(observed(newYear), "New Year's Day");
  holidays.set(nthWeekday(year, 1, MONDAY, 3), "Martin Luther King, Jr. Day");
  holidays.set(nthWeekday(year, 2, MONDAY, 3), "Washington's Birthday");
  holidays.set(addDays(easter(year), -2), "Good Friday");
  holidays.set(lastWeekday(year, 5, MONDAY), "Memorial Day");
  if (year >= FIRST_JUNETEENTH) holidays.set(observed(ymd(year, 6, 19)), "Juneteenth");
  holidays.set(observed(ymd(year, 7, 4)), "Independence Day");
  holidays.set(nthWeekday(year, 9, MONDAY, 1), "Labor Day");
  holidays.set(nthWeekday(year, 11, THURSDAY, 4), "Thanksgiving Day");
  holidays.set(observed(ymd(year, 12, 25)), "Christmas Day");
  for (const [date, name] of Object.entries(SPECIAL_CLOSURES)) {
    if (date.startsWith(`${year}-`)) holidays.set(date, name);
  }
  return holidays;
}

const holidayCache = new Map<number, Map<CalendarDate, string>>();

export function holidaysIn(year: number): ReadonlyMap<CalendarDate, string> {
  let holidays = holidayCache.get(year);
  if (!holidays) {
    holidays = buildHolidays(year);
    holidayCache.set(year, holidays);
  }
  return holidays;
}

export function holidayOn(date: CalendarDate): string | null {
  return holidaysIn(Number(date.slice(0, 4))).get(date) ?? null;
}

export function isTradingDay(date: CalendarDate): boolean {
  return !isWeekend(date) && holidayOn(date) === null;
}

/** 1 p.m. closes: July 3, the day after Thanksgiving, and December 24. */
export function isEarlyClose(date: CalendarDate): boolean {
  if (!isTradingDay(date)) return false;
  const year = Number(date.slice(0, 4));
  if (date === addDays(nthWeekday(year, 11, THURSDAY, 4), 1)) return true;
  // Only when the holiday itself is a weekday. When it moves to a Friday or Monday, nothing closes early.
  const eves: readonly [CalendarDate, CalendarDate][] = [
    [ymd(year, 7, 3), ymd(year, 7, 4)],
    [ymd(year, 12, 24), ymd(year, 12, 25)],
  ];
  return eves.some(([eve, holiday]) => date === eve && !isWeekend(holiday));
}

export function regularSessionOn(date: CalendarDate): RegularSession | null {
  if (!isTradingDay(date)) return null;
  const early = isEarlyClose(date);
  return {
    tradeDate: date,
    opensAt: instantAt(date, "09:30", MARKET_ZONE),
    closesAt: instantAt(date, early ? "13:00" : "16:00", MARKET_ZONE),
    isEarlyClose: early,
  };
}

/** Every session that counts toward one trading day, in order. */
export function sessionsFor(date: CalendarDate): readonly MarketSession[] {
  const regular = regularSessionOn(date);
  if (!regular) return [];
  const preStart = instantAt(date, "04:00", MARKET_ZONE);
  const postEnd = instantAt(date, regular.isEarlyClose ? "17:00" : "20:00", MARKET_ZONE);
  const sessions: MarketSession[] = [
    { kind: "pre", tradeDate: date, startsAt: preStart, endsAt: regular.opensAt },
    { kind: "regular", tradeDate: date, startsAt: regular.opensAt, endsAt: regular.closesAt },
    { kind: "post", tradeDate: date, startsAt: regular.closesAt, endsAt: postEnd },
  ];
  if (date >= FIRST_OVERNIGHT_TRADE_DATE) {
    const startsAt = instantAt(addDays(date, -1), "21:00", MARKET_ZONE);
    sessions.unshift({ kind: "overnight", tradeDate: date, startsAt, endsAt: preStart });
  }
  return sessions;
}

/** Long enough to cross any run of weekends and holidays. */
const SEARCH_DAYS = 15;

export function sessionAt(now: number): MarketSession | MarketClosed {
  const today = dateIn(MARKET_ZONE, now);
  for (let offset = 0; offset <= SEARCH_DAYS; offset += 1) {
    for (const session of sessionsFor(addDays(today, offset))) {
      if (now < session.startsAt) return { kind: "closed", holiday: holidayOn(today), nextSession: session };
      if (now < session.endsAt) return session;
    }
  }
  throw new RangeError(`No trading session within ${SEARCH_DAYS} days of ${new Date(now).toISOString()}`);
}

/** The latest regular session that has already closed. */
export function lastRegularSession(now: number): RegularSession {
  const today = dateIn(MARKET_ZONE, now);
  for (let offset = 0; offset <= SEARCH_DAYS; offset += 1) {
    const session = regularSessionOn(addDays(today, -offset));
    if (session && session.closesAt <= now) return session;
  }
  throw new RangeError(`No regular session in the ${SEARCH_DAYS} days before ${new Date(now).toISOString()}`);
}

/** The first regular session that opens after `now`. */
export function nextRegularSession(now: number): RegularSession {
  const today = dateIn(MARKET_ZONE, now);
  for (let offset = 0; offset <= SEARCH_DAYS; offset += 1) {
    const session = regularSessionOn(addDays(today, offset));
    if (session && session.opensAt > now) return session;
  }
  throw new RangeError(`No regular session in the ${SEARCH_DAYS} days after ${new Date(now).toISOString()}`);
}

export interface Closure {
  readonly date: CalendarDate;
  readonly name: string;
  /** False when the market is shut all day. */
  readonly isEarlyClose: boolean;
}

const EARLY_CLOSE_NAMES: Readonly<Record<string, string>> = {
  "07": "Day before Independence Day",
  "11": "Day after Thanksgiving",
  "12": "Christmas Eve",
};

/** The next weekdays on which the market is shut or closes early, starting today. */
export function upcomingClosures(now: number, count: number): Closure[] {
  const closures: Closure[] = [];
  for (let date = dateIn(MARKET_ZONE, now); closures.length < count; date = addDays(date, 1)) {
    const holiday = isWeekend(date) ? null : holidayOn(date);
    if (holiday !== null) closures.push({ date, name: holiday, isEarlyClose: false });
    else if (isEarlyClose(date)) {
      closures.push({ date, name: EARLY_CLOSE_NAMES[date.slice(5, 7)] ?? "Early close", isEarlyClose: true });
    }
  }
  return closures;
}

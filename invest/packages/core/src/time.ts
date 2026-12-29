/** Market times are US Eastern. Everything on screen is Pacific. Stored instants are UTC. */
export const MARKET_ZONE = "America/New_York";
export const DISPLAY_ZONE = "America/Los_Angeles";

/** A calendar day with no time or zone, such as 2026-12-28. */
export type CalendarDate = string;

const MINUTE = 60_000;
const DAY = 86_400_000;

const partsFormatters = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(zone: string): Intl.DateTimeFormat {
  let formatter = partsFormatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    partsFormatters.set(zone, formatter);
  }
  return formatter;
}

/** What the wall clock in `zone` shows at `instant`, written as if it were UTC. */
function wallClockAsUtc(instant: number, zone: string): number {
  const parts: Record<string, number> = {};
  for (const { type, value } of partsFormatter(zone).formatToParts(instant)) parts[type] = Number(value);
  const { year = 0, month = 1, day = 1, hour = 0, minute = 0, second = 0 } = parts;
  return Date.UTC(year, month - 1, day, hour, minute, second);
}

export function dateIn(zone: string, instant: number): CalendarDate {
  return new Date(wallClockAsUtc(instant, zone)).toISOString().slice(0, 10);
}

/** The instant at which the clock in `zone` reads `time` (HH:MM) on `date`. */
export function instantAt(date: CalendarDate, time: string, zone: string): number {
  const target = Date.parse(`${date}T${time}:00Z`);
  // The first guess can land on the wrong side of a clock change, so correct it once more.
  let guess = target;
  for (let i = 0; i < 2; i += 1) guess += target - wallClockAsUtc(guess, zone);
  return guess;
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

/** 0 is Sunday. */
export function weekday(date: CalendarDate): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function minutes(count: number): number {
  return count * MINUTE;
}

export function toInstant(ms: number): string {
  return new Date(ms).toISOString();
}

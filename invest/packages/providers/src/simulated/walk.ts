import { addDays, type CalendarDate, isTradingDay } from "@invest/core";

/**
 * Invented prices that look like a market. Nothing is stored: each price depends only on the symbol and the
 * time, so every device, test and restart sees the same one. These are floating-point numbers because they are
 * made up. They become exact decimals before anything is calculated from them.
 */

const FIRST_DAY: CalendarDate = "2026-01-02";
/** Each day a price gives back 1% of its distance from its anchor, so it cannot wander off for good. */
const PULL = 0.99;
const NODE_MINUTES = 10;

/** FNV-1a with a final mix, so "HLDN|2026-12-28" and "HLDN|2026-12-29" give unrelated numbers. */
function uniform(key: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i += 1) hash = Math.imul(hash ^ key.charCodeAt(i), 0x01000193);
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return (((hash ^ (hash >>> 16)) >>> 0) + 0.5) / 2 ** 32;
}

/** A normally distributed number (Box-Muller). */
function normal(key: string): number {
  return Math.sqrt(-2 * Math.log(uniform(`${key}|r`))) * Math.cos(2 * Math.PI * uniform(`${key}|a`));
}

const tradingDays: CalendarDate[] = [FIRST_DAY];

function tradingDayIndex(date: CalendarDate): number {
  for (let last = tradingDays.at(-1) ?? FIRST_DAY; last < date; ) {
    last = addDays(last, 1);
    if (isTradingDay(last)) tradingDays.push(last);
  }
  const index = tradingDays.indexOf(date);
  if (index < 0) throw new RangeError(`The simulated market has no session on ${date}`);
  return index;
}

const levels = new Map<string, number[]>();

/** How far the close on a trading day is from the anchor, as a logarithm. */
export function closeLevel(symbol: string, dailyMove: number, date: CalendarDate): number {
  const index = tradingDayIndex(date);
  let known = levels.get(symbol);
  if (!known) {
    known = [];
    levels.set(symbol, known);
  }
  while (known.length <= index) {
    const day = tradingDays[known.length] ?? FIRST_DAY;
    known.push((known.at(-1) ?? 0) * PULL + dailyMove * normal(`${symbol}|${day}`));
  }
  return known[index] ?? 0;
}

/** The level during the day: a path from one close to the next that strays in between and ends exactly on it. */
export function intradayLevel(
  symbol: string,
  dailyMove: number,
  {
    from,
    to,
    date,
    minute,
    minutes,
  }: { from: number; to: number; date: CalendarDate; minute: number; minutes: number },
): number {
  const done = minute / minutes;
  const node = Math.floor(minute / NODE_MINUTES);
  const between = minute / NODE_MINUTES - node;
  const noise =
    normal(`${symbol}|${date}|${node}`) * (1 - between) + normal(`${symbol}|${date}|${node + 1}`) * between;
  return from + (to - from) * done + 0.4 * dailyMove * noise * Math.sqrt(done * (1 - done));
}

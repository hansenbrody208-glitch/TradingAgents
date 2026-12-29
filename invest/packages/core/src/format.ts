import { dec } from "./decimal";
import { DISPLAY_ZONE } from "./time";

/**
 * Text for the screen. Amounts arrive as decimal text and go straight to Intl, which reads them exactly,
 * so no floating-point number is ever made on the way.
 */

type Exact = Parameters<Intl.NumberFormat["format"]>[0];

const LOCALE = "en-US";
const numberFormatters = new Map<string, Intl.NumberFormat>();

function format(value: string, options: Intl.NumberFormatOptions): string {
  const key = JSON.stringify(options);
  let formatter = numberFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(LOCALE, options);
    numberFormatters.set(key, formatter);
  }
  // A true minus sign is as wide as the plus sign, so signed columns line up.
  return formatter.format(value as Exact).replace("-", "\u2212");
}

export interface NumberStyle {
  /** Show a plus sign on gains. */
  readonly signed?: boolean;
  readonly digits?: number;
}

const signDisplay = (signed: boolean | undefined) => (signed ? "exceptZero" : "negative");

export function formatMoney(
  value: string,
  currency: string,
  { signed, digits = 2 }: NumberStyle = {},
): string {
  return format(value, {
    style: "currency",
    currency,
    signDisplay: signDisplay(signed),
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** Prices under a dollar need four decimals: a $0.14 stock moves in fractions of a cent. */
export function formatPrice(value: string, currency: string): string {
  const belowOne = /^-?0(\.|$)/.test(value);
  return formatMoney(value, currency, { digits: belowOne ? 4 : 2 });
}

/** Takes a ratio: "0.0123" is 1.23%. */
export function formatPercent(ratio: string, { signed, digits = 2 }: NumberStyle = {}): string {
  return format(ratio, {
    style: "percent",
    signDisplay: signDisplay(signed),
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** A share of the whole, to one decimal. A tiny one reads "<0.1%", because "0.0%" would say it is worth nothing. */
export function formatWeight(ratio: string): string {
  const weight = dec(ratio);
  return weight.gt(0) && weight.lt("0.0005") ? "<0.1%" : formatPercent(ratio, { digits: 1 });
}

/** Share counts keep every digit entered, up to the six decimals brokers use for fractional shares. */
export function formatQuantity(value: string): string {
  return format(value, { maximumFractionDigits: 6 });
}

const dateTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  timeZone: DISPLAY_ZONE,
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const timeFormatter = new Intl.DateTimeFormat(LOCALE, {
  timeZone: DISPLAY_ZONE,
  hour: "numeric",
  minute: "2-digit",
});
const weekdayTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  timeZone: DISPLAY_ZONE,
  weekday: "short",
  hour: "numeric",
  minute: "2-digit",
});
const monthDayFormatter = new Intl.DateTimeFormat(LOCALE, {
  timeZone: "UTC",
  month: "short",
  day: "numeric",
});
const weekdayDayFormatter = new Intl.DateTimeFormat(LOCALE, {
  timeZone: "UTC",
  weekday: "short",
  month: "short",
  day: "numeric",
});
const dayFormatter = new Intl.DateTimeFormat(LOCALE, {
  timeZone: "UTC",
  year: "numeric",
  month: "short",
  day: "numeric",
});

// Intl puts a narrow no-break space before AM and PM in some versions and a plain one in others. The server
// and the browser must agree, or React reports a mismatch.
const plainSpaces = (text: string) => text.replace(/[\u202f\u00a0]/g, " ");

const toDate = (instant: string | number) => new Date(instant);

/** Dec 28, 1:00 PM PT */
export function formatDateTime(instant: string | number): string {
  return `${plainSpaces(dateTimeFormatter.format(toDate(instant)))} PT`;
}

/** 1:00 PM PT */
export function formatTime(instant: string | number): string {
  return `${plainSpaces(timeFormatter.format(toDate(instant)))} PT`;
}

/** Mon 6:30 AM PT */
export function formatWeekdayTime(instant: string | number): string {
  return `${plainSpaces(weekdayTimeFormatter.format(toDate(instant)))} PT`;
}

const atMidnight = (date: string) => new Date(`${date}T00:00:00Z`);

/** Dec 28, 2026, for a calendar day that has no time of its own. */
export function formatDay(date: string): string {
  return plainSpaces(dayFormatter.format(atMidnight(date)));
}

/** Dec 28 */
export function formatMonthDay(date: string): string {
  return plainSpaces(monthDayFormatter.format(atMidnight(date)));
}

/** Mon, Dec 28 */
export function formatWeekdayDay(date: string): string {
  return plainSpaces(weekdayDayFormatter.format(atMidnight(date)));
}

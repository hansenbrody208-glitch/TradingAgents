import { formatDay, formatMonthDay, formatWeekdayDay } from "@invest/core";

const FORMATS = { full: formatDay, short: formatMonthDay, weekday: formatWeekdayDay };

/** A calendar day. Marked up as a date, so nobody mistakes it for a figure that needs a status. */
export function Day({ date, style = "full" }: { date: string; style?: keyof typeof FORMATS }) {
  return <time dateTime={date}>{FORMATS[style](date)}</time>;
}

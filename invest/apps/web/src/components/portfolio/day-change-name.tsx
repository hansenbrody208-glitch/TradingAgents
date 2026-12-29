"use client";

import { dateIn, isAvailable, MARKET_ZONE, type Reading } from "@invest/core";
import { Day } from "../ui/day";
import { useNow } from "../ui/now";

/** "Day change" on the day itself, and "Day change, Dec 24" when the last session was not today. */
export function DayChangeName({ reading }: { reading: Reading<unknown> }) {
  const now = useNow();
  if (!isAvailable(reading)) return "Day change";
  const date = dateIn(MARKET_ZONE, Date.parse(reading.label.asOf));
  if (date === dateIn(MARKET_ZONE, now)) return "Day change";
  return (
    <>
      Day change, <Day date={date} style="short" />
    </>
  );
}

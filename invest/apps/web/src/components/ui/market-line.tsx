"use client";

import { describeMarket } from "@/lib/market-status";
import { useNow } from "./now";

/** One line on whether the market is open and what happens next. */
export function MarketLine() {
  const { text, at, time } = describeMarket(useNow());
  return (
    <>
      {text} <time dateTime={new Date(at).toISOString()}>{time}</time>
    </>
  );
}

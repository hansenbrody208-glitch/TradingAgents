import { formatTime, formatWeekdayTime, nextRegularSession, sessionAt } from "@invest/core";

/** What the market is doing and when that changes. `time` is in Pacific time and completes the sentence. */
export interface MarketLine {
  readonly text: string;
  readonly at: number;
  readonly time: string;
}

export function describeMarket(now: number): MarketLine {
  const session = sessionAt(now);
  if (session.kind === "closed") {
    const at = nextRegularSession(now).opensAt;
    return { text: "Market closed, opens", at, time: formatWeekdayTime(at) };
  }
  const texts = {
    regular: "Market open until",
    pre: "Pre-market, opens",
    post: "After hours until",
    overnight: "Overnight trading until",
  };
  return { text: texts[session.kind], at: session.endsAt, time: formatTime(session.endsAt) };
}

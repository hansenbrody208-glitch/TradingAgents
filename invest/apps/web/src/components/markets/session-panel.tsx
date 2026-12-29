"use client";

import { formatTime, type SessionKind, sessionAt, sessionsFor, upcomingClosures } from "@invest/core";
import { Day } from "../ui/day";
import { MarketLine } from "../ui/market-line";
import { useNow } from "../ui/now";
import { Panel } from "../ui/panel";

const NAMES: Record<Exclude<SessionKind, "closed">, string> = {
  overnight: "Overnight",
  pre: "Pre-market",
  regular: "Regular",
  post: "After hours",
};

const CLOSURE_COUNT = 4;

function Hours({ from, to }: { from: number; to: number }) {
  return (
    <span className="figures">
      <time dateTime={new Date(from).toISOString()}>{formatTime(from)}</time> to{" "}
      <time dateTime={new Date(to).toISOString()}>{formatTime(to)}</time>
    </span>
  );
}

/** Today's trading hours in Pacific time, and the next days the market is shut. */
export function SessionPanel() {
  const now = useNow();
  const session = sessionAt(now);
  const { tradeDate } = session.kind === "closed" ? session.nextSession : session;
  return (
    <div className="space-y-6">
      <Panel id="hours" title="Trading hours">
        <p className="border-b border-line py-2 text-sm">
          <MarketLine />
          <span className="block text-xs text-soft">
            Hours for <Day date={tradeDate} style="weekday" />
          </span>
        </p>
        <ul className="text-sm">
          {sessionsFor(tradeDate).map(({ kind, startsAt, endsAt }) => {
            const isNow = kind === session.kind;
            return (
              <li
                key={kind}
                className={`flex min-h-9 items-center justify-between gap-4 border-b border-line ${isNow ? "font-semibold" : "text-soft"}`}
              >
                <span>
                  {NAMES[kind]}
                  {isNow ? ", now" : ""}
                </span>
                <Hours from={startsAt} to={endsAt} />
              </li>
            );
          })}
        </ul>
      </Panel>
      <Panel id="closures" title="Next closures">
        <ul className="text-sm">
          {upcomingClosures(now, CLOSURE_COUNT).map(({ date, name, isEarlyClose }) => (
            <li key={date} className="flex min-h-9 items-center justify-between gap-4 border-b border-line">
              <span>
                {name}
                {isEarlyClose ? <span className="text-soft">, closes early</span> : null}
              </span>
              <span className="figures text-soft">
                <Day date={date} style="weekday" />
              </span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

import type { Portfolio } from "@/lib/views";
import { Day } from "../ui/day";
import { StatusMark } from "../ui/status-mark";

/** Goes right under the value. A total that leaves something out must say so before anyone relies on it. */
export function Unpriced({ portfolio: { unpriced } }: { portfolio: Portfolio }) {
  if (unpriced.length === 0) return null;
  return (
    <p className="flex gap-1.5 text-sm">
      <span className="mt-1">
        <StatusMark status="NOT_AVAILABLE" />
      </span>
      No price, so left out of the value and the gain: {unpriced.join(", ")}
    </p>
  );
}

/** How old the positions are, and what the day change leaves out. */
export function Notes({ portfolio: { asOf, withoutDayChange } }: { portfolio: Portfolio }) {
  return (
    <div className="space-y-1 text-xs text-soft">
      {asOf ? (
        <p>
          Positions as of <Day date={asOf} />
        </p>
      ) : null}
      {withoutDayChange.length > 0 ? (
        <p>No previous close, so left out of the day change: {withoutDayChange.join(", ")}</p>
      ) : null}
    </div>
  );
}

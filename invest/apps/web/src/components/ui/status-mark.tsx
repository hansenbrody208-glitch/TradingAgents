import type { DataStatus } from "@invest/core";
import type { ReactNode } from "react";

export type MarkStatus = DataStatus | "NOT_AVAILABLE";

/** Seven shapes that stay different in black and white, at 12 pixels, and to someone who sees no color. */
const SHAPES: Record<MarkStatus, ReactNode> = {
  LIVE: <circle cx="6" cy="6" r="4.25" fill="currentColor" stroke="none" />,
  DELAYED: (
    <>
      <circle cx="6" cy="6" r="4.5" />
      <path d="M6 3.4V6l1.8 1.2" />
    </>
  ),
  EOD: <rect x="2" y="2" width="8" height="8" fill="currentColor" stroke="none" />,
  MANUAL: <path d="M1.9 10.1l.7-2.9 5.3-5.3 2.2 2.2-5.3 5.3z" />,
  STALE: (
    <>
      <path d="M6 1.4l5 9H1z" />
      <path d="M6 4.8v2.4M6 8.6v.4" />
    </>
  ),
  ESTIMATED: <path d="M1.5 4.8c1.5-1.7 3-1.7 4.5 0s3 1.7 4.5 0M1.5 8.4c1.5-1.7 3-1.7 4.5 0s3 1.7 4.5 0" />,
  SIMULATED: <circle cx="6" cy="6" r="4.5" strokeDasharray="2.6 2.11" />,
  NOT_AVAILABLE: (
    <>
      <circle cx="6" cy="6" r="4.5" />
      <path d="M2.9 9.1l6.2-6.2" />
    </>
  ),
};

export function StatusMark({ status }: { status: MarkStatus }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 12 12"
      className="size-3 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinejoin="round"
    >
      {SHAPES[status]}
    </svg>
  );
}

/** Icon and word. Stale is solid: it is the one status on a number that looks fine and should not be trusted. */
export function StatusBadge({ status, name }: { status: MarkStatus; name: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-sm text-2xs font-medium whitespace-nowrap ${
        status === "STALE" ? "bg-ink px-1 text-ground" : ""
      }`}
    >
      <StatusMark status={status} />
      {name}
    </span>
  );
}

"use client";

import { useLinkStatus } from "next/link";

/**
 * Goes inside a link, which can then style itself with `has-data-pending:` until its screen starts to arrive.
 * The framework shows the loading screen only once it has fetched it. Before that, on a slow connection, a tap
 * would seem to do nothing.
 */
export function Pending() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span data-pending="" className="sr-only">
      loading
    </span>
  ) : null;
}

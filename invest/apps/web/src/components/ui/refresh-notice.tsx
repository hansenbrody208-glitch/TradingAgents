"use client";

import { formatDateTime } from "@invest/core";
import { Button } from "./button";
import { Notice } from "./notice";

interface RefreshNoticeProps {
  readonly loadedAt: string;
  readonly hasFailed: boolean;
  readonly retry: () => void;
}

/** Appears when a refresh failed. The numbers below it stay, and turn STALE by themselves when they get old. */
export function RefreshNotice({ loadedAt, hasFailed, retry }: RefreshNoticeProps) {
  return (
    <div role="status" className="empty:hidden">
      {hasFailed ? (
        <Notice action={<Button onClick={retry}>Try again</Button>}>
          Could not refresh. These numbers arrived <time dateTime={loadedAt}>{formatDateTime(loadedAt)}</time>
          .
        </Notice>
      ) : null}
    </div>
  );
}

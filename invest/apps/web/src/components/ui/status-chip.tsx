"use client";

import { Popover } from "@base-ui/react/popover";
import {
  DATA_STATUSES,
  formatDateTime,
  isAvailable,
  type Label,
  type LabelInput,
  labelAt,
  type Reading,
} from "@invest/core";
import type { ReactNode } from "react";
import { SOURCE_NAMES, STATUS_MEANINGS, STATUS_NAMES, statusName } from "@/lib/status";
import { useNow } from "./now";
import { type MarkStatus, StatusBadge, StatusMark } from "./status-mark";

/** The status a reading has right now, which can be weaker than the one it arrived with. */
export function useStatus(reading: Reading<unknown>): MarkStatus {
  const now = useNow();
  return isAvailable(reading) ? labelAt(reading.label, now).status : "NOT_AVAILABLE";
}

interface StatusChipProps {
  readonly id: string;
  readonly reading: Reading<unknown>;
  /** What the status belongs to, such as "HLDN". Screen readers hear it after the status. */
  readonly subject: string;
  /** Heading of the details, when it can say more than `subject`. */
  readonly title?: string | undefined;
  /** Replaces the "as of" time when only the day is known. */
  readonly asOf?: ReactNode;
  /** Makes the nearest positioned parent the touch target, such as a table cell. Covers its bottom border too. */
  readonly fillParent?: boolean;
}

/** Icon and text for a status. Pressing it shows where the number came from and when. */
export function StatusChip({ id, reading, subject, title, asOf, fillParent = false }: StatusChipProps) {
  const now = useNow();
  const label = isAvailable(reading) ? labelAt(reading.label, now) : null;
  const status = label?.status ?? "NOT_AVAILABLE";
  const name = label ? statusName(label) : "No data";
  return (
    <Popover.Root>
      <Popover.Trigger
        id={id}
        data-status-chip={status}
        className={`inline-flex rounded-sm text-soft hover:text-ink ${fillParent ? "after:absolute after:inset-0 after:-bottom-px" : "touch-target"}`}
      >
        <StatusBadge status={status} name={name} />
        <span className="sr-only">status of {subject}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} collisionPadding={12} align="start" className="z-50">
          <Popover.Popup className="w-72 max-w-[calc(100vw-1.5rem)] rounded-md border border-control bg-raised p-3 text-sm text-ink outline-none">
            <Popover.Title className="font-semibold first-letter:uppercase">{title ?? subject}</Popover.Title>
            <Popover.Description className="mt-1 text-soft">
              {label ? STATUS_MEANINGS[label.status] : isAvailable(reading) ? null : `${reading.reason}.`}
            </Popover.Description>
            {label ? <LabelDetails label={label} asOf={asOf} /> : null}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function LabelDetails({ label, asOf }: { label: Label; asOf: ReactNode }) {
  const rows: [string, ReactNode][] = [["Source", SOURCE_NAMES[label.source]]];
  if (label.status === "STALE") rows.push(["Reason", label.staleReason]);
  if (label.status === "DELAYED") rows.push(["Delay", `${label.delayMinutes} minutes`]);
  rows.push(["As of", asOf ?? formatDateTime(label.asOf)]);
  rows.push([label.status === "MANUAL" ? "Entered" : "Received", formatDateTime(label.fetchedAt)]);
  return (
    <>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 border-t border-line pt-2">
        {rows.map(([term, detail]) => (
          <div key={term} className="contents">
            <dt className="text-soft">{term}</dt>
            <dd className="text-right">{detail}</dd>
          </div>
        ))}
      </dl>
      {label.inputs ? <InputsByStatus inputs={label.inputs} /> : null}
    </>
  );
}

/** Weakest first, because that is the one that set the status. */
function InputsByStatus({ inputs }: { inputs: readonly LabelInput[] }) {
  const groups = DATA_STATUSES.map((status) => ({
    status,
    keys: inputs.filter(({ label }) => label.status === status).map(({ key }) => key),
  }))
    .filter(({ keys }) => keys.length > 0)
    .reverse();
  return (
    <div className="mt-2 border-t border-line pt-2">
      <p className="text-soft">Takes the weakest status of what it is made from:</p>
      <ul className="mt-1 space-y-1">
        {groups.map(({ status, keys }) => (
          <li key={status} className="flex gap-1.5">
            <span className="mt-1">
              <StatusMark status={status} />
            </span>
            <span>
              {STATUS_NAMES[status]}: {keys.join(", ")}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

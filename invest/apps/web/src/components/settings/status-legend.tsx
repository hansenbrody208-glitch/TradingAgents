import { DATA_STATUSES } from "@invest/core";
import { STATUS_MEANINGS, STATUS_NAMES } from "@/lib/status";
import { StatusBadge } from "../ui/status-mark";

/** Every status, strongest first. */
export function StatusLegend() {
  return (
    <dl className="text-sm">
      {DATA_STATUSES.map((status) => (
        <div key={status} className="flex min-h-10 items-center gap-3 border-b border-line py-2">
          <dt className="flex w-20 shrink-0">
            <StatusBadge status={status} name={STATUS_NAMES[status]} />
          </dt>
          <dd className="text-soft">{STATUS_MEANINGS[status]}</dd>
        </div>
      ))}
    </dl>
  );
}

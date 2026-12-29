import type { ReactNode } from "react";

/** One line that explains what is missing or wrong, and what to do about it. */
export function Notice({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-l-2 border-control py-1 pl-3 text-sm text-soft">
      <p>{children}</p>
      {action}
    </div>
  );
}

/** What a list shows when it has nothing in it. */
export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-sm text-soft">{children}</p>;
}

import type { ReactNode } from "react";

interface PanelProps {
  readonly title: string;
  readonly id: string;
  /** Sits at the right end of the heading: a status chip or a link. */
  readonly aside?: ReactNode;
  readonly children: ReactNode;
}

/** A titled part of a screen. Hairlines separate panels; nothing floats in a card. */
export function Panel({ title, id, aside, children }: PanelProps) {
  return (
    <section aria-labelledby={id} className="min-w-0">
      <div className="flex min-h-11 items-center justify-between gap-3 border-b border-line">
        <h2 id={id} className="font-semibold">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

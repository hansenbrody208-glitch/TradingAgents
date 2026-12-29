"use client";

import type { ReactNode } from "react";
import type { Portfolio } from "@/lib/views";
import { Change, Money, ScopeChip, StatusScope } from "../ui/figure";
import { DayChangeName } from "./day-change-name";
import { Notes, Unpriced } from "./notes";

function Line({ name, children }: { name: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-4 border-b border-line text-sm">
      <dt className="text-soft">{name}</dt>
      <dd className="figures flex gap-2">{children}</dd>
    </div>
  );
}

/** What everything is worth, how it moved, and what that leaves out. */
export function Summary({ portfolio }: { portfolio: Portfolio }) {
  const { name, value, dayChange, gain } = portfolio;
  return (
    <section aria-labelledby="summary-title">
      <StatusScope reading={value} subject={`${name}, value`}>
        <div className="flex items-center gap-2 lg:min-h-11">
          <h2 id="summary-title" className="text-sm text-soft">
            {name}
          </h2>
          <ScopeChip />
        </div>
        <p className="hero-figure mt-1 mb-1">
          <Money reading={value} />
        </p>
        <Unpriced portfolio={portfolio} />
        <dl className="mt-3 mb-2 border-t border-line">
          <Line name={<DayChangeName reading={dayChange.amount} />}>
            <Change change={dayChange} />
          </Line>
          <Line name="Unrealized gain">
            <Change change={gain} />
          </Line>
        </dl>
      </StatusScope>
      <Notes portfolio={portfolio} />
    </section>
  );
}

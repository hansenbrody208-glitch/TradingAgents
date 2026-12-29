"use client";

import type { ReactNode } from "react";
import type { Portfolio } from "@/lib/views";
import { Change, Money, ScopeChip, StatusScope } from "../ui/figure";
import { DayChangeName } from "./day-change-name";
import { EnteredScope } from "./entered-scope";
import { Notes, Unpriced } from "./notes";

interface StatProps {
  readonly name: ReactNode;
  readonly chip?: ReactNode;
  readonly children: ReactNode;
}

function Stat({ name, chip, children }: StatProps) {
  return (
    <div>
      <dt className="flex items-center gap-2 text-xs text-soft">
        <span>{name}</span>
        {chip}
      </dt>
      <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-2 font-semibold [font-stretch:92%]">
        {children}
      </dd>
    </div>
  );
}

/** One account's totals, above its table. */
export function AccountStats({ portfolio }: { portfolio: Portfolio }) {
  const { name, value, dayChange, gain, cost, entered } = portfolio;
  return (
    <div className="space-y-3">
      <StatusScope reading={value} subject={`${name}, value`}>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 md:flex md:gap-x-12">
          <Stat name="Value" chip={<ScopeChip />}>
            <Money reading={value} />
          </Stat>
          <Stat name={<DayChangeName reading={dayChange.amount} />}>
            <Change change={dayChange} />
          </Stat>
          <Stat name="Unrealized gain">
            <Change change={gain} />
          </Stat>
          {entered ? (
            <EnteredScope portfolio={portfolio} entered={entered} subject="Cost">
              <Stat name="Cost" chip={<ScopeChip />}>
                <Money reading={{ value: cost, label: entered }} />
              </Stat>
            </EnteredScope>
          ) : null}
        </dl>
      </StatusScope>
      <Unpriced portfolio={portfolio} />
      <Notes portfolio={portfolio} />
    </div>
  );
}

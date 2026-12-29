"use client";

import type { Label, Reading } from "@invest/core";
import { useId, useMemo } from "react";
import type { HoldingView, Portfolio } from "@/lib/views";
import {
  Money,
  MoneyChange,
  PercentChange,
  Price,
  Quantity,
  ScopeChip,
  StatusScope,
  Weight,
} from "../ui/figure";
import { type Columns, columnsFor, FROZEN_CELL, NUMBER_CELL, StockTable, sortable } from "../ui/stock-table";
import { SymbolCell } from "../ui/symbol-cell";
import { EnteredScope } from "./entered-scope";

const WEIGHT_SUBJECT = "Weights";
const ENTERED_SUBJECT = "Shares and costs";

const build = columnsFor<HoldingView>();

/**
 * Each row's chip covers its price and what follows from it. Weights depend on every holding, and shares and
 * costs on none, so those columns take their status from the two chips above the table.
 */
function buildColumns(
  portfolio: Portfolio,
  entered: Label,
  weightId: string,
  enteredId: string,
): Columns<HoldingView> {
  const typedIn = (id: "quantity" | "averageCost" | "cost", header: string, Figure: typeof Money) => {
    const pick = (row: HoldingView): Reading<string> => ({ value: row[id], label: entered });
    return build.accessor((row) => sortable(pick(row)), {
      id,
      header,
      sortFn: "amount",
      cell: ({ row }) => (
        <EnteredScope id={enteredId} portfolio={portfolio} entered={entered} subject={ENTERED_SUBJECT}>
          <Figure reading={pick(row.original)} />
        </EnteredScope>
      ),
    });
  };

  return build.columns([
    build.symbol(),
    build.number("price", "Price", (row) => row.price, Price),
    build.number("dayPercent", "Day %", (row) => row.dayChange.ratio, PercentChange),
    build.number("value", "Value", (row) => row.value, Money),
    build.number("dayAmount", "Day $", (row) => row.dayChange.amount, MoneyChange),
    build.accessor((row) => sortable(row.weight), {
      id: "weight",
      header: "Weight",
      sortFn: "amount",
      sortUndefined: "last",
      cell: ({ row }) => (
        <StatusScope id={weightId} reading={portfolio.value} subject={WEIGHT_SUBJECT}>
          <Weight reading={row.original.weight} />
        </StatusScope>
      ),
    }),
    build.number("gainAmount", "Gain $", (row) => row.gain.amount, MoneyChange),
    build.number("gainPercent", "Gain %", (row) => row.gain.ratio, PercentChange),
    typedIn("quantity", "Shares", Quantity),
    typedIn("averageCost", "Average cost", Price),
    typedIn("cost", "Cost", Money),
  ]);
}

const LARGEST_FIRST = [{ id: "value", desc: true }];

export function HoldingsTable({ portfolio, entered }: { portfolio: Portfolio; entered: Label }) {
  const id = useId();
  const weightId = `${id}-weight`;
  const enteredId = `${id}-entered`;
  const columns = useMemo(
    () => buildColumns(portfolio, entered, weightId, enteredId),
    [portfolio, entered, weightId, enteredId],
  );
  const { name, value, holdings, dayChange, gain, cost } = portfolio;
  const cell = `${NUMBER_CELL} h-row font-semibold`;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-6 text-xs text-soft">
        <StatusScope id={weightId} reading={value} subject={WEIGHT_SUBJECT}>
          <p className="flex h-row items-center gap-1.5">
            {WEIGHT_SUBJECT} <ScopeChip />
          </p>
        </StatusScope>
        <EnteredScope id={enteredId} portfolio={portfolio} entered={entered} subject={ENTERED_SUBJECT}>
          <p className="flex h-row items-center gap-1.5">
            {ENTERED_SUBJECT} <ScopeChip />
          </p>
        </EnteredScope>
      </div>
      <StockTable
        caption={`Holdings, ${name}`}
        columns={columns}
        rows={holdings}
        initialSort={LARGEST_FIRST}
        footer={
          <StatusScope reading={value} subject={`${name}, total`}>
            <tr>
              <th scope="row" className={`${FROZEN_CELL} h-row font-semibold`}>
                <SymbolCell symbol="Total" name={null} />
              </th>
              <td />
              <td className={cell}>
                <PercentChange reading={dayChange.ratio} />
              </td>
              <td className={cell}>
                <Money reading={value} />
              </td>
              <td className={cell}>
                <MoneyChange reading={dayChange.amount} />
              </td>
              <td />
              <td className={cell}>
                <MoneyChange reading={gain.amount} />
              </td>
              <td className={cell}>
                <PercentChange reading={gain.ratio} />
              </td>
              <td />
              <td />
              <td className={cell}>
                <EnteredScope
                  id={enteredId}
                  portfolio={portfolio}
                  entered={entered}
                  subject={ENTERED_SUBJECT}
                >
                  <Money reading={{ value: cost, label: entered }} />
                </EnteredScope>
              </td>
            </tr>
          </StatusScope>
        }
      />
    </div>
  );
}

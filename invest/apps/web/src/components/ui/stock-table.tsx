"use client";

import { type Decimal, dec, isAvailable, type Reading } from "@invest/core";
import {
  type ColumnDef,
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  type SortingState,
  sortFn_text,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import type { ReactNode } from "react";
import { type Stock, StockScope } from "./figure";
import { SymbolCell } from "./symbol-cell";

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    text: sortFn_text,
    /** Compares exact decimals, not their text. */
    amount: (a, b, columnId) => a.getValue<Decimal>(columnId).cmp(b.getValue<Decimal>(columnId)),
  },
});
type Features = typeof features;
export type Columns<Row extends Stock> = ColumnDef<Features, Row, unknown>[];

/** Builds the columns of a table whose rows are `Row`s. */
export function columnsFor<Row extends Stock>() {
  const { accessor, columns } = createColumnHelper<Features, Row>();
  return {
    columns,
    accessor,
    /** Always the first column: the stock, and the chip that covers its row. */
    symbol: () =>
      accessor((row) => row.symbol, {
        id: "symbol",
        header: "Symbol",
        sortFn: "text",
        cell: ({ row }) => <SymbolCell symbol={row.original.symbol} name={row.original.name} />,
      }),
    /** Numbers covered by the row's chip. */
    number: (
      id: string,
      header: string,
      pick: (row: Row) => Reading<string>,
      Figure: (props: { reading: Reading<string> }) => ReactNode,
    ) =>
      accessor((row) => sortable(pick(row)), {
        id,
        header,
        sortFn: "amount",
        sortUndefined: "last",
        cell: ({ row }) => <Figure reading={pick(row.original)} />,
      }),
  };
}

/** For an accessor: the number to sort by, or undefined to go last whichever way the column is sorted. */
export function sortable(reading: Reading<string>): Decimal | undefined {
  return isAvailable(reading) ? dec(reading.value) : undefined;
}

export const FROZEN_CELL = "sticky left-0 z-10 bg-ground pr-3 pl-4 text-left md:pl-0";
export const NUMBER_CELL = "figures px-2 text-right last:pr-4 md:last:pr-0";

interface StockTableProps<Row extends Stock> {
  readonly caption: string;
  readonly columns: Columns<Row>;
  readonly rows: readonly Row[];
  readonly initialSort?: SortingState;
  readonly footer?: ReactNode;
}

/**
 * One row for each stock. The first column stays put while the rest scrolls sideways, and every heading sorts.
 */
export function StockTable<Row extends Stock>({
  caption,
  columns,
  rows,
  initialSort = [],
  footer,
}: StockTableProps<Row>) {
  const table = useTable({
    features,
    columns,
    data: rows,
    getRowId: ({ symbol }) => symbol,
    initialState: { sorting: initialSort },
    enableSortingRemoval: false,
    enableMultiSort: false,
  });

  // `relative` keeps the cells' hidden text inside the scroller. Without it, that text makes the page wider.
  return (
    <section aria-label={caption} className="relative -mx-4 overflow-x-auto md:mx-0">
      <table className="w-full border-separate border-spacing-0 text-sm [&_td]:border-line [&_th]:border-line">
        <caption className="sr-only">{caption}</caption>
        <thead className="[&_th]:border-b">
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header, index) => {
                const sorted = header.column.getIsSorted();
                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                    className={`h-row text-xs font-medium text-soft ${index === 0 ? FROZEN_CELL : `relative ${NUMBER_CELL}`}`}
                  >
                    <button
                      type="button"
                      onClick={header.column.getToggleSortingHandler()}
                      className={`inline-flex items-center gap-1 whitespace-nowrap after:absolute after:inset-0 after:-bottom-px hover:text-ink ${index === 0 ? "flex-row-reverse" : ""}`}
                    >
                      <SortArrow direction={sorted} />
                      <table.FlexRender header={header} />
                    </button>
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody className="[&_td]:border-b [&_th]:border-b">
          {table.getRowModel().rows.map((row) => (
            <StockScope key={row.id} stock={row.original}>
              <tr className="[&:hover>*]:bg-raised">
                {row.getAllCells().map((cell, index) => {
                  const Cell = index === 0 ? "th" : "td";
                  return (
                    <Cell
                      key={cell.id}
                      scope={index === 0 ? "row" : undefined}
                      className={`h-row font-normal ${index === 0 ? FROZEN_CELL : NUMBER_CELL}`}
                    >
                      <table.FlexRender cell={cell} />
                    </Cell>
                  );
                })}
              </tr>
            </StockScope>
          ))}
        </tbody>
        {footer ? <tfoot>{footer}</tfoot> : null}
      </table>
    </section>
  );
}

function SortArrow({ direction }: { direction: false | "asc" | "desc" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 8 8"
      className={`size-2 ${direction ? "" : "invisible"}`}
      fill="currentColor"
    >
      <path d={direction === "asc" ? "M4 1l3.5 6h-7z" : "M4 7L.5 1h7z"} />
    </svg>
  );
}

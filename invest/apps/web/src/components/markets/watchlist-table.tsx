"use client";

import type { WatchedView } from "@/lib/views";
import { MoneyChange, PercentChange, Price } from "../ui/figure";
import { Empty } from "../ui/notice";
import { columnsFor, StockTable } from "../ui/stock-table";

const build = columnsFor<WatchedView>();
const COLUMNS = build.columns([
  build.symbol(),
  build.number("price", "Price", (row) => row.price, Price),
  build.number("dayPercent", "Day %", (row) => row.dayChange.ratio, PercentChange),
  build.number("dayAmount", "Day $", (row) => row.dayChange.amount, MoneyChange),
]);

export function WatchlistTable({ name, items }: { name: string; items: readonly WatchedView[] }) {
  if (items.length === 0) return <Empty>This list is empty.</Empty>;
  return <StockTable caption={`Watchlist, ${name}`} columns={COLUMNS} rows={items} />;
}

"use client";

import { useView } from "@/lib/use-view";
import { type WatchedView, type WatchlistsView, watchlistsView } from "@/lib/views";
import { Empty } from "../ui/notice";
import { RefreshNotice } from "../ui/refresh-notice";
import { Tabs } from "../ui/tabs";
import { SessionPanel } from "./session-panel";
import { WatchlistTable } from "./watchlist-table";

/** Every stock on any list, once, in the order the lists have them. */
function everyItem(lists: WatchlistsView["lists"]): WatchedView[] {
  return [...new Map(lists.flatMap(({ items }) => items.map((item) => [item.symbol, item]))).values()];
}

export function MarketsScreen({ initial }: { initial: WatchlistsView }) {
  const { view, hasFailed, retry } = useView("/api/watchlists", watchlistsView, initial);
  const { loadedAt, lists } = view;
  return (
    <div className="space-y-4">
      <RefreshNotice loadedAt={loadedAt} hasFailed={hasFailed} retry={retry} />
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-12">
        <section aria-labelledby="watchlists" className="min-w-0 lg:order-2 lg:col-span-8">
          <h2 id="watchlists" className="sr-only">
            Watchlists
          </h2>
          {lists.length === 0 ? (
            <Empty>No watchlists yet.</Empty>
          ) : (
            <Tabs
              label="Watchlists"
              parameter="list"
              tabs={[
                { id: "all", name: "All", panel: <WatchlistTable name="All" items={everyItem(lists)} /> },
                ...lists.map(({ id, name, items }) => ({
                  id,
                  name,
                  panel: <WatchlistTable name={name} items={items} />,
                })),
              ]}
            />
          )}
        </section>
        <div className="lg:order-1 lg:col-span-4">
          <SessionPanel />
        </div>
      </div>
    </div>
  );
}

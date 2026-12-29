import type { Metadata } from "next";
import { MarketsScreen } from "@/components/markets/markets-screen";
import { loadWatchlists } from "@/server/portfolio";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Markets" };

export default async function MarketsPage() {
  const watchlists = await loadWatchlists(await requireViewer());
  return (
    <>
      <h1 className="sr-only">Markets</h1>
      <MarketsScreen initial={watchlists} />
    </>
  );
}

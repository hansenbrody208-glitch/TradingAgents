"use client";

import { useView } from "@/lib/use-view";
import { type PortfolioView, portfolioView } from "@/lib/views";
import { AccountList } from "../portfolio/account-list";
import { NoPositions } from "../portfolio/no-positions";
import { Summary } from "../portfolio/summary";
import { RefreshNotice } from "../ui/refresh-notice";
import { LargestPositions } from "./largest";
import { Movers } from "./movers";

export function HomeScreen({ initial }: { initial: PortfolioView }) {
  const { view, hasFailed, retry } = useView("/api/portfolio", portfolioView, initial);
  const { total, movers, accounts } = view;
  if (total.holdings.length === 0) return <NoPositions />;

  const moved = movers.flatMap((symbol) => total.holdings.filter((holding) => holding.symbol === symbol));
  return (
    <div className="space-y-4">
      <RefreshNotice loadedAt={view.loadedAt} hasFailed={hasFailed} retry={retry} />
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-4">
          <Summary portfolio={total} />
          <AccountList accounts={accounts} />
        </div>
        <div className="grid content-start gap-x-10 gap-y-6 lg:col-span-8 xl:grid-cols-2">
          <Movers holdings={moved} />
          <LargestPositions portfolio={total} />
        </div>
      </div>
    </div>
  );
}

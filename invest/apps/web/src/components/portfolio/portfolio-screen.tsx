"use client";

import { useView } from "@/lib/use-view";
import { type Portfolio, type PortfolioView, portfolioView } from "@/lib/views";
import { Empty } from "../ui/notice";
import { RefreshNotice } from "../ui/refresh-notice";
import { Tabs } from "../ui/tabs";
import { AccountStats } from "./account-stats";
import { HoldingsTable } from "./holdings-table";
import { NoPositions } from "./no-positions";

function AccountPanel({ portfolio }: { portfolio: Portfolio }) {
  const { holdings, entered } = portfolio;
  if (holdings.length === 0 || entered === null) return <Empty>No positions in this account.</Empty>;
  return (
    <div className="space-y-4">
      <AccountStats portfolio={portfolio} />
      <HoldingsTable portfolio={portfolio} entered={entered} />
    </div>
  );
}

export function PortfolioScreen({ initial }: { initial: PortfolioView }) {
  const { view, hasFailed, retry } = useView("/api/portfolio", portfolioView, initial);
  const { total, accounts } = view;
  if (total.holdings.length === 0) return <NoPositions />;

  const tab = (portfolio: Portfolio) => ({
    id: portfolio.id,
    name: portfolio.name,
    panel: <AccountPanel portfolio={portfolio} />,
  });
  return (
    <div className="space-y-4">
      <RefreshNotice loadedAt={view.loadedAt} hasFailed={hasFailed} retry={retry} />
      <Tabs label="Accounts" parameter="account" tabs={[tab(total), ...accounts.map(tab)]} />
    </div>
  );
}

import type { DataStatus, Label, SourceId } from "@invest/core";

export const STATUS_NAMES: Record<DataStatus, string> = {
  LIVE: "Live",
  DELAYED: "Delayed",
  EOD: "EOD",
  MANUAL: "Manual",
  STALE: "Stale",
  ESTIMATED: "Estimated",
  SIMULATED: "Simulated",
};

export const STATUS_MEANINGS: Record<DataStatus, string> = {
  LIVE: "From a real-time feed, inside its freshness limit.",
  DELAYED: "The provider sends it late. The delay is shown in minutes.",
  EOD: "The last official close.",
  MANUAL: "Typed in by you.",
  STALE: "Older than its limit, or the provider failed.",
  ESTIMATED: "A forecast, a consensus figure or a model input.",
  SIMULATED: "Made up: demo data, a Monte Carlo run or a backtest.",
};

export const SOURCE_NAMES: Record<SourceId, string> = {
  sec: "SEC EDGAR",
  finnhub: "Finnhub",
  tiingo: "Tiingo",
  twelvedata: "Twelve Data",
  fmp: "Financial Modeling Prep",
  treasury: "US Treasury",
  bls: "Bureau of Labor Statistics",
  federal_reserve: "Federal Reserve",
  manual: "You",
  simulated: "Simulated market",
  calculated: "Calculated here",
};

export function statusName(label: Label): string {
  return label.status === "DELAYED" ? `Delayed ${label.delayMinutes}m` : STATUS_NAMES[label.status];
}

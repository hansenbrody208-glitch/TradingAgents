import { type CurrencyCode, isDecimalText, labelSchema, readingSchema } from "@invest/core";
import { z } from "zod";

/**
 * What the server sends to the screen. The browser checks it again on arrival, so a number that lost its label
 * on the way is an error and not a price.
 */

const amount = z.string().refine(isDecimalText);
const reading = readingSchema(amount);
const change = z.object({ amount: reading, ratio: reading });
const currency: z.ZodType<CurrencyCode> = z.string().length(3);

const holding = z.object({
  symbol: z.string(),
  name: z.string().nullable(),
  /** You typed these three in. Their label is `entered` on the portfolio. */
  quantity: amount,
  averageCost: amount,
  cost: amount,
  price: reading,
  value: reading,
  gain: change,
  dayChange: change,
  weight: reading,
});

const portfolio = z.object({
  /** "all", or the account's id. */
  id: z.string(),
  name: z.string(),
  /** The day the positions were true. Null when none were ever entered. */
  asOf: z.iso.date().nullable(),
  /** The label on share counts and costs. Null when nothing was ever entered. */
  entered: labelSchema.nullable(),
  currency,
  cost: amount,
  value: reading,
  gain: change,
  dayChange: change,
  unpriced: z.array(z.string()),
  withoutDayChange: z.array(z.string()),
  holdings: z.array(holding),
});

export const portfolioView = z.object({
  loadedAt: z.iso.datetime(),
  /** Every account added together. */
  total: portfolio,
  /** The stocks that moved most today, biggest move first. */
  movers: z.array(z.string()),
  accounts: z.array(portfolio),
});

const watched = z.object({
  symbol: z.string(),
  name: z.string().nullable(),
  price: reading,
  dayChange: change,
});

export const watchlistsView = z.object({
  loadedAt: z.iso.datetime(),
  lists: z.array(z.object({ id: z.string(), name: z.string(), items: z.array(watched) })),
});

export type HoldingView = z.infer<typeof holding>;
export type Portfolio = z.infer<typeof portfolio>;
export type PortfolioView = z.infer<typeof portfolioView>;
export type WatchedView = z.infer<typeof watched>;
export type WatchlistsView = z.infer<typeof watchlistsView>;

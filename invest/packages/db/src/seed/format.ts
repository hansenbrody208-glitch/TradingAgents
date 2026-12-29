import { dec, isDecimalText, sum, toText } from "@invest/core";
import { z } from "zod";

/** The shape of seed/portfolio.example.json and seed/portfolio.local.json. */

const decimalText = z
  .string({ error: 'Write numbers in quotes, such as "1.5", so no digits are lost' })
  .refine(isDecimalText, { error: 'Use a plain decimal, such as "1.5"', abort: true });
const positive = decimalText.refine((text) => dec(text).gt("0"), { error: "Must be more than zero" });
const notNegative = decimalText.refine((text) => dec(text).gte("0"), { error: "Must not be negative" });

const symbol = z
  .string()
  .regex(/^[A-Z][A-Z0-9.-]{0,9}$/, { error: "Use a ticker in capitals, such as BRK.B" });
const name = z.string().trim().min(1).max(80);

function unique<T>(what: string, keyOf: (item: T) => string) {
  return (items: readonly T[], context: z.core.$RefinementCtx) => {
    const seen = new Set<string>();
    for (const [index, item] of items.entries()) {
      if (seen.has(keyOf(item))) {
        context.addIssue({ code: "custom", path: [index], message: `This ${what} appears twice` });
      }
      seen.add(keyOf(item));
    }
  };
}

const position = z.strictObject({ symbol, shares: positive, averageCost: notNegative });

const account = z.strictObject({
  name,
  kind: z.enum(["brokerage", "roth_ira"]),
  positions: z.array(position).superRefine(unique("symbol", (item) => item.symbol)),
});

const targets = z.record(symbol, positive).refine(
  (record) => {
    const percents = Object.values(record).map(dec);
    return percents.length === 0 || sum(percents).eq("100");
  },
  { error: ({ input }) => `Targets must sum to 100, not ${sumOf(input)}` },
);

function sumOf(record: unknown): string {
  return toText(sum(Object.values(record as Record<string, string>).map(dec)));
}

export const portfolioSeedSchema = z.strictObject({
  /** The day these positions were true. The app shows it until you enter newer ones. */
  asOf: z.iso.date(),
  accounts: z
    .array(account)
    .min(1)
    .superRefine(unique("account name", (item) => item.name)),
  targets,
  watchlists: z
    .array(
      z.strictObject({
        name,
        symbols: z.array(symbol).superRefine(unique("symbol", (item: string) => item)),
      }),
    )
    .superRefine(unique("watchlist name", (item) => item.name)),
  manualPrices: z.array(z.strictObject({ symbol, price: notNegative, asOf: z.iso.datetime() })).default([]),
  /** Company names. Leave them out until they have been checked against an official source. */
  instruments: z.array(z.strictObject({ symbol, name })).default([]),
});

export type PortfolioSeed = z.infer<typeof portfolioSeedSchema>;

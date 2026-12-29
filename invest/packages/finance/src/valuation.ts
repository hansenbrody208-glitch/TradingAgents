import {
  type CurrencyCode,
  combineLabels,
  type Decimal,
  dec,
  isAvailable,
  isNonEmpty,
  type Label,
  type Labeled,
  type LabelInput,
  mapReading,
  notAvailable,
  type Reading,
  rank,
  sum,
} from "@invest/core";
import { costOf, type Holding } from "./holdings";

/** What the market says about one stock. */
export interface MarketPrice {
  readonly price: Reading<Decimal>;
  /** The official close of the session before the one `price` belongs to. */
  readonly previousClose: Reading<Decimal>;
}

export interface Change {
  readonly amount: Reading<Decimal>;
  /** 0.05 is 5%. */
  readonly ratio: Reading<Decimal>;
}

export interface ValuedHolding {
  readonly holding: Holding;
  readonly cost: Decimal;
  readonly price: Reading<Decimal>;
  readonly value: Reading<Decimal>;
  /** Value minus cost. */
  readonly gain: Change;
  /** For the whole position, not one share. */
  readonly dayChange: Change;
  /** Share of the value of every holding that has a price. */
  readonly weight: Reading<Decimal>;
}

export interface PortfolioValuation {
  readonly currency: CurrencyCode;
  readonly holdings: readonly ValuedHolding[];
  readonly value: Reading<Decimal>;
  readonly gain: Change;
  readonly dayChange: Change;
  /** The cost of every holding, priced or not. */
  readonly cost: Decimal;
  /** Holdings with no price. They are left out of `value`, `gain` and `weight`, never counted as zero. */
  readonly unpriced: readonly string[];
  /** Holdings with a price but no earlier close to compare it with. They are left out of `dayChange`. */
  readonly withoutDayChange: readonly string[];
}

const ONE = dec("1");
const NO_PRICE = "No price";
const NO_PREVIOUS_CLOSE = "No previous close to compare with";

function unavailableChange(reason: string): Change {
  return { amount: notAvailable(reason), ratio: notAvailable(reason) };
}

function changeFrom(base: Decimal, amount: Decimal, label: Label, zeroBase: string): Change {
  return {
    amount: { value: amount, label },
    ratio: base.isZero()
      ? notAvailable(zeroBase)
      : { value: amount.div(base), label: { ...label, currency: null } },
  };
}

/**
 * A day change describes the moment of the current price, so it keeps that price's time. An official close is
 * settled history, as good next week as it is today, and does not weaken the change. Any other previous close
 * can: the change then takes the weaker status of the two.
 */
function dayChangeLabel(price: Label, previousClose: Label): Label {
  const isSettled = rank(previousClose.status) <= rank("EOD");
  if (isSettled || rank(previousClose.status) <= rank(price.status)) return price;
  const { asOf, fetchedAt, freshUntil } = price;
  return { ...previousClose, source: "calculated", asOf, fetchedAt, freshUntil };
}

/** The change since the previous close, for one share or for `quantity` of them. */
export function priceChange({ price, previousClose }: MarketPrice, quantity = ONE): Change {
  if (!isAvailable(price)) return unavailableChange(price.reason);
  if (!isAvailable(previousClose)) return unavailableChange(previousClose.reason);
  const before = previousClose.value.times(quantity);
  const now = price.value.times(quantity);
  const label = dayChangeLabel(price.label, previousClose.label);
  return changeFrom(before, now.minus(before), label, "The previous close is zero");
}

function assertCurrency(expected: CurrencyCode, actual: CurrencyCode | null, what: string): void {
  if (actual !== expected)
    throw new RangeError(`${what} is in ${actual}, not ${expected}. Convert it first.`);
}

interface Term {
  readonly symbol: string;
  readonly reading: Labeled<Decimal>;
  readonly base: Decimal;
}

const labelsOf = (terms: readonly Term[]): LabelInput[] =>
  terms.map(({ symbol, reading }) => ({ key: symbol, label: reading.label }));

/** Values holdings that share one currency. A holding with no price is reported, not hidden. */
export function valuePortfolio(
  holdings: readonly Holding[],
  priceOf: (symbol: string) => MarketPrice,
  currency: CurrencyCode,
): PortfolioValuation {
  const priced = holdings.map((holding) => {
    const market = priceOf(holding.symbol);
    assertCurrency(currency, holding.currency, `The cost of ${holding.symbol}`);
    for (const reading of [market.price, market.previousClose]) {
      if (isAvailable(reading))
        assertCurrency(currency, reading.label.currency, `The price of ${holding.symbol}`);
    }
    const cost = costOf(holding);
    const value = mapReading(market.price, (price) => price.times(holding.quantity));
    return {
      holding,
      cost,
      price: market.price,
      value,
      dayChange: priceChange(market, holding.quantity),
    };
  });

  const valueTerms: Term[] = priced.flatMap(({ holding: { symbol }, value, cost }) =>
    isAvailable(value) ? [{ symbol, reading: value, base: cost }] : [],
  );
  const total = sum(valueTerms.map(({ reading }) => reading.value));
  const valueLabels = labelsOf(valueTerms);
  const valueLabel = isNonEmpty(valueLabels) ? combineLabels(valueLabels, currency) : null;

  const dayTerms: Term[] = priced.flatMap(({ holding: { symbol }, value, dayChange: { amount } }) =>
    isAvailable(amount) && isAvailable(value)
      ? [{ symbol, reading: amount, base: value.value.minus(amount.value) }]
      : [],
  );
  const dayLabels = labelsOf(dayTerms);

  return {
    currency,
    holdings: priced.map((item) => ({
      ...item,
      gain: isAvailable(item.value)
        ? changeFrom(item.cost, item.value.value.minus(item.cost), item.value.label, "The cost is zero")
        : unavailableChange(item.value.reason),
      weight: weightOf(item.value, total, valueLabel),
    })),
    value: valueLabel ? { value: total, label: valueLabel } : notAvailable(NO_PRICE),
    gain: valueLabel
      ? changeFrom(
          sum(valueTerms.map(({ base }) => base)),
          total.minus(sum(valueTerms.map(({ base }) => base))),
          valueLabel,
          "The cost is zero",
        )
      : unavailableChange(NO_PRICE),
    dayChange: isNonEmpty(dayLabels)
      ? changeFrom(
          sum(dayTerms.map(({ base }) => base)),
          sum(dayTerms.map(({ reading }) => reading.value)),
          combineLabels(dayLabels, currency),
          "The previous close is zero",
        )
      : unavailableChange(valueLabel ? NO_PREVIOUS_CLOSE : NO_PRICE),
    cost: sum(priced.map(({ cost }) => cost)),
    unpriced: priced.flatMap(({ holding, price }) => (isAvailable(price) ? [] : [holding.symbol])),
    withoutDayChange: priced.flatMap(({ holding, price, dayChange }) =>
      isAvailable(price) && !isAvailable(dayChange.amount) ? [holding.symbol] : [],
    ),
  };
}

function weightOf(value: Reading<Decimal>, total: Decimal, totalLabel: Label | null): Reading<Decimal> {
  if (!isAvailable(value)) return value;
  if (totalLabel === null || total.isZero()) return notAvailable("The portfolio has no value");
  return { value: value.value.div(total), label: { ...totalLabel, currency: null } };
}

/** The holdings that moved most today, up or down, by percentage. */
export function topMovers(holdings: readonly ValuedHolding[], count: number): ValuedHolding[] {
  return holdings
    .flatMap((item) => {
      const { ratio } = item.dayChange;
      return isAvailable(ratio) && !ratio.value.isZero() ? [{ item, size: ratio.value.abs() }] : [];
    })
    .sort((a, b) => b.size.cmp(a.size) || a.item.holding.symbol.localeCompare(b.item.holding.symbol))
    .slice(0, count)
    .map(({ item }) => item);
}

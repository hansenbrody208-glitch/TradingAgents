import { Decimal as BaseDecimal } from "decimal.js";

/**
 * The one Decimal used for money, prices and share counts. 40 significant digits is far beyond any
 * portfolio, so intermediate results never lose a cent to rounding.
 */
export const Decimal = BaseDecimal.clone({ precision: 40, rounding: BaseDecimal.ROUND_HALF_UP });
export type Decimal = BaseDecimal;

/**
 * `number` is left out on purpose: `dec(0.1)` would already have lost precision before Decimal saw it.
 * Pass "0.1" instead.
 */
export type DecimalInput = string | bigint | Decimal;

const DECIMAL_TEXT = /^-?\d+(\.\d+)?$/;

export function isDecimalText(text: string): boolean {
  return DECIMAL_TEXT.test(text);
}

export function dec(input: DecimalInput): Decimal {
  if (typeof input === "string" && !isDecimalText(input)) {
    throw new RangeError(`Not a plain decimal number: ${JSON.stringify(input)}`);
  }
  return new Decimal(typeof input === "bigint" ? input.toString() : input);
}

export const ZERO: Decimal = dec("0");

export function sum(values: Iterable<Decimal>): Decimal {
  let total = ZERO;
  for (const value of values) total = total.plus(value);
  return total;
}

/** Plain digits, never scientific notation, so the text can go to Postgres and to Intl.NumberFormat. */
export function toText(value: Decimal): string {
  return value.toFixed();
}

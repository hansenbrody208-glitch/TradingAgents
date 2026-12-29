import { z } from "zod";

/**
 * Data labels. Every number that came from a provider, or was calculated from one, travels with a label
 * saying where it came from, when, and how far to trust it.
 */

/**
 * Strongest first. A total takes the weakest status among its inputs, so the order matters.
 * docs/methodology.md explains it.
 */
export const DATA_STATUSES = ["LIVE", "DELAYED", "EOD", "MANUAL", "STALE", "ESTIMATED", "SIMULATED"] as const;
export type DataStatus = (typeof DATA_STATUSES)[number];

/** What a real provider or a person can produce. Live code is typed to this, so it cannot emit SIMULATED. */
export type RealStatus = Exclude<DataStatus, "SIMULATED">;

export const SOURCES = [
  "sec",
  "finnhub",
  "tiingo",
  "twelvedata",
  "fmp",
  "treasury",
  "bls",
  "federal_reserve",
  "manual",
  "simulated",
  "calculated",
] as const;
export type SourceId = (typeof SOURCES)[number];

/** An ISO 8601 instant in UTC, such as 2026-12-28T21:00:00.000Z. */
export type Instant = string;

/** ISO 4217, such as USD. */
export type CurrencyCode = string;

interface LabelBase {
  /** Null for numbers that are not money, such as a percentage. */
  readonly currency: CurrencyCode | null;
  readonly source: SourceId;
  /** The moment the number describes. */
  readonly asOf: Instant;
  /** The moment we received it. */
  readonly fetchedAt: Instant;
  /** After this moment the number must read as STALE. Null when age does not weaken it. */
  readonly freshUntil: Instant | null;
  /** For a calculated number: what it was calculated from, so the screen can name the weak holding. */
  readonly inputs?: readonly LabelInput[] | undefined;
}

export interface PlainLabel extends LabelBase {
  readonly status: "LIVE" | "EOD" | "MANUAL" | "ESTIMATED" | "SIMULATED";
}
export interface DelayedLabel extends LabelBase {
  readonly status: "DELAYED";
  readonly delayMinutes: number;
}
export interface StaleLabel extends LabelBase {
  readonly status: "STALE";
  readonly staleReason: string;
}

export type Label = PlainLabel | DelayedLabel | StaleLabel;
export type LabelOf<S extends DataStatus> = Label & { readonly status: S };

export interface LabelInput {
  /** What the input is, usually a ticker. */
  readonly key: string;
  readonly label: Label;
}

/** A value that cannot exist without its label. */
export interface Labeled<T, S extends DataStatus = DataStatus> {
  readonly value: T;
  readonly label: LabelOf<S>;
}

/** "We do not have this" is an answer of its own. It is never zero and never blank. */
export interface NotAvailable {
  readonly status: "NOT_AVAILABLE";
  readonly reason: string;
}

export type Reading<T, S extends DataStatus = DataStatus> = Labeled<T, S> | NotAvailable;

export function notAvailable(reason: string): NotAvailable {
  return { status: "NOT_AVAILABLE", reason };
}

export function isAvailable<T, S extends DataStatus>(reading: Reading<T, S>): reading is Labeled<T, S> {
  return "label" in reading;
}

export function mapReading<T, U>(reading: Reading<T>, map: (value: T) => U): Reading<U> {
  return isAvailable(reading) ? { value: map(reading.value), label: reading.label } : reading;
}

export function rank(status: DataStatus): number {
  return DATA_STATUSES.indexOf(status);
}

const earliest = (instants: readonly Instant[]): Instant =>
  instants.reduce((a, b) => (Date.parse(b) < Date.parse(a) ? b : a));

function listKeys(keys: readonly string[]): string {
  return keys.length <= 3 ? keys.join(", ") : `${keys.slice(0, 3).join(", ")} and ${keys.length - 3} more`;
}

export type NonEmpty<T> = readonly [T, ...T[]];

export function isNonEmpty<T>(items: readonly T[]): items is NonEmpty<T> {
  return items.length > 0;
}

/** The inputs whose status set the status of a calculated number. */
export function weakestInputs(inputs: NonEmpty<LabelInput>): NonEmpty<LabelInput> {
  const worst = Math.max(...inputs.map((input) => rank(input.label.status)));
  const weakest = inputs.filter((input) => rank(input.label.status) === worst);
  return isNonEmpty(weakest) ? weakest : inputs;
}

/**
 * The label for a number calculated from others: the weakest status wins, and the inputs are kept so
 * the reason can be shown.
 */
export function combineLabels(inputs: NonEmpty<LabelInput>, currency: CurrencyCode | null): Label {
  const weakest = weakestInputs(inputs);
  const { status } = weakest[0].label;
  const deadlines = inputs.flatMap(({ label }) => (label.freshUntil === null ? [] : [label.freshUntil]));

  const base = {
    currency,
    source: "calculated",
    asOf: earliest(weakest.map(({ label }) => label.asOf)),
    fetchedAt: earliest(weakest.map(({ label }) => label.fetchedAt)),
    freshUntil: deadlines.length > 0 ? earliest(deadlines) : null,
    inputs,
  } as const;

  if (status === "DELAYED") {
    const delays = weakest.map(({ label }) => (label.status === "DELAYED" ? label.delayMinutes : 0));
    return { ...base, status, delayMinutes: Math.max(...delays) };
  }
  if (status === "STALE") {
    return { ...base, status, staleReason: `Out of date: ${listKeys(weakest.map(({ key }) => key))}` };
  }
  return { ...base, status };
}

/**
 * The label as it should read at `now` (milliseconds). A phone can wake with a page that is hours old, so
 * the screen asks this again on every tick instead of trusting the status the server sent.
 */
export function labelAt(label: Label, now: number): Label {
  if (label.inputs !== undefined && isNonEmpty(label.inputs)) {
    const aged = label.inputs.map((input) => ({ key: input.key, label: labelAt(input.label, now) }));
    const unchanged = aged.every((input, index) => input.label === label.inputs?.[index]?.label);
    return unchanged || !isNonEmpty(aged) ? label : combineLabels(aged, label.currency);
  }
  const expired = label.freshUntil !== null && now > Date.parse(label.freshUntil);
  if (!expired || rank(label.status) >= rank("STALE")) return label;
  const { currency, source, asOf, fetchedAt, freshUntil } = label;
  return {
    currency,
    source,
    asOf,
    fetchedAt,
    freshUntil,
    status: "STALE",
    staleReason: "Not refreshed in time",
  };
}

const labelBaseShape = {
  currency: z.string().length(3).nullable(),
  source: z.enum(SOURCES),
  asOf: z.iso.datetime(),
  fetchedAt: z.iso.datetime(),
  freshUntil: z.iso.datetime().nullable(),
};

const leafLabelSchema = z.discriminatedUnion("status", [
  z.object({ ...labelBaseShape, status: z.enum(["LIVE", "EOD", "MANUAL", "ESTIMATED", "SIMULATED"]) }),
  z.object({ ...labelBaseShape, status: z.literal("DELAYED"), delayMinutes: z.number().int().positive() }),
  z.object({ ...labelBaseShape, status: z.literal("STALE"), staleReason: z.string().min(1) }),
]);

const inputsShape = z.object({
  inputs: z.array(z.object({ key: z.string(), label: leafLabelSchema })).optional(),
});

/** Labels are checked again when they reach the browser: a number whose label is damaged is rejected. */
export const labelSchema: z.ZodType<Label> = z.intersection(leafLabelSchema, inputsShape);

export function readingSchema<T>(value: z.ZodType<T>): z.ZodType<Reading<T>> {
  return z.union([
    z.object({ value, label: labelSchema }),
    z.object({ status: z.literal("NOT_AVAILABLE"), reason: z.string().min(1) }),
  ]) as unknown as z.ZodType<Reading<T>>;
}

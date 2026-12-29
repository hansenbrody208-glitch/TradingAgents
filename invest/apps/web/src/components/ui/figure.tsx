"use client";

import {
  formatMoney,
  formatPercent,
  formatPrice,
  formatQuantity,
  formatWeight,
  isAvailable,
  type Reading,
} from "@invest/core";
import { createContext, type ReactNode, use, useId } from "react";
import { StatusChip, useStatus } from "./status-chip";
import type { MarkStatus } from "./status-mark";

/**
 * Every number on screen that describes the market or your money is drawn by a component in this file. Each takes
 * a `Reading`, which cannot be built without a status, so a bare number does not compile here.
 */

interface Scope {
  readonly id: string;
  readonly status: MarkStatus;
  readonly reading: Reading<unknown>;
  readonly subject: string;
  readonly title: string | undefined;
  readonly asOf: ReactNode;
}

const ScopeContext = createContext<Scope | null>(null);

interface StatusScopeProps {
  readonly reading: Reading<unknown>;
  readonly subject: string;
  readonly title?: string;
  readonly asOf?: ReactNode;
  /** Scopes with the same id share one chip, which can then sit away from the numbers it covers. */
  readonly id?: string;
  readonly children: ReactNode;
}

/**
 * Numbers that share one status share one chip, such as a table row. Put a ScopeChip inside to show it. A number
 * inside whose own status is different shows its own chip as well, so none is ever covered by the wrong one.
 */
export function StatusScope({ reading, subject, title, asOf, id, children }: StatusScopeProps) {
  const generated = useId();
  const status = useStatus(reading);
  return (
    <ScopeContext value={{ id: id ?? generated, status, reading, subject, title, asOf }}>
      {children}
    </ScopeContext>
  );
}

export interface Stock {
  readonly symbol: string;
  readonly name: string | null;
  readonly price: Reading<string>;
}

/** For a row about one stock: its price and everything calculated from that price. */
export function StockScope({ stock, children }: { stock: Stock; children: ReactNode }) {
  const { symbol, name, price } = stock;
  return (
    <StatusScope reading={price} subject={symbol} title={name ? `${symbol}, ${name}` : symbol}>
      {children}
    </StatusScope>
  );
}

export function ScopeChip({ fillParent }: { fillParent?: boolean }) {
  const scope = use(ScopeContext);
  if (!scope) throw new Error("ScopeChip needs a StatusScope above it");
  const { id, reading, subject, title, asOf } = scope;
  return (
    <StatusChip
      id={id}
      reading={reading}
      subject={subject}
      title={title}
      asOf={asOf}
      fillParent={fillParent ?? false}
    />
  );
}

type Tone = "plain" | "change";

interface FigureProps {
  readonly reading: Reading<string>;
  readonly format: (value: string, currency: string) => string;
  readonly tone?: Tone;
}

/** The color follows the text, so an amount that rounds to $0.00 is neither a gain nor a loss. */
function toneClass(text: string, tone: Tone): string {
  if (tone === "plain") return "";
  if (text.startsWith("+")) return "text-gain";
  return text.startsWith("\u2212") ? "text-loss" : "";
}

function Figure({ reading, format, tone = "plain" }: FigureProps) {
  const scope = use(ScopeContext);
  const ownId = useId();
  const status = useStatus(reading);

  if (!isAvailable(reading)) {
    return (
      <span data-figure data-status={status} title={reading.reason} className="text-faint">
        <span aria-hidden="true">n/a</span>
        <span className="sr-only">Not available: {reading.reason}</span>
      </span>
    );
  }

  const isCovered = scope?.status === status;
  const text = format(reading.value, reading.label.currency ?? "USD");
  return (
    <>
      <span
        data-figure
        data-status={status}
        data-status-from={isCovered ? scope.id : ownId}
        className={toneClass(text, tone)}
      >
        {text}
      </span>
      {isCovered ? null : (
        <span className="ml-1.5">
          <StatusChip
            id={ownId}
            reading={reading}
            subject={scope?.subject ?? "this number"}
            title={scope?.title}
          />
        </span>
      )}
    </>
  );
}

interface NumberProps {
  readonly reading: Reading<string>;
}

export function Price({ reading }: NumberProps) {
  return <Figure reading={reading} format={formatPrice} />;
}

export function Money({ reading }: NumberProps) {
  return <Figure reading={reading} format={formatMoney} />;
}

export function MoneyChange({ reading }: NumberProps) {
  const format = (value: string, currency: string) => formatMoney(value, currency, { signed: true });
  return <Figure reading={reading} format={format} tone="change" />;
}

/** A holding's share of the total. */
export function Weight({ reading }: NumberProps) {
  return <Figure reading={reading} format={formatWeight} />;
}

export function PercentChange({ reading }: NumberProps) {
  return (
    <Figure reading={reading} format={(value) => formatPercent(value, { signed: true })} tone="change" />
  );
}

export function Quantity({ reading }: NumberProps) {
  return <Figure reading={reading} format={formatQuantity} />;
}

interface ChangeProps {
  readonly change: { readonly amount: Reading<string>; readonly ratio: Reading<string> };
}

/** An amount and its percentage. When there is no amount, one "n/a" says it. */
export function Change({ change: { amount, ratio } }: ChangeProps) {
  return (
    <>
      <MoneyChange reading={amount} />
      {isAvailable(amount) ? <PercentChange reading={ratio} /> : null}
    </>
  );
}

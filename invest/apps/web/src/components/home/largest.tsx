"use client";

import { type Decimal, dec, isAvailable, type Reading, ZERO } from "@invest/core";
import type { Portfolio } from "@/lib/views";
import { Money, ScopeChip, StatusScope, StockScope, Weight } from "../ui/figure";
import { Empty } from "../ui/notice";
import { Panel } from "../ui/panel";
import { SymbolCell } from "../ui/symbol-cell";

const COUNT = 8;

const sizeOf = (reading: Reading<string>): Decimal => (isAvailable(reading) ? dec(reading.value) : ZERO);

/** Where the money is. Bars start at zero, and the longest fills its column. */
export function LargestPositions({ portfolio }: { portfolio: Portfolio }) {
  const rows = portfolio.holdings
    .filter(({ value }) => isAvailable(value))
    .sort((a, b) => sizeOf(b.value).cmp(sizeOf(a.value)))
    .slice(0, COUNT);
  const [largest] = rows;
  if (!largest) {
    return (
      <Panel id="largest" title="Largest positions">
        <Empty>None of your holdings has a price.</Empty>
      </Panel>
    );
  }

  const longest = sizeOf(largest.weight);
  return (
    <StatusScope id="largest-weight" reading={portfolio.value} subject="Weights">
      <Panel
        id="largest"
        title="Largest positions"
        aside={
          <p className="flex min-h-11 items-center gap-1.5 text-xs text-soft">
            Weights <ScopeChip />
          </p>
        }
      >
        <table className="w-full text-sm">
          <caption className="sr-only">Largest positions by share of the portfolio</caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">Symbol</th>
              <th scope="col">Weight</th>
              <th scope="col">Value</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((holding) => (
              <StockScope key={holding.symbol} stock={holding}>
                <tr className="[&>*]:border-b [&>*]:border-line [&:hover>*]:bg-raised">
                  <th scope="row" className="relative h-row w-px pr-3 text-left font-normal">
                    <SymbolCell symbol={holding.symbol} name={null} />
                  </th>
                  <td className="px-2">
                    <div className="flex items-center gap-3">
                      <span aria-hidden="true" className="h-1.5 min-w-0 flex-1">
                        <span
                          className="block h-full rounded-r-sm bg-soft"
                          style={{
                            width: `${longest.isZero() ? 0 : sizeOf(holding.weight).div(longest).times(100).toFixed(2)}%`,
                          }}
                        />
                      </span>
                      <span className="figures w-12 text-right">
                        <StatusScope id="largest-weight" reading={portfolio.value} subject="Weights">
                          <Weight reading={holding.weight} />
                        </StatusScope>
                      </span>
                    </div>
                  </td>
                  <td className="figures w-24 pl-2 text-right">
                    <Money reading={holding.value} />
                  </td>
                </tr>
              </StockScope>
            ))}
          </tbody>
        </table>
      </Panel>
    </StatusScope>
  );
}

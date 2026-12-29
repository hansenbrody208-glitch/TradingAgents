"use client";

import type { HoldingView } from "@/lib/views";
import { MoneyChange, PercentChange, Price, StockScope } from "../ui/figure";
import { Empty } from "../ui/notice";
import { Panel } from "../ui/panel";
import { SymbolCell } from "../ui/symbol-cell";

/** The holdings that moved most today, by percentage. The amounts are for the whole position. */
export function Movers({ holdings }: { holdings: readonly HoldingView[] }) {
  return (
    <Panel id="movers" title="Top movers">
      {holdings.length === 0 ? (
        <Empty>None of your holdings has a price change to show.</Empty>
      ) : (
        <table className="w-full text-sm">
          <caption className="sr-only">Holdings that moved most today</caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">Symbol</th>
              <th scope="col">Price</th>
              <th scope="col">Day change</th>
              <th scope="col">Day change on your position</th>
            </tr>
          </thead>
          <tbody>
            {holdings.map((holding) => (
              <StockScope key={holding.symbol} stock={holding}>
                <tr className="[&>*]:border-b [&>*]:border-line [&:hover>*]:bg-raised">
                  <th scope="row" className="relative h-row text-left font-normal">
                    <SymbolCell symbol={holding.symbol} name={null} />
                  </th>
                  <td className="figures px-2 text-right">
                    <Price reading={holding.price} />
                  </td>
                  <td className="figures px-2 text-right">
                    <PercentChange reading={holding.dayChange.ratio} />
                  </td>
                  <td className="figures pl-2 text-right">
                    <MoneyChange reading={holding.dayChange.amount} />
                  </td>
                </tr>
              </StockScope>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

"use client";

import Link from "next/link";
import type { Portfolio } from "@/lib/views";
import { Change, Money, ScopeChip, StatusScope } from "../ui/figure";
import { Panel } from "../ui/panel";
import { Pending } from "../ui/pending";

export function AccountList({ accounts }: { accounts: readonly Portfolio[] }) {
  return (
    <Panel id="accounts" title="Accounts">
      <ul>
        {accounts.map((account) => (
          <li
            key={account.id}
            className="relative border-b border-line py-2 hover:bg-raised has-data-pending:bg-raised"
          >
            <AccountRow account={account} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function AccountRow({ account }: { account: Portfolio }) {
  const { id, name, value, dayChange, holdings } = account;
  const link = (
    <Link
      href={`/portfolio?account=${id}`}
      className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-accent"
    >
      {name}
      <Pending />
    </Link>
  );
  if (holdings.length === 0) {
    return (
      <div className="flex min-h-10 flex-col justify-center text-sm">
        {link}
        <span className="text-xs text-soft">No positions</span>
      </div>
    );
  }
  return (
    <StatusScope reading={value} subject={`${name}, value`}>
      <div className="grid min-h-10 grid-cols-[1fr_auto_auto] items-center gap-x-3 text-sm">
        {link}
        <span className="z-10">
          <ScopeChip />
        </span>
        <span className="figures min-w-24 text-right">
          <Money reading={value} />
          <span className="flex justify-end gap-2 text-xs">
            <Change change={dayChange} />
          </span>
        </span>
      </div>
    </StatusScope>
  );
}

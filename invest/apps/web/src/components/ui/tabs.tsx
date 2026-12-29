"use client";

import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

interface Tab {
  readonly id: string;
  readonly name: string;
  readonly panel: ReactNode;
}

interface TabsProps {
  readonly label: string;
  /** The first one is shown when the address does not name another. */
  readonly tabs: readonly [Tab, ...Tab[]];
  /** The choice is kept in the address under this name, so it survives a reload and can be bookmarked. */
  readonly parameter: string;
}

export function Tabs({ label, tabs, parameter }: TabsProps) {
  const search = useSearchParams();
  const wanted = search.get(parameter);
  const [first] = tabs;
  const current = tabs.find(({ id }) => id === wanted) ?? first;

  const choose = (id: string) => {
    const next = new URLSearchParams(search);
    if (id === first.id) next.delete(parameter);
    else next.set(parameter, id);
    const query = next.toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  };

  return (
    <BaseTabs.Root value={current.id} onValueChange={(value) => choose(String(value))}>
      <BaseTabs.List
        aria-label={label}
        className="-mx-4 flex gap-5 overflow-x-auto border-b border-line px-4 [scrollbar-width:none] md:mx-0 md:px-0"
      >
        {tabs.map(({ id, name }) => (
          <BaseTabs.Tab
            key={id}
            value={id}
            className="relative min-h-11 min-w-6 shrink-0 border-b-2 border-transparent text-left text-sm whitespace-nowrap text-soft after:absolute after:-inset-x-2.5 after:inset-y-0 hover:text-ink focus-visible:outline-offset-[-2px] data-active:border-accent data-active:font-semibold data-active:text-ink"
          >
            {name}
          </BaseTabs.Tab>
        ))}
      </BaseTabs.List>
      {tabs.map(({ id, panel }) => (
        <BaseTabs.Panel key={id} value={id} className="pt-4 focus-visible:outline-offset-4">
          {panel}
        </BaseTabs.Panel>
      ))}
    </BaseTabs.Root>
  );
}

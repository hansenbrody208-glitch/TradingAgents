import { ScopeChip } from "./figure";

/** The frozen first cell of a table row. Pressing anywhere in it shows where the row's numbers came from. */
export function SymbolCell({ symbol, name }: { symbol: string; name: string | null }) {
  return (
    <div className="flex flex-col md:flex-row md:items-center md:gap-3">
      <span className="font-semibold md:w-14">{symbol}</span>
      {name ? <span className="hidden max-w-56 truncate text-soft lg:block lg:w-48">{name}</span> : null}
      <ScopeChip fillParent />
    </div>
  );
}

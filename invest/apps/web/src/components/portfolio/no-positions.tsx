import { Empty } from "../ui/notice";

/** A new live setup before the seed script has run. */
export function NoPositions() {
  return (
    <Empty>
      No positions yet. Put them in <code>seed/portfolio.local.json</code> and run{" "}
      <code>npm run db:seed</code>.
    </Empty>
  );
}

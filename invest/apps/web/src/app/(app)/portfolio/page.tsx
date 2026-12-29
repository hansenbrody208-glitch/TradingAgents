import type { Metadata } from "next";
import { PortfolioScreen } from "@/components/portfolio/portfolio-screen";
import { loadPortfolio } from "@/server/portfolio";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Portfolio" };

export default async function PortfolioPage() {
  const portfolio = await loadPortfolio(await requireViewer());
  return (
    <>
      <h1 className="sr-only">Portfolio</h1>
      <PortfolioScreen initial={portfolio} />
    </>
  );
}

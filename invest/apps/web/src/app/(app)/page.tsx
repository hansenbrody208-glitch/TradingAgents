import type { Metadata } from "next";
import { HomeScreen } from "@/components/home/home-screen";
import { loadPortfolio } from "@/server/portfolio";
import { requireViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const portfolio = await loadPortfolio(await requireViewer());
  return (
    <>
      <h1 className="sr-only">Home</h1>
      <HomeScreen initial={portfolio} />
    </>
  );
}

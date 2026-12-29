import type { ReactNode } from "react";
import { BrandMark } from "@/components/shell/brand-mark";
import { DemoBanner } from "@/components/shell/demo-banner";
import { TabBar, TopNav } from "@/components/shell/nav";
import { OfflineNotice } from "@/components/shell/offline-notice";
import { MarketLine } from "@/components/ui/market-line";
import { APP_NAME, DISCLAIMER } from "@/lib/brand";
import { getConfig } from "@/server/env";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 bg-accent text-ground focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 bg-ground pt-[env(safe-area-inset-top)]">
        {getConfig().mode === "demo" ? <DemoBanner /> : null}
        <OfflineNotice />
        <div className="px-page flex min-h-11 items-center gap-8 border-b border-line md:min-h-12">
          <p className="flex items-center gap-2 font-semibold">
            <BrandMark />
            {APP_NAME}
          </p>
          <TopNav />
          <div className="ml-auto">
            <p className="text-xs text-soft">
              <MarketLine />
            </p>
          </div>
        </div>
      </header>
      <main
        id="main"
        tabIndex={-1}
        className="px-page w-full max-w-[100rem] flex-1 py-4 outline-none md:mx-auto md:py-6"
      >
        {children}
      </main>
      <footer className="px-page mx-auto w-full max-w-[100rem] pt-4 pb-[calc(5rem+env(safe-area-inset-bottom))] text-xs text-faint md:pb-6">
        {DISCLAIMER}
      </footer>
      <TabBar />
    </div>
  );
}

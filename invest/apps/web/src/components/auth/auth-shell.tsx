import type { ReactNode } from "react";
import { APP_NAME, DISCLAIMER } from "@/lib/brand";
import { BrandMark } from "../shell/brand-mark";

/** The frame around the pages you see before signing in. */
export function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="px-page mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 py-10">
      <main className="space-y-5">
        <p className="flex items-center gap-2 font-semibold">
          <BrandMark />
          {APP_NAME}
        </p>
        <h1 className="text-xl font-semibold">{title}</h1>
        {children}
      </main>
      <footer className="text-xs text-faint">{DISCLAIMER}</footer>
    </div>
  );
}

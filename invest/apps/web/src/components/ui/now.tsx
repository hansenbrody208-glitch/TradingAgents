"use client";

import { createContext, type ReactNode, use, useEffect, useState } from "react";

const TICK_MS = 15_000;

const NowContext = createContext<number | null>(null);

/**
 * The current time, for everything that ages. It starts at the server's clock so the first render matches, then
 * ticks, and it catches up at once when a phone wakes with an old page open.
 */
export function NowProvider({ initial, children }: { initial: number; children: ReactNode }) {
  const [now, setNow] = useState(initial);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const wake = () => {
      if (document.visibilityState === "visible") tick();
    };
    tick();
    const timer = setInterval(tick, TICK_MS);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pageshow", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("pageshow", tick);
    };
  }, []);
  return <NowContext value={now}>{children}</NowContext>;
}

export function useNow(): number {
  const now = use(NowContext);
  if (now === null) throw new Error("useNow needs a NowProvider above it");
  return now;
}

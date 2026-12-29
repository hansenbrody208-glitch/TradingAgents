"use client";

import { createContext, type ReactNode, use, useSyncExternalStore } from "react";

const TICK_MS = 15_000;

/**
 * When the server drew the page. It never changes. A context that changes while a page starts up makes React
 * throw away what the server sent and build it again, and with it a scroll position or the focus.
 */
const ServerTime = createContext<number | null>(null);

export function NowProvider({ initial, children }: { initial: number; children: ReactNode }) {
  return <ServerTime value={initial}>{children}</ServerTime>;
}

let now = Date.now();
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function tick() {
  now = Date.now();
  for (const listener of listeners) listener();
}

function wake() {
  if (document.visibilityState === "visible") tick();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    now = Date.now();
    timer = setInterval(tick, TICK_MS);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pageshow", tick);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    clearInterval(timer);
    document.removeEventListener("visibilitychange", wake);
    window.removeEventListener("pageshow", tick);
  };
}

/**
 * The current time, for everything that ages. It starts at the server's clock so the first render matches, then
 * ticks, and it catches up at once when a phone wakes with an old page open.
 */
export function useNow(): number {
  const serverTime = use(ServerTime);
  if (serverTime === null) throw new Error("useNow needs a NowProvider above it");
  return useSyncExternalStore(
    subscribe,
    () => now,
    () => serverTime,
  );
}

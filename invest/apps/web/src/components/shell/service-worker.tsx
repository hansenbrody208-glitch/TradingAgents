"use client";

import { useEffect } from "react";

/** Registers public/sw.js, which only shows an offline page. It never stores numbers. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      // Private browsing can refuse it. The app works the same without it.
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}

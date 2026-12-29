"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { NowProvider } from "../ui/now";

export function Providers({ now, children }: { now: number; children: ReactNode }) {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <NowProvider initial={now}>{children}</NowProvider>
    </QueryClientProvider>
  );
}

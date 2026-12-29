"use client";

import { useQuery } from "@tanstack/react-query";
import type { z } from "zod";

const REFRESH_MS = 60_000;

class SignedOutError extends Error {}

async function fetchView<T>(path: string, schema: z.ZodType<T>, signal: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal, headers: { accept: "application/json" } });
  if (response.status === 401) throw new SignedOutError();
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  return schema.parse(await response.json());
}

export interface Refreshed<T> {
  readonly view: T;
  /** True when the last refresh failed. `view` is then the last good one. */
  readonly hasFailed: boolean;
  readonly retry: () => void;
}

/** Starts from what the server rendered and refreshes every minute while the page is visible. */
export function useView<T extends { loadedAt: string }>(
  path: string,
  schema: z.ZodType<T>,
  initial: T,
): Refreshed<T> {
  const { data, error, refetch } = useQuery({
    queryKey: [path],
    queryFn: ({ signal }) => fetchView(path, schema, signal),
    initialData: initial,
    initialDataUpdatedAt: Date.parse(initial.loadedAt),
    staleTime: REFRESH_MS / 2,
    refetchInterval: REFRESH_MS,
    retry: (failures, reason) => !(reason instanceof SignedOutError) && failures < 2,
  });

  if (error instanceof SignedOutError && typeof window !== "undefined") {
    const { pathname, search } = window.location;
    window.location.assign(`/login?next=${encodeURIComponent(pathname + search)}`);
  }
  return { view: data ?? initial, hasFailed: error !== null, retry: () => void refetch() };
}

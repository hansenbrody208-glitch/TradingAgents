import "server-only";
import { DEMO_USER_ID } from "@invest/db";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getConfig } from "./env";
import { createSupabase } from "./supabase";

export interface Viewer {
  readonly userId: string;
}

/** The signature on the session is good and it belongs to the one address allowed in. */
export function isOwner(claims: { email?: string | undefined } | undefined, ownerEmail: string): boolean {
  return claims?.email?.toLowerCase() === ownerEmail;
}

/**
 * Who is asking. Every page, route and action calls this itself. The proxy also checks, but a proxy rule is one
 * edit away from missing a path.
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const config = getConfig();
  if (config.mode === "demo") return { userId: DEMO_USER_ID };
  const supabase = await createSupabase("read");
  const { data } = await supabase.auth.getClaims();
  if (!data || !isOwner(data.claims, config.settings.OWNER_EMAIL)) return null;
  return { userId: data.claims.sub };
});

export async function requireViewer(): Promise<Viewer> {
  return (await getViewer()) ?? redirect("/login");
}

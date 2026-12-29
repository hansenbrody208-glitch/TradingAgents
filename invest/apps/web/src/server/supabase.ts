import "server-only";
import { type CookieMethodsServer, createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getLiveSettings } from "./env";

/**
 * A Supabase client for one request. The browser never talks to Supabase: the session lives in cookies that
 * scripts on the page cannot read, and no Supabase key is sent to it.
 */
export function createSupabaseClient(methods: CookieMethodsServer) {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SITE_URL } = getLiveSettings();
  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: methods,
    cookieOptions: { path: "/", httpOnly: true, sameSite: "lax", secure: SITE_URL.startsWith("https:") },
  });
}

/** Pages use "read": they cannot set cookies, and the proxy has already refreshed the session by then. */
export async function createSupabase(access: "read" | "write") {
  const store = await cookies();
  return createSupabaseClient({
    getAll: () => store.getAll(),
    setAll(changes) {
      if (access === "read") return;
      for (const { name, value, options } of changes) store.set(name, value, options);
    },
  });
}

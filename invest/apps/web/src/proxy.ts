import { randomBytes } from "node:crypto";
import type { SetAllCookies } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { getConfig } from "@/server/env";
import { contentSecurityPolicy } from "@/server/security";
import { createSupabaseClient } from "@/server/supabase";
import { isOwner } from "@/server/viewer";

const PUBLIC_PATHS = new Set(["/login", "/auth/confirm", "/auth/callback"]);

type CookieChanges = Parameters<SetAllCookies>[0];

interface Session {
  readonly isSignedIn: boolean;
  readonly cookies: CookieChanges;
  readonly headers: Record<string, string>;
}

/** Renews an expiring session, and hands the new cookies to the page being rendered as well as the browser. */
async function readSession(request: NextRequest): Promise<Session> {
  const config = getConfig();
  if (config.mode === "demo") return { isSignedIn: true, cookies: [], headers: {} };

  const cookies: CookieChanges = [];
  const headers: Record<string, string> = {};
  const supabase = createSupabaseClient({
    getAll: () => request.cookies.getAll(),
    setAll(changes, cacheHeaders) {
      for (const { name, value } of changes) request.cookies.set(name, value);
      cookies.push(...changes);
      Object.assign(headers, cacheHeaders);
    },
  });
  const { data } = await supabase.auth.getClaims();
  return { isSignedIn: isOwner(data?.claims, config.settings.OWNER_EMAIL), cookies, headers };
}

function refuse(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "signed_out" }, { status: 401 });
  const login = new URL("/login", request.url);
  if (pathname !== "/") login.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(login);
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const session = await readSession(request);

  const protocol = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol;
  const policy = contentSecurityPolicy({
    nonce: randomBytes(16).toString("base64"),
    isSecure: protocol.startsWith("https"),
    isDevelopment: process.env.NODE_ENV === "development",
  });

  let response: NextResponse;
  if (session.isSignedIn || PUBLIC_PATHS.has(request.nextUrl.pathname)) {
    // Next reads the nonce from this header and puts it on its own scripts.
    const headers = new Headers(request.headers);
    headers.set("content-security-policy", policy);
    response = NextResponse.next({ request: { headers } });
  } else {
    response = refuse(request);
  }

  response.headers.set("content-security-policy", policy);
  for (const [name, value] of Object.entries(session.headers)) response.headers.set(name, value);
  for (const { name, value, options } of session.cookies) response.cookies.set(name, value, options);
  return response;
}

export const config = {
  // Everything except files that are the same for everyone.
  matcher: [
    "/((?!_next/static/|icons/|favicon\\.ico$|manifest\\.webmanifest$|offline\\.html$|robots\\.txt$|sw\\.js$).*)",
  ],
};

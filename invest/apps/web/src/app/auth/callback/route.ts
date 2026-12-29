import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { getConfig } from "@/server/env";
import { clientAddress, withinLimit } from "@/server/rate-limit";
import { createSupabase } from "@/server/supabase";

/**
 * Where Supabase's own email link ends up. It works only in the browser that asked for it, because the other half
 * of the proof is in a cookie there.
 */
export async function GET(request: NextRequest): Promise<never> {
  if (getConfig().mode === "demo") redirect("/");
  const code = request.nextUrl.searchParams.get("code");
  if (!code || !(await withinLimit("code-check-address", await clientAddress())))
    redirect("/login?problem=link");
  const supabase = await createSupabase("write");
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  redirect(error ? "/login?problem=link" : "/");
}

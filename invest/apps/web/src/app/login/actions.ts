"use server";

import type { Route } from "next";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getConfig, getLiveSettings } from "@/server/env";
import { clientAddress, withinLimit } from "@/server/rate-limit";
import { safePath } from "@/server/security";
import { createSupabase } from "@/server/supabase";

export type LoginState =
  | { readonly step: "email"; readonly error?: string }
  | { readonly step: "code"; readonly email: string; readonly error?: string };

const TOO_MANY = "Too many attempts. Try again in an hour.";
const WRONG_CODE = "That code is wrong or has expired.";
const TOO_SOON = "You asked for one less than a minute ago. Use that code, or wait a minute and ask again.";

const emailField = z
  .string()
  .trim()
  .pipe(z.email())
  .transform((email) => email.toLowerCase());
const codeField = z
  .string()
  .transform((text) => text.replace(/\s/g, ""))
  .pipe(z.string().regex(/^\d{6}$/));

/**
 * The answer is the same for every address, so this form cannot be used to find out whose account it is.
 * Only the owner's address is ever passed on to Supabase.
 */
export async function requestCode(_previous: LoginState, form: FormData): Promise<LoginState> {
  const parsed = emailField.safeParse(form.get("email"));
  if (!parsed.success) return { step: "email", error: "Enter your full email address." };
  const email = parsed.data;
  if (!(await withinLimit("code-request-again", email))) return { step: "code", email, error: TOO_SOON };

  const allowed =
    (await withinLimit("code-request-address", await clientAddress())) &&
    (await withinLimit("code-request-email", email));
  if (!allowed) return { step: "email", error: TOO_MANY };

  const { OWNER_EMAIL, SITE_URL } = getLiveSettings();
  if (email === OWNER_EMAIL) {
    const supabase = await createSupabase("write");
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: `${SITE_URL}/auth/callback` },
    });
    if (error) {
      console.error("Supabase did not send the sign-in email:", error.code ?? error.name, error.status);
      return { step: "email", error: "The email could not be sent. Try again in a few minutes." };
    }
  }
  return { step: "code", email };
}

export async function verifyCode(_previous: LoginState, form: FormData): Promise<LoginState> {
  const parsed = emailField.safeParse(form.get("email"));
  if (!parsed.success) return { step: "email" };
  const email = parsed.data;
  const code = codeField.safeParse(form.get("code"));
  if (!code.success) return { step: "code", email, error: "Enter the 6 digits from the email." };

  const allowed =
    (await withinLimit("code-check-address", await clientAddress())) &&
    (await withinLimit("code-check-email", email));
  if (!allowed) return { step: "code", email, error: TOO_MANY };

  if (email !== getLiveSettings().OWNER_EMAIL) return { step: "code", email, error: WRONG_CODE };
  const supabase = await createSupabase("write");
  const { error } = await supabase.auth.verifyOtp({ email, token: code.data, type: "email" });
  if (error) return { step: "code", email, error: WRONG_CODE };

  redirect(safePath(form.get("next")?.toString()) as Route);
}

/** The link in the email opens a page with a button that calls this. Mail scanners open links, but press nothing. */
export async function confirmLink(form: FormData): Promise<void> {
  const token = z.string().min(1).max(200).safeParse(form.get("token"));
  if (!token.success || !(await withinLimit("code-check-address", await clientAddress()))) {
    redirect("/login?problem=link");
  }
  const supabase = await createSupabase("write");
  const { error } = await supabase.auth.verifyOtp({ token_hash: token.data, type: "email" });
  redirect(error ? "/login?problem=link" : "/");
}

export async function signOut(): Promise<void> {
  if (getConfig().mode === "demo") redirect("/");
  const supabase = await createSupabase("write");
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

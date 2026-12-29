import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { Notice } from "@/components/ui/notice";
import { safePath } from "@/server/security";
import { getViewer } from "@/server/viewer";
import { requestCode, verifyCode } from "./actions";

export const metadata: Metadata = { title: "Sign in" };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  // In Demo mode there is always a viewer, so this page is never shown.
  if (await getViewer()) redirect("/");
  const { next, problem } = await searchParams;
  return (
    <AuthShell title="Sign in">
      {problem === "link" ? (
        <Notice>That link did not work. It may have expired or been used already. Ask for a new one.</Notice>
      ) : null}
      <LoginForm next={safePath(one(next))} requestCode={requestCode} verifyCode={verifyCode} />
    </AuthShell>
  );
}

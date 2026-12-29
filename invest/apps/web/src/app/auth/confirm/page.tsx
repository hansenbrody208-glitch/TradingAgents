import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { confirmLink } from "@/app/login/actions";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { getViewer } from "@/server/viewer";

export const metadata: Metadata = { title: "Finish signing in" };

/** The link in the email lands here. It takes a press to use it, because mail scanners open links by themselves. */
export default async function ConfirmPage({ searchParams }: PageProps<"/auth/confirm">) {
  if (await getViewer()) redirect("/");
  const { token_hash: token } = await searchParams;
  if (typeof token !== "string") redirect("/login?problem=link");
  return (
    <AuthShell title="Finish signing in">
      <form action={confirmLink}>
        <input type="hidden" name="token" value={token} />
        <Button type="submit" look="primary" className="w-full">
          Sign in on this device
        </Button>
      </form>
    </AuthShell>
  );
}

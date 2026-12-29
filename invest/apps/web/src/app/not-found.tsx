import Link from "next/link";

export default function NotFound() {
  return (
    <main className="px-page mx-auto max-w-prose space-y-4 py-16">
      <h1 className="text-lg font-semibold">There is no such page</h1>
      <Link href="/" className="inline-flex min-h-11 items-center text-accent underline underline-offset-4">
        Go to Home
      </Link>
    </main>
  );
}

"use client";

import { Button } from "@/components/ui/button";
import "./globals.css";

/** Shown when the outermost layout itself fails, so it has to bring its own page. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body className="font-sans">
        <main className="px-page mx-auto max-w-prose space-y-4 py-16">
          <h1 className="text-lg font-semibold">The app could not start this page</h1>
          <p className="text-sm text-soft">Nothing was changed. The server log has the reason.</p>
          <Button onClick={retry}>Try again</Button>
        </main>
      </body>
    </html>
  );
}

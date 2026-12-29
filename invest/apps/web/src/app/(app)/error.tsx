"use client";

import { Button } from "@/components/ui/button";

interface ErrorPageProps {
  readonly error: Error & { digest?: string };
  readonly retry: () => void;
}

export default function ErrorPage({ error, retry }: ErrorPageProps) {
  return (
    <div role="alert" className="max-w-prose space-y-4 py-6">
      <h1 className="text-lg font-semibold">This screen could not load</h1>
      <p className="text-sm text-soft">
        Nothing was changed. If it keeps happening, the server log has the reason
        {error.digest ? (
          <>
            , under <code>{error.digest}</code>
          </>
        ) : null}
        .
      </p>
      <Button onClick={retry}>Try again</Button>
    </div>
  );
}

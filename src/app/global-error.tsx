"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);
  return (
    <html lang="en">
      <body className="flex min-h-dvh items-center justify-center p-6 text-center">
        <div>
          <h1 className="text-2xl font-semibold">Something went wrong</h1>
          <p className="mt-2 text-ink-700">We have been told about it. Please try again.</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-6 min-h-11 rounded-lg bg-ink-950 px-5 text-white">Reload</button>
        </div>
      </body>
    </html>
  );
}

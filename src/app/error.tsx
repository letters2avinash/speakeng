"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);
  return (
    <section className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="mt-3 text-ink-700">Please try again. If it keeps happening, contact us.</p>
      <button type="button" onClick={() => reset()} className="mt-6 min-h-11 rounded-lg bg-ink-950 px-5 text-white">Try again</button>
    </section>
  );
}

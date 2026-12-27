"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

/**
 * NEXT_PUBLIC_* values are fixed at build time. When the database is not connected yet,
 * data pages cannot load, so say that plainly and skip the pointless retry button.
 */
const databaseConnected = !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);
  return (
    <section className="mx-auto max-w-md px-6 py-24 text-center">
      {databaseConnected ? (
        <>
          <h1 className="text-2xl font-semibold">Something went wrong</h1>
          <p className="mt-3 text-ink-700">Please try again. If it keeps happening, contact us.</p>
          <button type="button" onClick={() => reset()} className="mt-6 min-h-11 rounded-lg bg-ink-950 px-5 text-white">Try again</button>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-semibold">This page is not ready yet</h1>
          <p className="mt-3 text-ink-700">
            SpeakEng&apos;s database is not connected to this deployment yet, so lessons, scores, sign-in and community cannot load.
            The team is connecting it. Public pages still work.
          </p>
        </>
      )}
    </section>
  );
}

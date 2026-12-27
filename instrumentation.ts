import * as Sentry from "@sentry/nextjs";

/** Server error tracking. Does nothing unless NEXT_PUBLIC_SENTRY_DSN is set. Personal data is scrubbed in beforeSend. */
export async function register() {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    tracesSampleRate: 0.05,
    beforeSend(event) {
      // Strip request bodies, cookies and auth headers. Learners' answers and messages must never reach error tracking.
      if (event.request) {
        delete event.request.data;
        delete event.request.cookies;
        if (event.request.headers) {
          delete (event.request.headers as Record<string, string>).authorization;
          delete (event.request.headers as Record<string, string>).cookie;
        }
      }
      return event;
    },
  });
}

export const onRequestError = Sentry.captureRequestError;

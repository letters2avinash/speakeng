"use client";

import { useEffect } from "react";

/** Registers the service worker in production builds only. */
export function PwaRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* Registration can fail on http or in private modes. The app still works online. */
    });
  }, []);
  return null;
}

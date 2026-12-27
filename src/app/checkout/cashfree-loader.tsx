"use client";

import { useEffect, useRef } from "react";

type CF = { checkout: (o: { paymentSessionId: string; redirectTarget?: string }) => Promise<unknown> };
declare global {
  interface Window {
    Cashfree?: (o: { mode: "sandbox" | "production" }) => CF;
  }
}

/** Opens Cashfree's hosted checkout for a payment session. Loaded only on the checkout page. */
export function useCashfreeCheckout() {
  const loaded = useRef<Promise<void> | null>(null);
  return async (paymentSessionId: string, mode: "sandbox" | "production") => {
    if (!loaded.current) {
      loaded.current = new Promise<void>((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
        s.onload = () => resolve();
        s.onerror = () => reject(new Error("sdk"));
        document.head.appendChild(s);
      });
    }
    await loaded.current;
    const cf = window.Cashfree?.({ mode });
    if (!cf) throw new Error("sdk");
    await cf.checkout({ paymentSessionId, redirectTarget: "_self" });
  };
}

"use client";

import { useActionState, useEffect } from "react";
import { createOrderAction, type CheckoutState } from "./actions";
import { useCashfreeCheckout } from "./cashfree-loader";
import { STATE_CODES } from "@/lib/billing/gst";

export function CheckoutForm({ kind, itemId, slotId, seatType, label, priceLabel }: { kind: "plan" | "session"; itemId: string; slotId?: string; seatType?: string; label: string; priceLabel: string }) {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(createOrderAction, undefined);
  const openCheckout = useCashfreeCheckout();
  useEffect(() => {
    if (state?.ok) {
      openCheckout(state.paymentSessionId, state.mode).catch(() => undefined);
    }
  }, [state, openCheckout]);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="itemId" value={itemId} />
      {slotId && <input type="hidden" name="slotId" value={slotId} />}
      {seatType && <input type="hidden" name="seatType" value={seatType} />}
      <div className="rounded-2xl bg-ink-50 p-4">
        <p className="font-semibold">{label}</p>
        <p className="text-sm text-ink-700">{priceLabel} (includes GST at 18%)</p>
      </div>
      {state && !state.ok && <p role="alert" className="rounded-lg bg-danger-100 p-3 text-sm text-danger-600">{state.message}</p>}
      <label className="block text-sm"><span className="font-medium">Full name (for the invoice)</span>
        <input name="customerName" required minLength={2} maxLength={100} autoComplete="name" className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5" />
      </label>
      <label className="block text-sm"><span className="font-medium">Mobile number</span>
        <input name="phone" type="tel" inputMode="numeric" required pattern="[6-9][0-9]{9}" autoComplete="tel" placeholder="10 digits" className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5" />
        <span className="mt-1 block text-xs text-ink-500">Used only by our payment provider to process this payment.</span>
      </label>
      <label className="block text-sm"><span className="font-medium">State (for GST)</span>
        <select name="stateCode" required defaultValue="" className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5">
          <option value="" disabled>Choose a state</option>
          {STATE_CODES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
        </select>
      </label>
      <label className="block text-sm"><span className="font-medium">GSTIN (optional, for business invoices)</span>
        <input name="gstin" maxLength={15} className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5 uppercase" />
      </label>
      <label className="block text-sm"><span className="font-medium">Coupon code (optional)</span>
        <input name="coupon" maxLength={40} className="mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2.5 uppercase" />
      </label>
      <button disabled={pending} className="min-h-12 w-full rounded-xl bg-ink-950 px-4 py-3 font-semibold text-white disabled:opacity-60">
        {pending ? "Starting payment…" : "Pay securely"}
      </button>
      <p className="text-xs text-ink-500">Payments are processed by Cashfree Payments. Refunds follow our refund policy.</p>
    </form>
  );
}

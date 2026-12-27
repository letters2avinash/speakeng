"use client";

import { useState, useTransition } from "react";
import { createCouponAction, savePriceAction, type AdminResult } from "../actions";

const field = "mt-1 block w-full rounded-lg border border-ink-200 px-3 py-2 text-sm";

export function PriceForm({ kind, id, label, rupees, active }: { kind: "plan" | "session"; id: string; label: string; rupees: number; active: boolean }) {
  const [value, setValue] = useState(String(rupees));
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="rounded-xl border border-ink-200 p-3 text-sm">
      <p className="font-semibold">{label}</p>
      <div className="mt-2 flex items-center gap-2">
        <span>₹</span>
        <input aria-label={`${label} price in rupees`} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} className="w-28 rounded-lg border border-ink-200 px-2 py-1.5" />
        <button type="button" disabled={pending} onClick={() => start(async () => { const r: AdminResult = await savePriceAction(kind, id, Number(value), active); setMsg(r.ok ? "Saved" : r.message); })} className="min-h-9 rounded-lg border border-ink-950 px-3 text-xs font-semibold">Save</button>
      </div>
      {msg && <p className="mt-1 text-xs">{msg}</p>}
    </div>
  );
}

export function CouponForm() {
  const [r, setR] = useState<AdminResult | undefined>();
  const [pending, start] = useTransition();
  return (
    <form className="grid gap-3 rounded-2xl border border-ink-200 p-4 md:grid-cols-2" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      start(async () => setR(await createCouponAction(Object.fromEntries(f.entries()))));
    }}>
      <h3 className="font-semibold md:col-span-2">New coupon (use a percentage or a flat amount)</h3>
      <label className="text-sm">Code<input name="code" required className={field} /></label>
      <label className="text-sm">Percent off<input name="percentOff" type="number" min={1} max={100} className={field} /></label>
      <label className="text-sm">Flat amount off (₹)<input name="amountOffRupees" type="number" min={1} className={field} /></label>
      <label className="text-sm">Max uses<input name="maxRedemptions" type="number" min={1} className={field} /></label>
      <label className="text-sm">Valid until (IST date)<input name="validUntil" type="date" className={field} /></label>
      <div className="md:col-span-2"><button disabled={pending} className="min-h-11 rounded-lg bg-ink-950 px-4 text-sm font-semibold text-white">Create coupon</button> {r && <span role="status" className="text-sm">{r.ok ? "Created." : r.message}</span>}</div>
    </form>
  );
}

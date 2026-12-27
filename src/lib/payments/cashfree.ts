import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Cashfree Payments (PG API, version 2023-08-01). SANDBOX ONLY unless ALLOW_LIVE_PAYMENTS=true.
 * Secrets come from env. Nothing here logs keys or raw card data.
 */

export function cashfreeBase(env: Record<string, string | undefined> = process.env): string {
  const mode = env.CASHFREE_ENV ?? "sandbox";
  if (mode === "production") {
    if (env.ALLOW_LIVE_PAYMENTS !== "true") throw new Error("LIVE_PAYMENTS_DISABLED");
    return "https://api.cashfree.com";
  }
  return "https://sandbox.cashfree.com";
}

export function cashfreeConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return !!env.CASHFREE_APP_ID && !!env.CASHFREE_SECRET_KEY && !env.CASHFREE_APP_ID.startsWith("dummy");
}

type Fetch = typeof fetch;

function headers(env: Record<string, string | undefined>) {
  return {
    "x-client-id": env.CASHFREE_APP_ID ?? "",
    "x-client-secret": env.CASHFREE_SECRET_KEY ?? "",
    "x-api-version": env.CASHFREE_API_VERSION ?? "2023-08-01",
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}

export type CreateOrderInput = {
  orderId: string;
  amountPaise: number;
  customerId: string;
  customerPhone: string;
  customerName: string;
  returnUrl: string;
  notifyUrl: string;
  note: string;
};

export async function createCashfreeOrder(input: CreateOrderInput, opts: { env?: Record<string, string | undefined>; fetchImpl?: Fetch } = {}) {
  const env = opts.env ?? process.env;
  const doFetch = opts.fetchImpl ?? fetch;
  const res = await doFetch(`${cashfreeBase(env)}/pg/orders`, {
    method: "POST",
    headers: headers(env),
    body: JSON.stringify({
      order_id: input.orderId,
      order_amount: Number((input.amountPaise / 100).toFixed(2)),
      order_currency: "INR",
      customer_details: {
        customer_id: input.customerId.replace(/-/g, "").slice(0, 50),
        customer_phone: input.customerPhone,
        customer_name: input.customerName.slice(0, 100),
      },
      order_meta: { return_url: input.returnUrl, notify_url: input.notifyUrl },
      order_note: input.note.slice(0, 100),
    }),
  });
  if (!res.ok) throw new Error(`cashfree_create_${res.status}`);
  const body = (await res.json()) as { order_id: string; payment_session_id: string; order_status: string };
  if (!body.payment_session_id) throw new Error("cashfree_no_session");
  return { cashfreeOrderId: body.order_id, paymentSessionId: body.payment_session_id, status: body.order_status };
}

/** Server-to-server status check. Never trust the browser or a webhook body alone for money. */
export async function fetchCashfreeOrder(orderId: string, opts: { env?: Record<string, string | undefined>; fetchImpl?: Fetch } = {}) {
  const env = opts.env ?? process.env;
  const doFetch = opts.fetchImpl ?? fetch;
  const res = await doFetch(`${cashfreeBase(env)}/pg/orders/${encodeURIComponent(orderId)}`, { headers: headers(env) });
  if (!res.ok) throw new Error(`cashfree_get_${res.status}`);
  return (await res.json()) as { order_id: string; order_amount: number; order_status: string; order_currency: string };
}

/**
 * Verifies a Cashfree webhook: signature = base64(HMAC-SHA256(timestamp + rawBody, secret)).
 * Rejects timestamps more than 5 minutes away from now (replay protection).
 */
export function verifyCashfreeWebhook(input: { rawBody: string; timestamp: string | null; signature: string | null; secret: string | undefined; now?: Date }): boolean {
  if (!input.timestamp || !input.signature || !input.secret) return false;
  const ts = Number(input.timestamp);
  if (!Number.isFinite(ts)) return false;
  const now = (input.now ?? new Date()).getTime();
  const tsMs = ts > 1e12 ? ts : ts * 1000;
  if (Math.abs(now - tsMs) > 5 * 60 * 1000) return false;
  const expected = createHmac("sha256", input.secret).update(input.timestamp + input.rawBody).digest("base64");
  const a = Buffer.from(expected);
  const b = Buffer.from(input.signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

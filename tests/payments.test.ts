import { describe, it, expect } from "vitest";
import { createHmac } from "node:crypto";
import { verifyCashfreeWebhook, cashfreeBase, createCashfreeOrder, fetchCashfreeOrder, cashfreeConfigured } from "@/lib/payments/cashfree";

const SECRET = "test-webhook-secret";
const NOW = new Date("2026-06-01T10:00:00Z");
const ts = String(Math.floor(NOW.getTime() / 1000));
const body = JSON.stringify({ type: "PAYMENT_SUCCESS_WEBHOOK", data: { order: { order_id: "TE_1" } } });
const sign = (t: string, b: string, s = SECRET) => createHmac("sha256", s).update(t + b).digest("base64");

describe("Cashfree webhook signature", () => {
  it("accepts a correctly signed, fresh webhook", () => {
    expect(verifyCashfreeWebhook({ rawBody: body, timestamp: ts, signature: sign(ts, body), secret: SECRET, now: NOW })).toBe(true);
  });
  it("rejects a changed body", () => {
    expect(verifyCashfreeWebhook({ rawBody: body + " ", timestamp: ts, signature: sign(ts, body), secret: SECRET, now: NOW })).toBe(false);
  });
  it("rejects a wrong secret", () => {
    expect(verifyCashfreeWebhook({ rawBody: body, timestamp: ts, signature: sign(ts, body, "other"), secret: SECRET, now: NOW })).toBe(false);
  });
  it("rejects replays older than five minutes", () => {
    const old = String(Math.floor(NOW.getTime() / 1000) - 600);
    expect(verifyCashfreeWebhook({ rawBody: body, timestamp: old, signature: sign(old, body), secret: SECRET, now: NOW })).toBe(false);
  });
  it("rejects missing headers or secret", () => {
    expect(verifyCashfreeWebhook({ rawBody: body, timestamp: null, signature: "x", secret: SECRET, now: NOW })).toBe(false);
    expect(verifyCashfreeWebhook({ rawBody: body, timestamp: ts, signature: sign(ts, body), secret: undefined, now: NOW })).toBe(false);
  });
});

describe("Cashfree mode", () => {
  it("uses sandbox by default", () => {
    expect(cashfreeBase({})).toBe("https://sandbox.cashfree.com");
  });
  it("refuses production unless live payments are explicitly allowed", () => {
    expect(() => cashfreeBase({ CASHFREE_ENV: "production" })).toThrow(/LIVE_PAYMENTS_DISABLED/);
    expect(cashfreeBase({ CASHFREE_ENV: "production", ALLOW_LIVE_PAYMENTS: "true" })).toBe("https://api.cashfree.com");
  });
  it("treats dummy keys as not configured", () => {
    expect(cashfreeConfigured({ CASHFREE_APP_ID: "dummy_app_id", CASHFREE_SECRET_KEY: "dummy" })).toBe(false);
    expect(cashfreeConfigured({ CASHFREE_APP_ID: "123", CASHFREE_SECRET_KEY: "abc" })).toBe(true);
  });
});

describe("Cashfree calls (fake transport)", () => {
  const env = { CASHFREE_ENV: "sandbox", CASHFREE_APP_ID: "app", CASHFREE_SECRET_KEY: "sec", CASHFREE_API_VERSION: "2023-08-01" };
  it("creates an order with the amount in rupees and the version header", async () => {
    let sent: { url: string; init: RequestInit } | null = null;
    const fetchImpl = (async (url: string, init: RequestInit) => {
      sent = { url, init };
      return new Response(JSON.stringify({ order_id: "TE_1", payment_session_id: "session_x", order_status: "ACTIVE" }), { status: 200 });
    }) as typeof fetch;
    const r = await createCashfreeOrder(
      { orderId: "TE_1", amountPaise: 19900, customerId: "abc", customerPhone: "9999999999", customerName: "Asha", returnUrl: "https://x/r", notifyUrl: "https://x/n", note: "Plus" },
      { env, fetchImpl },
    );
    expect(r.paymentSessionId).toBe("session_x");
    expect(sent!.url).toBe("https://sandbox.cashfree.com/pg/orders");
    const sentBody = JSON.parse(String(sent!.init.body));
    expect(sentBody.order_amount).toBe(199);
    expect(new Headers(sent!.init.headers).get("x-api-version")).toBe("2023-08-01");
  });
  it("fails clearly when Cashfree refuses", async () => {
    const fetchImpl = (async () => new Response("{}", { status: 401 })) as typeof fetch;
    await expect(createCashfreeOrder({ orderId: "a", amountPaise: 1, customerId: "b", customerPhone: "9999999999", customerName: "c", returnUrl: "r", notifyUrl: "n", note: "" }, { env, fetchImpl })).rejects.toThrow("cashfree_create_401");
  });
  it("reads an order's status from the server side", async () => {
    const fetchImpl = (async () => new Response(JSON.stringify({ order_id: "TE_1", order_amount: 199, order_status: "PAID", order_currency: "INR" }), { status: 200 })) as typeof fetch;
    const o = await fetchCashfreeOrder("TE_1", { env, fetchImpl });
    expect(o.order_status).toBe("PAID");
  });
});

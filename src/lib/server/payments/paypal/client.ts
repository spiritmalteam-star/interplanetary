import type { PaypalConfig } from "./config.ts";

/* THE PAYPAL CLIENT — server-side OAuth, official REST endpoints, an injectable fetch (so tests never touch the network) and PayPal-Request-Id on
   every money-moving call so a retry can never move money twice. Errors are short and redacted: no tokens, no secrets, no card data. */

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

export class PaypalClient {
  private token: { v: string; exp: number } | null = null;
  constructor(private cfg: PaypalConfig, private fetcher: Fetcher = (u, i) => fetch(u, i)) {}

  private async auth(): Promise<string> {
    if (this.token && this.token.exp > Date.now() + 30_000) return this.token.v;
    const basic = Buffer.from(`${this.cfg.clientId}:${this.cfg.clientSecret}`).toString("base64");
    const res = await this.fetcher(`${this.cfg.apiBase}/v1/oauth2/token`, {
      method: "POST",
      headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials",
    });
    if (!res.ok) throw new Error(`paypal_auth_${res.status}`);
    const j = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!j.access_token) throw new Error("paypal_auth_empty");
    this.token = { v: j.access_token, exp: Date.now() + (j.expires_in ?? 300) * 1000 };
    return j.access_token;
  }

  async call<T = unknown>(method: "GET" | "POST" | "PATCH", path: string, body?: unknown, requestId?: string, extra?: Record<string, string>): Promise<{ status: number; data: T }> {
    const tok = await this.auth();
    const headers: Record<string, string> = { Authorization: `Bearer ${tok}`, "Content-Type": "application/json", ...(extra ?? {}) };
    if (requestId) headers["PayPal-Request-Id"] = requestId;
    const res = await this.fetcher(`${this.cfg.apiBase}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let data: unknown = {};
    try { data = text ? JSON.parse(text) : {}; } catch { /* non-JSON body */ }
    return { status: res.status, data: data as T };
  }

  /** read-only connectivity test: obtains a token, moves no money */
  async testConnection(): Promise<{ ok: boolean; error?: string }> {
    try { await this.auth(); return { ok: true }; } catch (e) { return { ok: false, error: e instanceof Error ? e.message : "failed" }; }
  }

  createProduct(name: string, requestId: string) { return this.call<{ id?: string }>("POST", "/v1/catalogs/products", { name: name.slice(0, 127), type: "SERVICE", category: "SOFTWARE" }, requestId); }
  createPlan(productId: string, p: { label: string; priceValue: string; currency: string; interval: "MONTH" | "YEAR" }, requestId: string) {
    return this.call<{ id?: string }>("POST", "/v1/billing/plans", {
      product_id: productId, name: p.label.slice(0, 127), status: "ACTIVE",
      billing_cycles: [{ frequency: { interval_unit: p.interval, interval_count: 1 }, tenure_type: "REGULAR", sequence: 1, total_cycles: 0, pricing_scheme: { fixed_price: { value: p.priceValue, currency_code: p.currency } } }],
      payment_preferences: { auto_bill_outstanding: true, payment_failure_threshold: 2 },
    }, requestId);
  }
  createSubscription(planId: string, o: { customId: string; returnUrl: string; cancelUrl: string }, requestId: string) {
    return this.call<{ id?: string; links?: { rel?: string; href?: string }[] }>("POST", "/v1/billing/subscriptions", {
      plan_id: planId, custom_id: o.customId,
      application_context: { brand_name: "ReflectMe", user_action: "SUBSCRIBE_NOW", return_url: o.returnUrl, cancel_url: o.cancelUrl },
    }, requestId);
  }
  getOrder(id: string) { return this.call("GET", `/v2/checkout/orders/${encodeURIComponent(id)}`); }
  getSubscription(id: string) { return this.call("GET", `/v1/billing/subscriptions/${encodeURIComponent(id)}`); }
  cancelSubscription(id: string, reason: string, requestId: string) { return this.call("POST", `/v1/billing/subscriptions/${encodeURIComponent(id)}/cancel`, { reason: reason.slice(0, 120) }, requestId); }
  getCapture(id: string) { return this.call("GET", `/v2/payments/captures/${encodeURIComponent(id)}`); }
  /** a membership charge is a PayPal "sale" (PAYMENT.SALE.COMPLETED): it is refunded by its sale id */
  refundSale(saleId: string, amountValue: string, currency: string, requestId: string) {
    return this.call("POST", `/v1/payments/sale/${encodeURIComponent(saleId)}/refund`, { amount: { total: amountValue, currency } }, requestId);
  }
  refundCapture(captureId: string, amountValue: string, currency: string, note: string, requestId: string) {
    return this.call("POST", `/v2/payments/captures/${encodeURIComponent(captureId)}/refund`, { amount: { value: amountValue, currency_code: currency }, note_to_payer: note.slice(0, 255) }, requestId);
  }
  /** the official signature check — the ONLY way an event becomes trusted */
  async verifyWebhook(headers: Record<string, string | null>, rawBody: string): Promise<boolean> {
    let event: unknown;
    try { event = JSON.parse(rawBody); } catch { return false; }
    const r = await this.call<{ verification_status?: string }>("POST", "/v1/notifications/verify-webhook-signature", {
      auth_algo: headers["paypal-auth-algo"], cert_url: headers["paypal-cert-url"], transmission_id: headers["paypal-transmission-id"],
      transmission_sig: headers["paypal-transmission-sig"], transmission_time: headers["paypal-transmission-time"], webhook_id: this.cfg.webhookId, webhook_event: event,
    });
    return r.status === 200 && r.data.verification_status === "SUCCESS";
  }
}

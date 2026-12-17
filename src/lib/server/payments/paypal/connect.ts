import { db } from "@/lib/db";
import { paypalConfig, type ConnectedIds, type PaypalConfig, type PaypalMode } from "./config";
import { PaypalClient } from "./client";

/* ------------------------------------------------------------------ */
/*  ONE-TAP PAYPAL CONNECT (founder, 2026-12-14) — the founder's       */
/*  Control Center finds or creates the house's PayPal webhook and     */
/*  learns the merchant id from PayPal itself, then keeps both in      */
/*  PlatformConfig ("paypal_connect_<mode>"). No ids to copy by hand.  */
/*  Env values (PAYPAL_<MODE>_WEBHOOK_ID / _MERCHANT_ID) still win.    */
/* ------------------------------------------------------------------ */

const keyFor = (mode: PaypalMode) => `paypal_connect_${mode}`;
let cache: { at: number; mode: PaypalMode; v: ConnectedIds | null } | null = null;

async function readConnected(mode: PaypalMode, fresh = false): Promise<ConnectedIds | null> {
  if (!fresh && cache && cache.mode === mode && Date.now() - cache.at < 60_000) return cache.v;
  let v: ConnectedIds | null = null;
  try {
    const row = await db.platformConfig.findUnique({ where: { key: keyFor(mode) } });
    const j = (row?.value ?? null) as { webhookId?: unknown; merchantId?: unknown } | null;
    if (j) v = { webhookId: typeof j.webhookId === "string" ? j.webhookId : undefined, merchantId: typeof j.merchantId === "string" ? j.merchantId : undefined };
  } catch {
    v = null;
  }
  cache = { at: Date.now(), mode, v };
  return v;
}

/** the PayPal configuration with the connected ids — every route that talks to PayPal uses this */
export async function paypalConfigLive(fresh = false): Promise<PaypalConfig> {
  const base = paypalConfig();
  return paypalConfig(process.env, await readConnected(base.mode, fresh));
}

/** the events the house listens to: one-time captures (top-ups), memberships and their charges, refunds and reversals */
const EVENTS = [
  "CHECKOUT.ORDER.APPROVED",
  "PAYMENT.CAPTURE.COMPLETED",
  "PAYMENT.CAPTURE.DENIED",
  "PAYMENT.CAPTURE.PENDING",
  "PAYMENT.CAPTURE.REFUNDED",
  "PAYMENT.CAPTURE.REVERSED",
  "PAYMENT.SALE.COMPLETED",
  "PAYMENT.SALE.REFUNDED",
  "PAYMENT.SALE.REVERSED",
  "BILLING.SUBSCRIPTION.ACTIVATED",
  "BILLING.SUBSCRIPTION.UPDATED",
  "BILLING.SUBSCRIPTION.CANCELLED",
  "BILLING.SUBSCRIPTION.SUSPENDED",
  "BILLING.SUBSCRIPTION.EXPIRED",
  "BILLING.SUBSCRIPTION.PAYMENT.FAILED",
  "CUSTOMER.DISPUTE.CREATED",
  "CUSTOMER.DISPUTE.UPDATED",
  "CUSTOMER.DISPUTE.RESOLVED",
];
export const WEBHOOK_EVENTS = EVENTS;

export interface ConnectResult {
  ok: boolean;
  mode: PaypalMode;
  webhookId?: string;
  webhookCreated?: boolean;
  merchantId?: string;
  error?: string;
}

/** find or create the webhook for `${origin}/api/webhooks/paypal`, learn the merchant id, keep both */
export async function connectPaypal(origin: string, actor: string): Promise<ConnectResult> {
  const base = paypalConfig();
  const mode = base.mode;
  if (!base.clientId || !base.clientSecret) return { ok: false, mode, error: "The PayPal client id and secret are not set." };
  const client = new PaypalClient(base);
  let url = `${origin.replace(/\/+$/, "")}/api/webhooks/paypal`;
  /* PayPal never follows a redirect: if this address redirects (reflectme.space → www.reflectme.space), register the final one */
  try {
    const probe = await fetch(url, { method: "POST", redirect: "manual", body: "{}", headers: { "content-type": "application/json" } });
    const loc = probe.status >= 300 && probe.status < 400 ? probe.headers.get("location") : null;
    if (loc) url = `${new URL(loc, url).origin}/api/webhooks/paypal`;
  } catch { /* keep the address as given */ }
  if (!url.startsWith("https://")) return { ok: false, mode, error: "PayPal webhooks need an https address — connect from the live site." };

  /* 1 · the webhook: reuse the one already pointing here, else create it */
  const list = await client.call<{ webhooks?: { id?: string; url?: string }[] }>("GET", "/v1/notifications/webhooks");
  if (list.status === 401 || list.status === 403) return { ok: false, mode, error: "PayPal refused the credentials." };
  let webhookId = list.data.webhooks?.find((w) => w.url === url)?.id;
  let webhookCreated = false;
  if (webhookId) {
    /* an older webhook keeps its old event list: bring it up to the events the house listens to now */
    const patched = await client.call("PATCH", `/v1/notifications/webhooks/${encodeURIComponent(webhookId)}`, [
      { op: "replace", path: "/event_types", value: EVENTS.map((name) => ({ name })) },
    ]);
    if (patched.status >= 300) console.error(`[paypal/connect] webhook events not updated (${patched.status})`);
  }
  if (!webhookId) {
    const made = await client.call<{ id?: string; message?: string }>("POST", "/v1/notifications/webhooks", {
      url,
      event_types: EVENTS.map((name) => ({ name })),
    });
    if (!made.data.id) return { ok: false, mode, error: `PayPal did not create the webhook (${made.status}).` };
    webhookId = made.data.id;
    webhookCreated = true;
  }

  /* 2 · the merchant id: PayPal names the payee of an order — a 1.00 order that is never approved charges nothing and expires */
  const order = await client.call<{ purchase_units?: { payee?: { merchant_id?: string } }[] }>(
    "POST",
    "/v2/checkout/orders",
    { intent: "CAPTURE", purchase_units: [{ amount: { currency_code: "EUR", value: "1.00" }, description: "ReflectMe connection check (never charged)" }] },
    `rm-connect-${mode}-${Date.now()}`,
    { Prefer: "return=representation" }
  );
  const merchantId = order.data.purchase_units?.[0]?.payee?.merchant_id;
  if (!merchantId) return { ok: false, mode, webhookId, webhookCreated, error: `PayPal did not name the merchant (${order.status}).` };

  await db.platformConfig.upsert({
    where: { key: keyFor(mode) },
    create: { key: keyFor(mode), value: { webhookId, merchantId, url, at: new Date().toISOString() }, updatedBy: actor },
    update: { value: { webhookId, merchantId, url, at: new Date().toISOString() }, updatedBy: actor },
  });
  cache = null;
  return { ok: true, mode, webhookId, webhookCreated, merchantId };
}

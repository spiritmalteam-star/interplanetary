import { paypalAllowance } from "@/lib/server/payments/mode";
import { parseMinor } from "@/lib/server/payments/paypal/money";
import { paypalConfig } from "@/lib/server/payments/paypal/config";
/* ------------------------------------------------------------------ */
/*  THE PAYPAL PROVIDER — the vault's PayPal door, wrapped honestly.   */
/*  The keys live only in the env vault; the browser never sees one.   */
/*  Three honest verbs: configured, order, capture. Nothing else.      */
/* ------------------------------------------------------------------ */

/** true only when the founder's payment switch AND the credentials agree
    (see payments/mode.ts) — keys alone never open a charging path */
export function paypalConfigured(): boolean {
  return paypalAllowance().ok;
}

/** the API of the world the switchboard names (sandbox unless PAYPAL_MODE=live with the live keys) */
function apiBase(): string {
  return paypalConfig().apiBase;
}

/** which world this server takes money in — recorded on every purchase so a sandbox order is never confirmed against live */
export function paypalWorld(): "sandbox" | "live" {
  return paypalConfig().mode;
}

interface TokenVerdict {
  ok: boolean;
  token?: string;
  error?: string;
}

let cachedToken: { token: string; at: number; key: string } | null = null;

async function accessToken(): Promise<TokenVerdict> {
  /* the same key breathes for a little under an hour — cache five minutes */
  const cfg = paypalConfig();
  const id = cfg.clientId;
  const secret = cfg.clientSecret;
  const key = `${cfg.mode}:${id.slice(0, 8)}`;
  if (cachedToken && cachedToken.key === key && Date.now() - cachedToken.at < 5 * 60 * 1000) {
    return { ok: true, token: cachedToken.token };
  }
  if (!id || !secret) return { ok: false, error: `paypal ${cfg.mode} credentials are not set` };
  try {
    const res = await fetch(`${apiBase()}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
    });
    const raw = await res.text();
    if (!res.ok) {
      return { ok: false, error: `paypal auth rested (${res.status}): ${raw.slice(0, 200)}` };
    }
    const data = JSON.parse(raw) as { access_token?: string };
    if (!data.access_token) {
      return { ok: false, error: "paypal answered without a key" };
    }
    cachedToken = { token: data.access_token, at: Date.now(), key };
    return { ok: true, token: data.access_token };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "paypal auth failed" };
  }
}

export interface PaypalOrderInput {
  amountCents: number;
  currency: string;
  label: string;
  sku: string;
  localRef: string;
  returnUrl: string;
  cancelUrl: string;
}

export interface PaypalOrder {
  ok: boolean;
  orderId?: string;
  approveUrl?: string;
  error?: string;
}

export async function createPaypalOrder(
  input: PaypalOrderInput
): Promise<PaypalOrder> {
  const auth = await accessToken();
  if (!auth.ok || !auth.token) {
    return { ok: false, error: auth.error ?? "paypal auth failed" };
  }
  const amount = (input.amountCents / 100).toFixed(2);
  try {
    const res = await fetch(`${apiBase()}/v2/checkout/orders`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${auth.token}`,
        "Content-Type": "application/json",
        "PayPal-Request-Id": `ord-${input.localRef}`,
      },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [
          {
            custom_id: input.localRef,
            description: input.label.slice(0, 127),
            invoice_id: `me-${input.localRef}`.slice(0, 127),
            amount: {
              currency_code: input.currency.toUpperCase(),
              value: amount,
            },
          },
        ],
        application_context: {
          brand_name: "ReflectMe",
          user_action: "PAY_NOW",
          return_url: input.returnUrl,
          cancel_url: input.cancelUrl,
        },
      }),
    });
    const raw = await res.text();
    if (!res.ok) {
      return { ok: false, error: `paypal order rested (${res.status}): ${raw.slice(0, 200)}` };
    }
    const order = JSON.parse(raw) as {
      id?: string;
      links?: { rel: string; href: string }[];
    };
    const approve = order.links?.find(
      (l) => l.rel === "approve" || l.rel === "payer-action"
    );
    if (!order.id || !approve) {
      return { ok: false, error: "paypal answered without an approval door" };
    }
    return { ok: true, orderId: order.id, approveUrl: approve.href };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "paypal order failed" };
  }
}

export type CaptureState = "completed" | "pending" | "declined" | "not_approved" | "error";

export interface PaypalCapture {
  ok: boolean;
  /** completed = the money landed; pending = PayPal holds it for review (credited when it clears) */
  state: CaptureState;
  completed?: boolean;
  captureId?: string;
  amountMinor?: number;
  currency?: string;
  /** why PayPal holds a PENDING capture (e.g. RECEIVING_PREFERENCE_MANDATES_MANUAL_ACTION, PENDING_REVIEW) */
  reason?: string;
  error?: string;
}

type CaptureJson = {
  status?: string;
  purchase_units?: {
    payments?: {
      captures?: { id?: string; status?: string; status_details?: { reason?: string }; amount?: { value?: string; currency_code?: string } }[];
    };
  }[];
};

/** read PayPal's own capture record from an order body (never from the browser, never from the event) */
function readCapture(body: CaptureJson): PaypalCapture {
  const caps = body.purchase_units?.flatMap((u) => u.payments?.captures ?? []) ?? [];
  const cap = caps.find((c) => c.status === "COMPLETED") ?? caps.find((c) => c.status === "PENDING") ?? caps[0];
  if (!cap) {
    if (body.status === "APPROVED" || body.status === "CREATED" || body.status === "PAYER_ACTION_REQUIRED") return { ok: false, state: "not_approved" };
    return { ok: false, state: "error", error: `paypal order ${body.status ?? "unknown"} without a capture` };
  }
  const currency = (cap.amount?.currency_code ?? "").toUpperCase();
  const amountMinor = cap.amount?.value && currency ? parseMinor(cap.amount.value, currency) ?? undefined : undefined;
  const state: CaptureState = cap.status === "COMPLETED" ? "completed" : cap.status === "PENDING" ? "pending" : "declined";
  return { ok: state === "completed" || state === "pending", state, completed: state === "completed", captureId: cap.id, amountMinor, currency, reason: cap.status_details?.reason };
}

/** the order as PayPal holds it now: its capture state, amount and currency */
export async function readPaypalOrder(orderId: string): Promise<PaypalCapture> {
  const auth = await accessToken();
  if (!auth.ok || !auth.token) return { ok: false, state: "error", error: auth.error ?? "paypal auth failed" };
  try {
    const res = await fetch(`${apiBase()}/v2/checkout/orders/${encodeURIComponent(orderId)}`, { headers: { Authorization: `Bearer ${auth.token}` } });
    if (!res.ok) return { ok: false, state: "error", error: `paypal read rested (${res.status})` };
    return readCapture((await res.json()) as CaptureJson);
  } catch (err) {
    return { ok: false, state: "error", error: err instanceof Error ? err.message : "paypal read failed" };
  }
}

/** capture an approved order. The PayPal-Request-Id makes a repeated capture return the first answer instead of charging twice;
    an order captured before (ALREADY_CAPTURED) is read back so its real amount is still verified. */
export async function capturePaypalOrder(orderId: string): Promise<PaypalCapture> {
  const auth = await accessToken();
  if (!auth.ok || !auth.token) return { ok: false, state: "error", error: auth.error ?? "paypal auth failed" };
  try {
    const res = await fetch(`${apiBase()}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${auth.token}`,
        "Content-Type": "application/json",
        "PayPal-Request-Id": `cap-${orderId}`.slice(0, 108),
        Prefer: "return=representation",
      },
    });
    const raw = await res.text();
    let body: CaptureJson = {};
    try { body = JSON.parse(raw); } catch { /* the raw words stand */ }
    if (!res.ok) {
      if (/ORDER_ALREADY_CAPTURED/i.test(raw)) return readPaypalOrder(orderId);
      if (/INSTRUMENT_DECLINED/i.test(raw)) return { ok: false, state: "declined", error: "the payment method was declined" };
      if (/ORDER_NOT_APPROVED|PAYER_ACTION_REQUIRED/i.test(raw)) return { ok: false, state: "not_approved" };
      return { ok: false, state: "error", error: `paypal capture rested (${res.status}): ${raw.slice(0, 200)}` };
    }
    return readCapture(body);
  } catch (err) {
    return { ok: false, state: "error", error: err instanceof Error ? err.message : "paypal capture failed" };
  }
}

export async function paypalOrderStatus(
  orderId: string
): Promise<{ ok: boolean; completed?: boolean; error?: string }> {
  const r = await readPaypalOrder(orderId);
  return r.state === "error" ? { ok: false, error: r.error } : { ok: true, completed: r.state === "completed" };
}

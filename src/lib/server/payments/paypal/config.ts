/* ------------------------------------------------------------------ */
/*  THE PAYPAL SWITCHBOARD — configuration read from the server's env  */
/*  only. Everything defaults OFF. Sandbox and live are separate       */
/*  credentials, separate webhook ids, separate merchants; live also   */
/*  needs the founder's explicit approval flag. Secrets never leave    */
/*  this module except to the PayPal client; status() is masked.       */
/* ------------------------------------------------------------------ */

type Env = Record<string, string | undefined>;
export type PaypalMode = "sandbox" | "live";

export interface PaypalConfig {
  mode: PaypalMode;
  paymentsEnabled: boolean;
  membershipsEnabled: boolean;
  liveApproved: boolean;
  clientId: string;
  clientSecret: string;
  webhookId: string;
  merchantId: string;
  apiBase: string;
  /** every reason a purchase path cannot open yet */
  missing: string[];
  /** true only when credentials, the mode and the founder's flags all agree */
  ready: boolean;
}

const on = (v: string | undefined) => (v ?? "").trim().toLowerCase() === "true";

/** the webhook id and merchant id the founder's one-tap connect found (PlatformConfig "paypal_connect_<mode>") — env wins */
export interface ConnectedIds { webhookId?: string; merchantId?: string }

export function paypalConfig(env: Env = process.env, connected: ConnectedIds | null = null): PaypalConfig {
  const legacyEnv = (env.PAYPAL_ENV ?? "").trim().toLowerCase();
  const raw = (env.PAYPAL_MODE ?? legacyEnv ?? "").trim().toLowerCase();
  const mode: PaypalMode = raw === "live" ? "live" : "sandbox";
  /* both switches must name the same world: PAYPAL_MODE and the older PAYPAL_ENV may never disagree */
  const conflict = Boolean(legacyEnv && env.PAYPAL_MODE && legacyEnv !== (env.PAYPAL_MODE ?? "").trim().toLowerCase());
  const P = mode === "live" ? "PAYPAL_LIVE_" : "PAYPAL_SANDBOX_";
  /* SANDBOX ISOLATION — the older single-credential names (PAYPAL_CLIENT_ID / _SECRET) are sandbox keys and are read ONLY in
     sandbox mode: live money is taken exclusively with PAYPAL_LIVE_CLIENT_ID / PAYPAL_LIVE_CLIENT_SECRET, so a test key can
     never reach the live API and a live key can never be mistaken for a test one. */
  const legacyOk = mode === "sandbox" && (legacyEnv || "sandbox") === "sandbox";
  const clientId = (env[`${P}CLIENT_ID`] ?? (legacyOk ? env.PAYPAL_CLIENT_ID : "") ?? "").trim();
  const clientSecret = (env[`${P}CLIENT_SECRET`] ?? (legacyOk ? env.PAYPAL_CLIENT_SECRET : "") ?? "").trim();
  const webhookId = (env[`${P}WEBHOOK_ID`] ?? connected?.webhookId ?? "").trim();
  const merchantId = (env[`${P}MERCHANT_ID`] ?? connected?.merchantId ?? "").trim();
  const paymentsEnabled = on(env.PAYPAL_PAYMENTS_ENABLED);
  const membershipsEnabled = on(env.PAYPAL_MEMBERSHIPS_ENABLED);
  const liveApproved = on(env.PAYPAL_LIVE_APPROVED);
  const missing: string[] = [];
  if (!clientId) missing.push(`${P}CLIENT_ID`);
  if (!clientSecret) missing.push(`${P}CLIENT_SECRET`);
  if (!webhookId) missing.push(`${P}WEBHOOK_ID`);
  if (!merchantId) missing.push(`${P}MERCHANT_ID`);
  if (mode === "live" && !liveApproved) missing.push("PAYPAL_LIVE_APPROVED");
  if (conflict) missing.push("PAYPAL_MODE and PAYPAL_ENV disagree");
  return {
    mode,
    paymentsEnabled,
    membershipsEnabled,
    liveApproved,
    clientId,
    clientSecret,
    webhookId,
    merchantId,
    apiBase: mode === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com",
    missing,
    ready: missing.length === 0,
  };
}

/** may NEW money be taken (one-time credits)? Cancellations, refunds, webhooks and reconciliation never consult this. */
export function purchasesOpen(c: PaypalConfig = paypalConfig()): boolean {
  return c.ready && c.paymentsEnabled;
}
export function membershipsOpen(c: PaypalConfig = paypalConfig()): boolean {
  return c.ready && c.membershipsEnabled;
}

/** the founder's view: what is set, never what it is */
export function paypalStatus(c: PaypalConfig = paypalConfig()) {
  const set = (v: string) => (v ? "set" : "missing");
  return {
    mode: c.mode,
    paymentsEnabled: c.paymentsEnabled,
    membershipsEnabled: c.membershipsEnabled,
    liveApproved: c.liveApproved,
    credentials: { clientId: set(c.clientId), clientSecret: set(c.clientSecret), webhookId: set(c.webhookId), merchantId: set(c.merchantId) },
    missing: c.missing,
    ready: c.ready,
    purchasesOpen: purchasesOpen(c),
    membershipsOpen: membershipsOpen(c),
  };
}

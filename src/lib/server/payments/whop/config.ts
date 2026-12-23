/* ------------------------------------------------------------------ */
/*  THE WHOP SWITCHBOARD — env only. Everything defaults OFF.          */
/*  Sandbox and production are separate worlds (separate keys,         */
/*  business, product and plan ids). Secrets never leave this module   */
/*  except to the Whop client; whopStatus() reports names, not values. */
/*  Pure: no imports from the app, so unit tests can load it directly. */
/* ------------------------------------------------------------------ */

import { PROPOSED_PLANS as HOUSE_PLANS } from "../paypal/subscriptions.ts";

type Env = Record<string, string | undefined>;
export type WhopEnvironment = "sandbox" | "production";

/** one versioned plan. A price or credit change is a NEW version: an agreed version is never edited. */
export interface WhopPlan {
  key: "explorer" | "expansion" | "infinite-explorer";
  version: number;
  label: string;
  /** the env var that names this plan's Whop id in the current environment */
  envVar: string;
  /** the production plan id given by the founder (used only when the env var is empty AND the environment is production) */
  productionPlanId: string;
  priceMinor: number;
  currency: "EUR";
  creditsPerPeriod: number;
  periodDays: 30;
}

/* ONE SET OF PLANS (founder, 2026-12-23): Whop sells only the house's own membership plans — the same keys, prices and credits as
   PayPal (paypal/subscriptions.ts PROPOSED_PLANS). Nothing here creates, publishes or edits a plan on Whop; it only maps the house
   plans to the plan ids the founder already made there. */
const WHOP_IDS: Record<string, { envVar: string; productionPlanId: string }> = {
  explorer: { envVar: "WHOP_EXPLORER_PLAN_ID", productionPlanId: "plan_zE3g5izTwBraE" },
  expansion: { envVar: "WHOP_EXPANSION_PLAN_ID", productionPlanId: "plan_voirT2eb4CbMV" },
  "infinite-explorer": { envVar: "WHOP_INFINITE_EXPLORER_PLAN_ID", productionPlanId: "plan_Exaa2UteIBvX5" },
};

export const WHOP_PLANS: WhopPlan[] = HOUSE_PLANS.filter((p) => WHOP_IDS[p.key]).map((p) => ({
  key: p.key as WhopPlan["key"],
  version: p.version,
  label: p.label,
  envVar: WHOP_IDS[p.key].envVar,
  productionPlanId: WHOP_IDS[p.key].productionPlanId,
  priceMinor: p.priceMinor,
  currency: p.currency as "EUR",
  creditsPerPeriod: p.creditsPerPeriod,
  periodDays: 30,
}));

/** the founder's older $29.99 plans: never grant ReflectMe access through them; their events are kept for review only */
export const LEGACY_WHOP_PLAN_IDS = ["plan_yy9k9l1AjPAmG", "plan_dRYkG6svV5MRj"];

export const PRODUCTION_ACCOUNT_ID = "biz_oNXnrK7m1W5jvS";
export const PRODUCTION_PRODUCT_ID = "prod_cMOXeG4z3lwit";

export interface WhopConfig {
  environment: WhopEnvironment;
  apiBase: string;
  /** where the OIDC discovery document is read (it names the real endpoints) */
  discoveryUrl: string;
  apiKey: string;
  clientId: string;
  clientSecret: string;
  webhookSecret: string;
  accountId: string;
  productId: string;
  redirectUri: string;
  /** plan id -> plan, for this environment only */
  plans: Record<string, WhopPlan>;
  authEnabled: boolean;
  checkoutEnabled: boolean;
  membershipsEnabled: boolean;
  /** problems that keep a door shut (names only, never values) */
  missing: string[];
  authReady: boolean;
  checkoutReady: boolean;
  webhookReady: boolean;
}

const on = (v: string | undefined) => (v ?? "").trim().toLowerCase() === "true";
const val = (v: string | undefined) => (v ?? "").trim();

export function whopConfig(env: Env = process.env): WhopConfig {
  const environment: WhopEnvironment = val(env.WHOP_ENVIRONMENT).toLowerCase() === "production" ? "production" : "sandbox";
  const prod = environment === "production";
  const host = prod ? "https://api.whop.com" : "https://sandbox-api.whop.com";
  const accountId = val(env.WHOP_ACCOUNT_ID) || (prod ? PRODUCTION_ACCOUNT_ID : "");
  const productId = val(env.WHOP_PRODUCT_ID) || (prod ? PRODUCTION_PRODUCT_ID : "");
  const missing: string[] = [];
  const plans: Record<string, WhopPlan> = {};
  for (const p of WHOP_PLANS) {
    const id = val(env[p.envVar]) || (prod ? p.productionPlanId : "");
    if (!id) { missing.push(p.envVar); continue; }
    if (LEGACY_WHOP_PLAN_IDS.includes(id)) { missing.push(`${p.envVar} (a legacy plan id is refused)`); continue; }
    if (plans[id]) { missing.push(`${p.envVar} (duplicate plan id)`); continue; }
    plans[id] = p;
  }
  const apiKey = val(env.WHOP_API_KEY);
  const clientId = val(env.WHOP_CLIENT_ID);
  const clientSecret = val(env.WHOP_CLIENT_SECRET);
  const webhookSecret = val(env.WHOP_WEBHOOK_SECRET);
  const redirectUri = val(env.WHOP_OAUTH_REDIRECT_URI);
  if (!apiKey) missing.push("WHOP_API_KEY");
  if (!clientId) missing.push("WHOP_CLIENT_ID");
  if (!webhookSecret) missing.push("WHOP_WEBHOOK_SECRET");
  if (!accountId) missing.push("WHOP_ACCOUNT_ID");
  if (!productId) missing.push("WHOP_PRODUCT_ID");
  if (!redirectUri) missing.push("WHOP_OAUTH_REDIRECT_URI");
  else if (!/^https:\/\/[^/]+\/api\/auth\/whop\/callback$/.test(redirectUri) && !/^http:\/\/localhost(:\d+)?\/api\/auth\/whop\/callback$/.test(redirectUri)) missing.push("WHOP_OAUTH_REDIRECT_URI (must end in /api/auth/whop/callback)");
  const authEnabled = on(env.WHOP_AUTH_ENABLED);
  const checkoutEnabled = on(env.WHOP_CHECKOUT_ENABLED);
  const membershipsEnabled = on(env.WHOP_MEMBERSHIPS_ENABLED);
  const redirectOk = !!redirectUri && !missing.some((m) => m.startsWith("WHOP_OAUTH_REDIRECT_URI"));
  const plansOk = Object.keys(plans).length === WHOP_PLANS.length;
  return {
    environment,
    apiBase: `${host}/api/v1`,
    discoveryUrl: `${host}/.well-known/openid-configuration`,
    apiKey,
    clientId,
    clientSecret,
    webhookSecret,
    accountId,
    productId,
    redirectUri,
    plans,
    authEnabled,
    checkoutEnabled,
    membershipsEnabled,
    missing,
    authReady: authEnabled && !!clientId && redirectOk,
    checkoutReady: checkoutEnabled && !!apiKey && !!accountId && !!productId && plansOk && !!webhookSecret,
    /* the webhook door stays open whenever it can verify: reconciliation never waits for checkout */
    webhookReady: !!webhookSecret && !!accountId && !!productId,
  };
}

/** the plan a key names in this environment (with its Whop id), or null */
export function planByKey(c: WhopConfig, key: string): { planId: string; plan: WhopPlan } | null {
  for (const [planId, plan] of Object.entries(c.plans)) if (plan.key === key) return { planId, plan };
  return null;
}

/** masked status for the founder: which names are set, never their values */
export function whopStatus(c: WhopConfig = whopConfig()) {
  const set = (v: string) => (v ? "set" : "missing");
  return {
    environment: c.environment,
    flags: { auth: c.authEnabled, checkout: c.checkoutEnabled, memberships: c.membershipsEnabled },
    credentials: { WHOP_API_KEY: set(c.apiKey), WHOP_CLIENT_ID: set(c.clientId), WHOP_CLIENT_SECRET: set(c.clientSecret), WHOP_WEBHOOK_SECRET: set(c.webhookSecret) },
    accountId: c.accountId || null,
    productId: c.productId || null,
    plans: WHOP_PLANS.map((p) => ({ key: p.key, version: p.version, label: p.label, priceMinor: p.priceMinor, currency: p.currency, creditsPerPeriod: p.creditsPerPeriod, periodDays: p.periodDays, planId: Object.entries(c.plans).find(([, x]) => x.key === p.key)?.[0] ?? null })),
    legacyPlanIds: LEGACY_WHOP_PLAN_IDS,
    redirectUri: c.redirectUri || null,
    missing: c.missing,
    authReady: c.authReady,
    checkoutReady: c.checkoutReady,
    webhookReady: c.webhookReady,
  };
}

/** the founder's emergency switches (PlatformConfig "whop_switches"): they can only CLOSE a door the env opened, never open one */
export interface WhopSwitches { authOff?: boolean; checkoutOff?: boolean }
export function effectiveDoors(c: WhopConfig, s: WhopSwitches | null) {
  return { auth: c.authReady && !s?.authOff, checkout: c.checkoutReady && !s?.checkoutOff };
}

import { parseMinor } from "../paypal/money.ts";
import type { WhopConfig, WhopPlan } from "./config.ts";
import { LEGACY_WHOP_PLAN_IDS, WHOP_PLANS } from "./config.ts";

/* ------------------------------------------------------------------ */
/*  THE WHOP EVENT ENGINE — a verified Whop webhook, once.             */
/*                                                                     */
/*  · Dedup by the webhook id first (Whop delivers at least once, in   */
/*    any order). Then every fact is READ BACK from Whop's API: the    */
/*    event body is a hint, never the truth about money or access.     */
/*  · Only OUR business, OUR product and OUR three mapped plans count. */
/*    Legacy plans and foreign businesses are recorded for the founder */
/*    and change nothing.                                              */
/*  · Credits are granted for a PAID payment whose amount and currency */
/*    match the plan version, exactly once per payment id. Activation, */
/*    failed or pending payments never grant.                          */
/*  · The owner comes from OUR rows: a server-created checkout          */
/*    (correlation id) or a Whop identity already bound to an account. */
/*    Otherwise the membership waits, unclaimed, until that Whop user  */
/*    signs in — and its paid periods are credited then, once.         */
/*  · Refunds and lost disputes take unspent credits back through the  */
/*    house's existing recovery (never below zero; the rest is an      */
/*    exception for the founder).                                      */
/* ------------------------------------------------------------------ */

/* ---------- what we read from Whop (normalized) ---------- */

export interface WMembership {
  id: string;
  status: string; // trialing | active | past_due | completed | canceled | expired | unresolved
  whopUserId: string | null;
  productId: string;
  variantId: string;
  accountId: string;
  cancelAtPeriodEnd: boolean;
  periodStart: string | null;
  periodEnd: string | null;
  metadata: Record<string, unknown>;
}

export interface WPayment {
  id: string;
  status: string; // draft | open | authorized | paid | pending | uncollectible | unresolved | void
  substatus: string | null;
  membershipId: string | null;
  whopUserId: string | null;
  productId: string;
  variantId: string;
  accountId: string;
  billingReason: string | null;
  currency: string; // UPPER
  totalMinor: number | null;
  subtotalMinor: number | null;
  afterFeesMinor: number | null;
  refundedMinor: number;
  paidAt: string | null;
  metadata: Record<string, unknown>;
}

export interface WRefund { id: string; paymentId: string; status: string; amountMinor: number | null; currency: string }
export interface WDispute { id: string; paymentId: string; status: string; amountMinor: number | null; currency: string; reason: string }

export interface WhopApi {
  membership(id: string): Promise<WMembership | null>;
  payment(id: string): Promise<WPayment | null>;
  refund(id: string): Promise<WRefund | null>;
  dispute(id: string): Promise<WDispute | null>;
}

/* ---------- what we keep ---------- */

export interface MemRow {
  membershipId: string;
  whopUserId: string | null;
  userId: string | null;
  planId: string;
  planKey: string;
  planVersion: number;
  status: string;
  cancelAtPeriodEnd: boolean;
  periodStart: Date | null;
  periodEnd: Date | null;
  correlationId: string | null;
  environment: string;
  /** set when the payer's Whop account differs from the account bound to the ReflectMe user, or another provider is also active */
  note: string | null;
}

export type PayVerdict = "credited" | "awaiting_claim" | "review" | "not_paid" | "sandbox_hold";

export interface PayRow {
  paymentId: string;
  membershipId: string | null;
  whopUserId: string | null;
  userId: string | null;
  planKey: string;
  planVersion: number;
  status: string;
  substatus: string | null;
  billingReason: string | null;
  amountMinor: number;
  currency: string;
  feeMinor: number | null;
  refundedMinor: number;
  creditsGranted: number;
  creditsRecovered: number;
  verdict: PayVerdict;
  disputed: boolean;
  periodStart: Date | null;
  periodEnd: Date | null;
  paidAt: Date | null;
  environment: string;
  note: string | null;
}

export interface WhopEventIn { id: string; type: string; data?: Record<string, unknown>; account_id?: string; company_id?: string; timestamp?: string }

export interface WhopStore {
  recordEvent(e: { webhookId: string; type: string; resourceId: string | null; payload: unknown }): Promise<"new" | "duplicate">;
  finishEvent(webhookId: string, status: "processed" | "ignored" | "failed", note?: string): Promise<void>;
  checkout(correlationId: string): Promise<{ userId: string; planKey: string } | null>;
  completeCheckout(correlationId: string, membershipId: string): Promise<void>;
  userForWhopId(whopUserId: string): Promise<string | null>;
  membership(membershipId: string): Promise<MemRow | null>;
  saveMembership(row: MemRow): Promise<void>;
  unclaimedMemberships(whopUserId: string): Promise<MemRow[]>;
  payment(paymentId: string): Promise<PayRow | null>;
  savePayment(row: PayRow): Promise<void>;
  paymentsOf(membershipId: string): Promise<PayRow[]>;
  /** credit one payment, atomically and once (keyed to the payment id). Returns "duplicate" when it was already credited. */
  grantPayment(p: { paymentId: string; userId: string; credits: number; planKey: string; planVersion: number; amountMinor: number; currency: string; membershipId: string | null }): Promise<"granted" | "duplicate">;
  recordRefund(r: { refundId: string; paymentId: string; amountMinor: number; currency: string; status: string }): Promise<"new" | "duplicate">;
  refundedSoFar(paymentId: string): Promise<number>;
  /** take back the unspent credits a refund or a lost dispute owes (existing recovery; never below zero). Returns credits recovered. */
  recoverCredits(r: { key: string; paymentId: string; userId: string; grantedCredits: number; purchaseMinor: number; refundedCumulativeMinor: number; kind: "refund" | "reversal" }): Promise<number>;
  /** another provider (PayPal) membership is active for this user */
  otherProviderActive(userId: string): Promise<boolean>;
  /** a review item for the founder (legacy plan, foreign business, amount mismatch, duplicate recurring, payer mismatch) */
  flag(kind: string, ref: string, note: string): Promise<void>;
}

export interface EngineConfig {
  accountId: string;
  productId: string;
  plans: Record<string, WhopPlan>;
  environment: string;
  /** false on a PRODUCTION deployment running the Whop SANDBOX: play money is recorded, never credited (previews use the preview database) */
  grantsAllowed: boolean;
}
/** sandbox purchases never grant anything on the production deployment */
export const sandboxBlocked = (environment: string, vercelEnv: string | undefined) => environment !== "production" && (vercelEnv ?? "") === "production";
export const engineConfig = (c: WhopConfig, vercelEnv: string | undefined = process.env.VERCEL_ENV): EngineConfig => ({ accountId: c.accountId, productId: c.productId, plans: c.plans, environment: c.environment, grantsAllowed: !sandboxBlocked(c.environment, vercelEnv) });

/* ---------- helpers ---------- */

const str = (v: unknown) => (typeof v === "string" ? v : "");
const date = (s: string | null | undefined) => {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** a Money object ({ amount: "9.99", currency: "eur" }) or a bare decimal string, in minor units */
export function moneyMinor(m: unknown, currency: string): number | null {
  if (m === null || m === undefined) return null;
  if (typeof m === "string" || typeof m === "number") return parseMinor(String(m), currency);
  if (typeof m === "object") {
    const o = m as { amount?: unknown; currency?: unknown };
    const cur = str(o.currency) || currency;
    return o.amount === undefined || o.amount === null ? null : parseMinor(String(o.amount), cur);
  }
  return null;
}

/* the API objects (plain JSON from the SDK) -> our shapes. Both the current (`variant_id`, `account`) and older (`plan_id`, `company_id`) names are read. */
export function normalizeMembership(raw: Record<string, unknown>): WMembership {
  const account = (raw.account ?? raw.company ?? {}) as Record<string, unknown>;
  return {
    id: str(raw.id),
    status: str(raw.status),
    whopUserId: str(raw.user_id) || str((raw.user as Record<string, unknown> | undefined)?.id) || null,
    productId: str(raw.product_id) || str((raw.product as Record<string, unknown> | undefined)?.id),
    variantId: str(raw.variant_id) || str(raw.plan_id) || str((raw.plan as Record<string, unknown> | undefined)?.id),
    accountId: str(account.id) || str(raw.account_id) || str(raw.company_id),
    cancelAtPeriodEnd: raw.cancel_at_period_end === true,
    periodStart: str(raw.current_period_start) || null,
    periodEnd: str(raw.current_period_end) || null,
    metadata: raw.metadata && typeof raw.metadata === "object" ? (raw.metadata as Record<string, unknown>) : {},
  };
}

export function normalizePayment(raw: Record<string, unknown>): WPayment {
  const currency = (str(raw.currency) || str((raw.total as Record<string, unknown> | undefined)?.currency) || "eur").toUpperCase();
  return {
    id: str(raw.id),
    status: str(raw.status),
    substatus: str(raw.substatus) || null,
    membershipId: str(raw.membership_id) || str((raw.membership as Record<string, unknown> | undefined)?.id) || null,
    whopUserId: str((raw.user as Record<string, unknown> | undefined)?.id) || str(raw.user_id) || null,
    productId: str(raw.product_id) || str((raw.product as Record<string, unknown> | undefined)?.id),
    variantId: str(raw.variant_id) || str(raw.plan_id) || str((raw.plan as Record<string, unknown> | undefined)?.id),
    accountId: str(raw.account_id) || str(raw.company_id) || str((raw.account as Record<string, unknown> | undefined)?.id),
    billingReason: str(raw.billing_reason) || null,
    currency,
    totalMinor: moneyMinor(raw.total, currency),
    subtotalMinor: moneyMinor(raw.subtotal, currency),
    afterFeesMinor: moneyMinor(raw.amount_after_fees, currency),
    refundedMinor: moneyMinor(raw.refunded_amount, currency) ?? 0,
    paidAt: str(raw.paid_at) || null,
    metadata: raw.metadata && typeof raw.metadata === "object" ? (raw.metadata as Record<string, unknown>) : {},
  };
}

export function normalizeRefund(raw: Record<string, unknown>): WRefund {
  const amount = (raw.amount ?? null) as { currency?: string } | null;
  const currency = (str(amount?.currency) || "eur").toUpperCase();
  return { id: str(raw.id), paymentId: str(raw.payment_id) || str((raw.payment as Record<string, unknown> | undefined)?.id), status: str(raw.status), amountMinor: moneyMinor(raw.amount, currency), currency };
}

export function normalizeDispute(raw: Record<string, unknown>): WDispute {
  const currency = (str(raw.currency) || "eur").toUpperCase();
  /* a dispute's amount is a plain number in whole units of its currency */
  const n = typeof raw.amount === "number" ? raw.amount : Number(raw.amount);
  return { id: str(raw.id), paymentId: str((raw.payment as Record<string, unknown> | undefined)?.id) || str(raw.payment_id), status: str(raw.status), amountMinor: Number.isFinite(n) ? Math.round(n * 100) : null, currency, reason: str(raw.reason) };
}

/** a membership's status that opens the door to its tier */
export const memberHasAccess = (status: string) => status === "active" || status === "trialing";

const OPEN_DISPUTE = new Set(["needs_response", "warning_needs_response", "under_review", "warning_under_review", "generating_response"]);
const WON_DISPUTE = new Set(["won", "prevented", "warning_closed"]);

type Out = { status: "processed" | "ignored"; note?: string };

/** is this object ours (business + product), and which of our plans is it */
function placement(cfg: EngineConfig, o: { accountId: string; productId: string; variantId: string }): { ok: true; planId: string; plan: WhopPlan } | { ok: false; why: "foreign" | "legacy" | "unknown_plan" } {
  if (o.accountId && o.accountId !== cfg.accountId) return { ok: false, why: "foreign" };
  if (LEGACY_WHOP_PLAN_IDS.includes(o.variantId)) return { ok: false, why: "legacy" };
  if (o.productId !== cfg.productId) return { ok: false, why: "foreign" };
  const plan = cfg.plans[o.variantId];
  if (!plan) return { ok: false, why: "unknown_plan" };
  return { ok: true, planId: o.variantId, plan };
}

/* ---------- the engine ---------- */

export async function handleWhopEvent(store: WhopStore, api: WhopApi, cfg: EngineConfig, ev: WhopEventIn): Promise<"processed" | "ignored" | "duplicate" | "failed"> {
  const data = (ev.data ?? {}) as Record<string, unknown>;
  const resourceId = str(data.id) || null;
  const seen = await store.recordEvent({ webhookId: ev.id, type: ev.type, resourceId, payload: redact(ev) });
  if (seen === "duplicate") return "duplicate";
  try {
    const envelopeAccount = str(ev.account_id) || str(ev.company_id);
    let out: Out;
    if (envelopeAccount && envelopeAccount !== cfg.accountId) {
      /* another business's event (e.g. the separate Mirror Entity business) never touches ReflectMe */
      out = { status: "ignored", note: "foreign business" };
    } else out = await apply(store, api, cfg, ev.type, data);
    await store.finishEvent(ev.id, out.status, out.note);
    return out.status;
  } catch (e) {
    await store.finishEvent(ev.id, "failed", e instanceof Error ? e.message.slice(0, 200) : "failed");
    return "failed";
  }
}

/** keep the event for the founder without personal data beyond ids (emails, names, addresses and phone numbers are dropped) */
export function redact(ev: unknown): unknown {
  const DROP = /^(email|name|first_name|last_name|username|phone|phone_number|address|shipping_address|billing_address|billing_details|ip|ip_address|card_brand|card_last4|last4|picture|profile_picture|bio)$/i;
  const walk = (v: unknown, depth: number): unknown => {
    if (depth > 6 || v === null || typeof v !== "object") return v;
    if (Array.isArray(v)) return v.slice(0, 20).map((x) => walk(x, depth + 1));
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      if (DROP.test(k)) continue;
      out[k] = walk(x, depth + 1);
    }
    return out;
  };
  return walk(ev, 0);
}

async function apply(store: WhopStore, api: WhopApi, cfg: EngineConfig, type: string, data: Record<string, unknown>): Promise<Out> {
  switch (type) {
    case "membership.activated":
    case "membership.updated":
    case "membership.trial_ending_soon": {
      const r = await syncMembership(store, api, cfg, str(data.id));
      if (!r.ok) return { status: "ignored", note: r.note };
      /* a membership that becomes active with paid periods already on record (out-of-order delivery) settles them now */
      if (r.row.userId) await settleAwaiting(store, r.row);
      return { status: "processed", note: `membership ${r.row.status}${r.row.userId ? "" : " (unclaimed)"}` };
    }
    case "payment.succeeded":
    case "payment.failed":
    case "payment.pending":
    case "payment.requires_action":
    case "payment.authorized":
    case "payment.canceled":
    case "payment.created":
      return syncPayment(store, api, cfg, str(data.id));
    case "refund.created":
    case "refund.updated":
      return syncRefund(store, api, str(data.id));
    case "dispute.created":
    case "dispute.updated":
      return syncDispute(store, api, str(data.id));
    default:
      return { status: "ignored", note: "unsupported event type" };
  }
}

/** read the membership from Whop and keep it; the owner is decided by OUR rows only, and never changes once set */
export async function syncMembership(store: WhopStore, api: WhopApi, cfg: EngineConfig, membershipId: string): Promise<{ ok: true; row: MemRow } | { ok: false; note: string }> {
  if (!/^mem_/.test(membershipId)) return { ok: false, note: "no membership id" };
  const m = await api.membership(membershipId);
  if (!m) throw new Error("membership not readable yet; Whop will retry");
  const where = placement(cfg, m);
  if (!where.ok) {
    if (where.why === "legacy") await store.flag("legacy_plan", m.id, `membership on legacy plan ${m.variantId} — no ReflectMe access; founder review`);
    if (where.why === "unknown_plan") await store.flag("unknown_plan", m.id, `membership on an unmapped plan ${m.variantId}`);
    return { ok: false, note: where.why };
  }
  const prev = await store.membership(m.id);
  let userId = prev?.userId ?? null;
  let correlationId = prev?.correlationId ?? null;
  let note = prev?.note ?? null;
  if (!userId) {
    const corr = str(m.metadata.rm_c);
    const ck = corr ? await store.checkout(corr) : null;
    if (ck && str(m.metadata.rm_u) === ck.userId) {
      userId = ck.userId;
      correlationId = corr;
      await store.completeCheckout(corr, m.id);
      /* the payer used a Whop account other than the one bound to this ReflectMe account: the server-made checkout decides; noted */
      const bound = m.whopUserId ? await store.userForWhopId(m.whopUserId) : null;
      if (bound && bound !== userId) {
        note = "payer's Whop account is bound to another ReflectMe account";
        await store.flag("payer_mismatch", m.id, note);
      }
    } else if (m.whopUserId) {
      userId = await store.userForWhopId(m.whopUserId);
    }
  }
  if (userId && memberHasAccess(m.status) && (await store.otherProviderActive(userId))) {
    note = "another provider's membership is also active (no automatic cancellation)";
    await store.flag("duplicate_recurring", m.id, note);
  }
  const row: MemRow = {
    membershipId: m.id,
    whopUserId: m.whopUserId,
    userId,
    planId: where.planId,
    planKey: where.plan.key,
    planVersion: where.plan.version,
    status: m.status,
    cancelAtPeriodEnd: m.cancelAtPeriodEnd,
    periodStart: date(m.periodStart),
    periodEnd: date(m.periodEnd),
    correlationId,
    environment: cfg.environment,
    note,
  };
  await store.saveMembership(row);
  return { ok: true, row };
}

/** read the payment from Whop, keep it, and credit it once when it is paid, ours, and matches the plan version */
export async function syncPayment(store: WhopStore, api: WhopApi, cfg: EngineConfig, paymentId: string): Promise<Out> {
  if (!/^pay_/.test(paymentId)) return { status: "ignored", note: "no payment id" };
  const p = await api.payment(paymentId);
  if (!p) throw new Error("payment not readable yet; Whop will retry");
  const where = placement(cfg, p);
  if (!where.ok) {
    if (where.why === "legacy") await store.flag("legacy_plan", p.id, `payment on legacy plan ${p.variantId} — no credits; founder review`);
    return { status: "ignored", note: where.why };
  }
  const mem = p.membershipId ? await syncMembership(store, api, cfg, p.membershipId) : null;
  const memRow = mem && mem.ok ? mem.row : null;
  const prev = await store.payment(p.id);
  const plan = where.plan;
  const amountMinor = p.totalMinor ?? p.subtotalMinor ?? 0;
  const paid = p.status === "paid";
  const priceOk = p.currency === plan.currency && (p.subtotalMinor === plan.priceMinor || p.totalMinor === plan.priceMinor);
  const userId = prev?.userId ?? memRow?.userId ?? null;
  const verdict: PayVerdict = prev?.verdict === "credited" ? "credited" : !paid ? "not_paid" : !priceOk ? "review" : !cfg.grantsAllowed ? "sandbox_hold" : userId ? "credited" : "awaiting_claim";
  const row: PayRow = {
    paymentId: p.id,
    membershipId: p.membershipId,
    whopUserId: p.whopUserId,
    userId,
    planKey: plan.key,
    planVersion: plan.version,
    status: p.status,
    substatus: p.substatus,
    billingReason: p.billingReason,
    amountMinor,
    currency: p.currency,
    feeMinor: p.totalMinor !== null && p.afterFeesMinor !== null ? Math.max(0, p.totalMinor - p.afterFeesMinor) : prev?.feeMinor ?? null,
    refundedMinor: Math.max(prev?.refundedMinor ?? 0, p.refundedMinor),
    creditsGranted: prev?.creditsGranted ?? 0,
    creditsRecovered: prev?.creditsRecovered ?? 0,
    verdict,
    disputed: prev?.disputed ?? false,
    periodStart: memRow?.periodStart ?? prev?.periodStart ?? null,
    periodEnd: memRow?.periodEnd ?? prev?.periodEnd ?? null,
    paidAt: date(p.paidAt) ?? prev?.paidAt ?? null,
    environment: cfg.environment,
    note: prev?.note ?? null,
  };
  if (paid && !priceOk && prev?.verdict !== "credited") {
    row.note = `amount ${amountMinor} ${p.currency} does not match ${plan.label} v${plan.version} (${plan.priceMinor} ${plan.currency}) — no credits`;
    await store.flag("amount_mismatch", p.id, row.note);
  }
  await store.savePayment(row);
  if (verdict === "credited" && userId && row.creditsGranted === 0) {
    await creditOnce(store, row, userId);
    return { status: "processed", note: "credited once" };
  }
  return { status: "processed", note: verdict };
}

async function creditOnce(store: WhopStore, row: PayRow, userId: string): Promise<void> {
  /* the credits come from OUR plan map, keyed by version: never from the event or from Whop */
  const plan = { credits: creditsFor(row.planKey, row.planVersion) };
  const g = await store.grantPayment({ paymentId: row.paymentId, userId, credits: plan.credits, planKey: row.planKey, planVersion: row.planVersion, amountMinor: row.amountMinor, currency: row.currency, membershipId: row.membershipId });
  if (g === "granted") await store.savePayment({ ...row, userId, verdict: "credited", creditsGranted: plan.credits });
}

/* the credits of a plan version (the versions live in config; a new version adds a row there) */
export function creditsFor(key: string, version: number): number {
  return WHOP_PLANS.find((p) => p.key === key && p.version === version)?.creditsPerPeriod ?? 0;
}

/** paid periods that waited for an owner are credited, once each */
async function settleAwaiting(store: WhopStore, mem: MemRow): Promise<number> {
  if (!mem.userId) return 0;
  let n = 0;
  for (const p of await store.paymentsOf(mem.membershipId)) {
    if (p.verdict === "awaiting_claim" && p.creditsGranted === 0) {
      await creditOnce(store, { ...p, userId: mem.userId }, mem.userId);
      n++;
    }
  }
  return n;
}

/** FLOW A — bought on Whop first, signed in later: the Whop user's unclaimed memberships become this account's, and their paid periods are credited once */
export async function claimForUser(store: WhopStore, userId: string, whopUserId: string): Promise<{ memberships: number; payments: number }> {
  let memberships = 0;
  let payments = 0;
  for (const m of await store.unclaimedMemberships(whopUserId)) {
    if (m.userId) continue;
    const row = { ...m, userId };
    if (memberHasAccess(row.status) && (await store.otherProviderActive(userId))) {
      row.note = "another provider's membership is also active (no automatic cancellation)";
      await store.flag("duplicate_recurring", m.membershipId, row.note);
    }
    await store.saveMembership(row);
    memberships++;
    payments += await settleAwaiting(store, row);
  }
  return { memberships, payments };
}

async function syncRefund(store: WhopStore, api: WhopApi, refundId: string): Promise<Out> {
  if (!/^rf_/.test(refundId)) return { status: "ignored", note: "no refund id" };
  const r = await api.refund(refundId);
  if (!r) throw new Error("refund not readable yet; Whop will retry");
  const pay = r.paymentId ? await store.payment(r.paymentId) : null;
  if (!pay) return { status: "ignored", note: "refund of a payment we do not hold" };
  if (r.status !== "succeeded") return { status: "processed", note: `refund ${r.status}; nothing changes yet` };
  if (r.amountMinor === null || r.currency !== pay.currency) throw new Error("refund amount/currency unreadable");
  await store.recordRefund({ refundId: r.id, paymentId: pay.paymentId, amountMinor: r.amountMinor, currency: r.currency, status: r.status });
  const total = Math.min(pay.amountMinor, await store.refundedSoFar(pay.paymentId));
  let recovered = 0;
  if (pay.userId && pay.creditsGranted > 0) {
    recovered = await store.recoverCredits({ key: `whop:refund:${r.id}`, paymentId: pay.paymentId, userId: pay.userId, grantedCredits: pay.creditsGranted, purchaseMinor: pay.amountMinor, refundedCumulativeMinor: total, kind: "refund" });
  }
  await store.savePayment({ ...pay, refundedMinor: total, creditsRecovered: pay.creditsRecovered + recovered, substatus: total >= pay.amountMinor ? "refunded" : "partially_refunded" });
  return { status: "processed", note: `refund recorded (${total}/${pay.amountMinor})` };
}

async function syncDispute(store: WhopStore, api: WhopApi, disputeId: string): Promise<Out> {
  if (!disputeId) return { status: "ignored", note: "no dispute id" };
  const d = await api.dispute(disputeId);
  if (!d) throw new Error("dispute not readable yet; Whop will retry");
  const pay = d.paymentId ? await store.payment(d.paymentId) : null;
  if (!pay) return { status: "ignored", note: "dispute on a payment we do not hold" };
  if (OPEN_DISPUTE.has(d.status)) {
    /* a claim alone takes nothing from anyone */
    await store.savePayment({ ...pay, disputed: true, note: `dispute ${d.id} ${d.status} (${d.reason})` });
    return { status: "processed", note: `dispute ${d.status}` };
  }
  if (WON_DISPUTE.has(d.status)) {
    await store.savePayment({ ...pay, disputed: false, note: `dispute ${d.id} ${d.status}` });
    return { status: "processed", note: `dispute ${d.status}` };
  }
  if (d.status === "lost") {
    let recovered = 0;
    if (pay.userId && pay.creditsGranted > 0) {
      const refunded = await store.refundedSoFar(pay.paymentId);
      recovered = await store.recoverCredits({ key: `whop:dispute:${d.id}`, paymentId: pay.paymentId, userId: pay.userId, grantedCredits: pay.creditsGranted, purchaseMinor: pay.amountMinor, refundedCumulativeMinor: Math.min(pay.amountMinor, refunded + (d.amountMinor ?? pay.amountMinor)), kind: "reversal" });
    }
    await store.savePayment({ ...pay, disputed: false, substatus: "dispute_lost", creditsRecovered: pay.creditsRecovered + recovered, note: `dispute ${d.id} lost` });
    return { status: "processed", note: "dispute lost" };
  }
  return { status: "ignored", note: `dispute status ${d.status}` };
}

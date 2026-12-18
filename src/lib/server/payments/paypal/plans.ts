import type { PaypalClient } from "./client.ts";
import { formatMinor } from "./money.ts";
import { consentTerms, PROPOSED_PLANS, type PlanVersion } from "./subscriptions.ts";

/* MEMBERSHIP PLAN DESK — the founder approves a version (price, currency, credits per period) and provisions it once with PayPal; only an approved,
   provisioned version can be subscribed to, and a subscription is bound to the snapshot it was agreed under. Everything here takes injected deps so it
   is exercised without a network or a database. */

export interface StoredPlan extends PlanVersion { providerProductId: string | null; providerPlanId: string | null }

export interface PlanStore {
  list(): Promise<StoredPlan[]>;
  upsertApproved(p: PlanVersion, actor: string): Promise<void>;
  setProvider(key: string, version: number, ids: { providerProductId: string; providerPlanId: string }): Promise<void>;
  createSubscription(s: { userId: string; providerSubId: string; plan: StoredPlan }): Promise<void>;
  activeSubscriptionFor(userId: string): Promise<boolean>;
}

/** the founder's approval: only a proposed key, with a price he states, becomes a new immutable version */
export async function approvePlan(store: PlanStore, input: { key: string; priceMinor?: number; creditsPerPeriod?: number }, actor: string): Promise<{ ok: true; plan: PlanVersion } | { ok: false; reason: "unknown_plan" | "bad_price" }> {
  const base = PROPOSED_PLANS.find((p) => p.key === input.key);
  if (!base) return { ok: false, reason: "unknown_plan" };
  const priceMinor = input.priceMinor ?? base.priceMinor;
  const creditsPerPeriod = input.creditsPerPeriod ?? base.creditsPerPeriod;
  if (!Number.isInteger(priceMinor) || priceMinor < 100 || priceMinor > 100_000 || !Number.isInteger(creditsPerPeriod) || creditsPerPeriod < 1) return { ok: false, reason: "bad_price" };
  const existing = (await store.list()).filter((p) => p.key === base.key);
  const version = existing.reduce((m, p) => Math.max(m, p.version), 0) + 1;
  const plan: PlanVersion = { ...base, priceMinor, creditsPerPeriod, version, approved: true };
  await store.upsertApproved(plan, actor);
  return { ok: true, plan };
}

/** create the PayPal product and billing plan for an approved, not-yet-provisioned version (idempotent per version) */
export async function provisionPlan(store: PlanStore, client: Pick<PaypalClient, "createProduct" | "createPlan">, key: string, version: number): Promise<{ ok: true } | { ok: false; reason: "not_found" | "not_approved" | "already" | "provider_error" }> {
  const p = (await store.list()).find((x) => x.key === key && x.version === version);
  if (!p) return { ok: false, reason: "not_found" };
  if (!p.approved) return { ok: false, reason: "not_approved" };
  if (p.providerPlanId) return { ok: false, reason: "already" };
  const prod = await client.createProduct(`ReflectMe ${p.label}`, `prod-${key}-${version}`);
  const productId = prod.data.id;
  if (prod.status >= 300 || !productId) return { ok: false, reason: "provider_error" };
  const plan = await client.createPlan(productId, { label: `${p.label} (v${p.version})`, priceValue: (p.priceMinor / 100).toFixed(2), currency: p.currency, interval: p.interval }, `plan-${key}-${version}`);
  if (plan.status >= 300 || !plan.data.id) return { ok: false, reason: "provider_error" };
  await store.setProvider(key, version, { providerProductId: productId, providerPlanId: plan.data.id });
  return { ok: true };
}

/** what a visitor sees: sellable versions with their consent terms; unapproved proposals are shown as such and can never be bought */
export async function publicOffers(store: PlanStore | null, opts: { provisionOnDemand?: boolean } = {}) {
  const stored = store ? await store.list().catch(() => []) : [];
  return PROPOSED_PLANS.map((proposal) => {
    /* an approved version is sellable once it has this world's PayPal plan — or, when the house provisions on demand, as soon as it is approved */
    const live = stored.filter((p) => p.key === proposal.key && p.approved && (p.providerPlanId || opts.provisionOnDemand)).sort((a, b) => b.version - a.version)[0];
    const p = live ?? proposal;
    const t = consentTerms(p);
    return { key: p.key, label: p.label, version: p.version, sellable: Boolean(live), price: formatMinor(t.amountMinor, t.currency), currency: t.currency, interval: t.interval, creditsPerPeriod: t.creditsPerPeriod, renews: t.renews, cancelAnytime: t.cancelAnytime };
  });
}

/** begin a subscription: one live membership at a time, the snapshot recorded BEFORE the member leaves for PayPal */
export async function startSubscription(store: PlanStore, client: Pick<PaypalClient, "createSubscription">, o: { userId: string; key: string; origin: string; consent: boolean }): Promise<{ ok: true; approvalUrl: string } | { ok: false; reason: "consent" | "not_sellable" | "already_member" | "provider_error" }> {
  if (!o.consent) return { ok: false, reason: "consent" };
  const plan = (await store.list()).filter((p) => p.key === o.key && p.approved && p.providerPlanId).sort((a, b) => b.version - a.version)[0];
  if (!plan || !plan.providerPlanId) return { ok: false, reason: "not_sellable" };
  if (await store.activeSubscriptionFor(o.userId)) return { ok: false, reason: "already_member" };
  const r = await client.createSubscription(plan.providerPlanId, { customId: o.userId, returnUrl: `${o.origin}/?room=profile&membership=return`, cancelUrl: `${o.origin}/?room=profile&membership=cancelled` }, `sub-${o.userId}-${plan.key}-${plan.version}-${Math.floor(Date.now() / 600_000)}`);
  const href = r.data.links?.find((l) => l.rel === "approve")?.href;
  if (r.status >= 300 || !r.data.id || !href || !/^https:\/\/([a-z0-9-]+\.)*paypal\.com\//i.test(href)) {
    /* the founder can read why in the logs (never a secret: PayPal's own error name and debug id) */
    const d = r.data as unknown as { name?: string; message?: string; debug_id?: string; details?: { issue?: string }[] };
    console.error("[paypal] subscription refused:", r.status, d?.name ?? "", d?.details?.[0]?.issue ?? d?.message ?? "", d?.debug_id ?? "");
    return { ok: false, reason: "provider_error" };
  }
  await store.createSubscription({ userId: o.userId, providerSubId: r.data.id, plan });
  return { ok: true, approvalUrl: href };
}

/** the newest approved version of a plan that has no PayPal plan yet in this world — provisioned on the first member's choice */
export async function provisionIfMissing(store: PlanStore, client: Pick<PaypalClient, "createProduct" | "createPlan">, key: string): Promise<boolean> {
  const latest = (await store.list()).filter((p) => p.key === key && p.approved).sort((a, b) => b.version - a.version)[0];
  if (!latest) return false;
  if (latest.providerPlanId) return true;
  const r = await provisionPlan(store, client, key, latest.version);
  if (!r.ok) console.error("[paypal] could not provision plan in this world:", key, latest.version, r.reason);
  return r.ok;
}

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHmac, generateKeyPairSync, sign as cryptoSign } from "node:crypto";
import { unwrapWebhook } from "@whop/sdk/helpers";
import { whopConfig, planByKey, effectiveDoors, whopStatus, LEGACY_WHOP_PLAN_IDS, WHOP_PLANS } from "../../src/lib/server/payments/whop/config.ts";
import { handleWhopEvent, claimForUser, normalizeMembership, normalizePayment, normalizeDispute, moneyMinor, redact, engineConfig } from "../../src/lib/server/payments/whop/engine.ts";
import { pkcePair, pkceChallenge, sealOAuthCookie, openOAuthCookie, authorizeUrl, tokenRequestBody, verifyIdToken, decideWhopSignIn, mayUnlink, discoveryLooksRight, whopPlaceholderEmail, isWhopPlaceholderEmail } from "../../src/lib/server/whop/oauth-core.ts";

/* ---------------- fixtures ---------------- */

const PROD_ENV = { WHOP_ENVIRONMENT: "production", WHOP_API_KEY: "k", WHOP_CLIENT_ID: "app_abc", WHOP_WEBHOOK_SECRET: "ws_test", WHOP_OAUTH_REDIRECT_URI: "https://www.reflectme.space/api/auth/whop/callback" };
const cfgFull = (extra = {}) => whopConfig({ ...PROD_ENV, ...extra });
const ACC = "biz_oNXnrK7m1W5jvS";
const PROD = "prod_cMOXeG4z3lwit";
const EXPLORER = "plan_zE3g5izTwBraE";
const INFINITE = "plan_Exaa2UteIBvX5";

function memoryStore() {
  const s = { events: new Map(), checkouts: new Map(), identities: new Map(), mems: new Map(), pays: new Map(), refunds: new Map(), wallet: new Map(), grants: [], recoveries: [], flags: [], paypalActive: new Set() };
  const store = {
    async recordEvent(e) {
      const ex = s.events.get(e.webhookId);
      if (ex && (ex.status === "processed" || ex.status === "ignored")) return "duplicate";
      s.events.set(e.webhookId, { ...e, status: "received" });
      return "new";
    },
    async finishEvent(id, status, note) { s.events.get(id).status = status; s.events.get(id).note = note; },
    async checkout(c) { return s.checkouts.get(c) ?? null; },
    async completeCheckout(c, m) { s.checkouts.get(c).membershipId = m; },
    async userForWhopId(w) { return s.identities.get(w) ?? null; },
    async membership(id) { return s.mems.get(id) ?? null; },
    async saveMembership(r) { const prev = s.mems.get(r.membershipId); s.mems.set(r.membershipId, { ...r, userId: prev?.userId ?? r.userId }); },
    async unclaimedMemberships(w) { return [...s.mems.values()].filter((m) => m.whopUserId === w && !m.userId); },
    async payment(id) { return s.pays.get(id) ?? null; },
    async savePayment(r) { s.pays.set(r.paymentId, { ...r }); },
    async paymentsOf(m) { return [...s.pays.values()].filter((p) => p.membershipId === m); },
    async grantPayment(p) {
      if (s.grants.some((g) => g.paymentId === p.paymentId)) return "duplicate";
      s.grants.push(p);
      s.wallet.set(p.userId, (s.wallet.get(p.userId) ?? 0) + p.credits);
      const row = s.pays.get(p.paymentId);
      s.pays.set(p.paymentId, { ...row, creditsGranted: p.credits, verdict: "credited", userId: p.userId });
      return "granted";
    },
    async recordRefund(r) { if (s.refunds.has(r.refundId)) return "duplicate"; s.refunds.set(r.refundId, r); return "new"; },
    async refundedSoFar(pid) { return [...s.refunds.values()].filter((r) => r.paymentId === pid).reduce((a, r) => a + r.amountMinor, 0); },
    async recoverCredits(r) {
      if (s.recoveries.some((x) => x.key === r.key)) return 0;
      const already = s.recoveries.filter((x) => x.paymentId === r.paymentId).reduce((a, x) => a + x.owed, 0);
      const target = Math.floor((r.grantedCredits * Math.min(r.refundedCumulativeMinor, r.purchaseMinor)) / r.purchaseMinor);
      const owed = Math.max(0, target - already);
      const bal = s.wallet.get(r.userId) ?? 0;
      const take = Math.min(owed, bal);
      s.wallet.set(r.userId, bal - take); // never below zero
      s.recoveries.push({ ...r, owed, take, exception: owed - take });
      return take;
    },
    async otherProviderActive(u) { return s.paypalActive.has(u); },
    async flag(kind, ref, note) { s.flags.push({ kind, ref, note }); },
  };
  return { s, store };
}

function fakeApi() {
  const a = { mems: new Map(), pays: new Map(), refunds: new Map(), disputes: new Map(), calls: 0 };
  const api = {
    async membership(id) { a.calls++; return a.mems.get(id) ?? null; },
    async payment(id) { a.calls++; return a.pays.get(id) ?? null; },
    async refund(id) { return a.refunds.get(id) ?? null; },
    async dispute(id) { return a.disputes.get(id) ?? null; },
  };
  return { a, api };
}

const mem = (o = {}) => normalizeMembership({ id: "mem_1", status: "active", user_id: "user_buyer1", product_id: PROD, variant_id: EXPLORER, account: { id: ACC }, cancel_at_period_end: false, current_period_start: "2026-12-01T00:00:00Z", current_period_end: "2026-12-31T00:00:00Z", metadata: {}, ...o });
const pay = (o = {}) => normalizePayment({ id: "pay_1", status: "paid", substatus: "succeeded", membership_id: "mem_1", user: { id: "user_buyer1" }, product_id: PROD, variant_id: EXPLORER, account_id: ACC, billing_reason: "subscription_create", currency: "eur", total: { amount: "9.99", currency: "eur" }, subtotal: { amount: "9.99", currency: "eur" }, amount_after_fees: { amount: "9.20", currency: "eur" }, paid_at: "2026-12-01T00:00:01Z", metadata: {}, ...o });
const ev = (id, type, dataId, extra = {}) => ({ id, type, data: { id: dataId }, account_id: ACC, ...extra });

function world() {
  const { s, store } = memoryStore();
  const { a, api } = fakeApi();
  const cfg = engineConfig(cfgFull());
  return { s, store, a, api, cfg, run: (e) => handleWhopEvent(store, api, cfg, e) };
}

/* ---------------- configuration ---------------- */

test("every Whop door defaults to closed; flags must be the literal true", () => {
  const c = whopConfig({});
  assert.equal(c.authEnabled, false);
  assert.equal(c.checkoutEnabled, false);
  assert.equal(c.membershipsEnabled, false);
  assert.equal(c.authReady, false);
  assert.equal(c.checkoutReady, false);
  assert.equal(c.environment, "sandbox");
  assert.equal(whopConfig({ ...PROD_ENV, WHOP_AUTH_ENABLED: "yes" }).authEnabled, false);
});

test("sandbox never borrows production ids; production knows the founder's plan map", () => {
  const sb = whopConfig({ WHOP_API_KEY: "k" });
  assert.equal(Object.keys(sb.plans).length, 0);
  assert.equal(sb.accountId, "");
  assert.match(sb.apiBase, /sandbox-api\.whop\.com/);
  const p = cfgFull();
  assert.equal(p.plans[EXPLORER].creditsPerPeriod, 800);
  assert.equal(planByKey(p, "expansion").plan.creditsPerPeriod, 1700);
  assert.equal(planByKey(p, "infinite-explorer").planId, INFINITE);
  assert.equal(planByKey(p, "infinite-explorer").plan.priceMinor, 4999);
});

test("Whop sells only the house's own plans: same keys, prices, currency and credits as the membership plans", async () => {
  const { PROPOSED_PLANS } = await import("../../src/lib/server/payments/paypal/subscriptions.ts");
  assert.deepEqual(
    WHOP_PLANS.map((p) => [p.key, p.version, p.priceMinor, p.currency, p.creditsPerPeriod]),
    PROPOSED_PLANS.map((p) => [p.key, p.version, p.priceMinor, p.currency, p.creditsPerPeriod])
  );
  /* nothing in the Whop code creates or edits a plan on Whop */
  for (const f of ["src/lib/server/payments/whop/client.ts", "src/lib/server/payments/whop/engine.ts", "src/app/api/admin/founder/whop/route.ts"]) {
    assert.doesNotMatch(readFileSync(new URL(`../../${f}`, import.meta.url), "utf8"), /\.(plans|variants|products)\.(create|update|delete)\(/);
  }
});

test("a legacy plan id can never be mapped as a ReflectMe plan", () => {
  const c = cfgFull({ WHOP_EXPLORER_PLAN_ID: LEGACY_WHOP_PLAN_IDS[0] });
  assert.equal(c.plans[LEGACY_WHOP_PLAN_IDS[0]], undefined);
  assert.ok(c.missing.some((m) => m.includes("legacy")));
});

const ALL_ON = { WHOP_AUTH_ENABLED: "true", WHOP_MEMBERSHIPS_ENABLED: "true", WHOP_CHECKOUT_ENABLED: "true" };

test("emergency switches only close doors; masked status never carries a secret", () => {
  const c = cfgFull(ALL_ON);
  assert.deepEqual(effectiveDoors(c, null, { tables: true }), { auth: true, memberships: true, checkout: true });
  assert.deepEqual(effectiveDoors(c, { authOff: true, checkoutOff: true }, { tables: true }), { auth: false, memberships: true, checkout: false });
  assert.deepEqual(effectiveDoors(cfgFull(), { authOff: false }, { tables: true }), { auth: false, memberships: false, checkout: false });
  const text = JSON.stringify(whopStatus(cfgFull({ WHOP_API_KEY: "sk_super_secret_value" })));
  assert.ok(!text.includes("sk_super_secret_value"));
  assert.ok(!text.includes("ws_test"));
});

/* ---------------- the activation order (founder, 2026-12-23): auth → memberships → checkout → purchasable plans ---------------- */

test("checkout stays closed while authentication is not ready", () => {
  const c = cfgFull({ WHOP_MEMBERSHIPS_ENABLED: "true", WHOP_CHECKOUT_ENABLED: "true" });
  assert.equal(c.checkoutReady, false);
  assert.ok(c.checkoutBlockedBy[0].startsWith("authentication"));
  assert.equal(effectiveDoors(c, null, { tables: true }).checkout, false);
  /* without a client id or redirect the auth door is not ready even with its flag on */
  assert.equal(cfgFull({ ...ALL_ON, WHOP_CLIENT_ID: "" }).checkoutReady, false);
  assert.equal(cfgFull({ ...ALL_ON, WHOP_OAUTH_REDIRECT_URI: "" }).checkoutReady, false);
});

test("checkout stays closed while membership fulfilment is not ready", () => {
  const c = cfgFull({ WHOP_AUTH_ENABLED: "true", WHOP_CHECKOUT_ENABLED: "true" });
  assert.equal(c.membershipsReady, false);
  assert.equal(c.checkoutReady, false);
  assert.ok(c.checkoutBlockedBy.some((b) => b.startsWith("membership fulfilment")));
});

test("checkout stays closed without the webhook or the provider configuration", () => {
  assert.equal(cfgFull({ ...ALL_ON, WHOP_WEBHOOK_SECRET: "" }).checkoutReady, false);
  assert.equal(cfgFull({ ...ALL_ON, WHOP_API_KEY: "" }).checkoutReady, false);
  assert.equal(cfgFull({ ...ALL_ON, WHOP_EXPANSION_PLAN_ID: LEGACY_WHOP_PLAN_IDS[0] }).checkoutReady, false, "a refused plan id leaves the plan map incomplete");
  assert.equal(whopConfig({ ...ALL_ON, WHOP_API_KEY: "k", WHOP_CLIENT_ID: "app_x", WHOP_WEBHOOK_SECRET: "ws_x", WHOP_OAUTH_REDIRECT_URI: "https://x.y/api/auth/whop/callback" }).checkoutReady, false, "sandbox without its own ids is not ready");
});

test("checkout stays closed without the database tables, and when sign-in is closed by the founder's switch", () => {
  const c = cfgFull(ALL_ON);
  assert.equal(c.checkoutReady, true);
  assert.deepEqual(effectiveDoors(c, null, {}), { auth: false, memberships: false, checkout: false }, "unknown tables count as missing");
  assert.equal(effectiveDoors(c, null, { tables: false }).checkout, false);
  assert.equal(effectiveDoors(c, { authOff: true }, { tables: true }).checkout, false, "no checkout without a working sign-in");
});

test("checkout opens only when every earlier step is ready and its own flag is on", () => {
  const c = cfgFull(ALL_ON);
  assert.deepEqual(c.checkoutBlockedBy, []);
  assert.equal(effectiveDoors(c, null, { tables: true }).checkout, true);
  assert.equal(cfgFull({ WHOP_AUTH_ENABLED: "true", WHOP_MEMBERSHIPS_ENABLED: "true" }).checkoutReady, false, "its own flag still decides last");
  const st = whopStatus(c);
  assert.deepEqual(st.activationOrder.map((x) => x[0]), ["1", "2", "3", "4"]);
});

test("every route asks the one door helper (env, switches and tables together)", () => {
  for (const f of ["src/app/api/auth/whop/route.ts", "src/app/api/auth/whop/callback/route.ts", "src/app/api/auth/whop/available/route.ts", "src/app/api/payments/whop/offers/route.ts", "src/lib/server/payments/whop/gate.ts"]) {
    const t = readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");
    assert.match(t, /whopDoors\(/, f);
    assert.doesNotMatch(t, /effectiveDoors\(/, f);
  }
});

test("the redirect URI must be our exact callback path", () => {
  assert.ok(cfgFull({ WHOP_OAUTH_REDIRECT_URI: "https://evil.example/cb" }).missing.some((m) => m.startsWith("WHOP_OAUTH_REDIRECT_URI")));
  assert.equal(cfgFull().missing.filter((m) => m.startsWith("WHOP_OAUTH_REDIRECT_URI")).length, 0);
});

/* ---------------- webhook signature (Whop's own helper) ---------------- */

test("a correctly signed delivery verifies; a tampered body, wrong key or stale timestamp is refused", () => {
  const secret = "ws_0123456789abcdef";
  const body = JSON.stringify({ id: "msg_1", type: "payment.succeeded", data: { id: "pay_1" } });
  const id = "msg_1";
  const ts = Math.floor(Date.now() / 1000);
  const sig = (b, t = ts, k = secret) => `v1,${createHmac("sha256", Buffer.from(k, "utf8")).update(`${id}.${t}.${b}`).digest("base64")}`;
  const h = (b, t = ts, k = secret) => ({ "webhook-id": id, "webhook-timestamp": String(t), "webhook-signature": sig(b, t, k) });
  assert.equal(unwrapWebhook(body, { headers: h(body), key: secret }).type, "payment.succeeded");
  assert.throws(() => unwrapWebhook(body.replace("pay_1", "pay_2"), { headers: h(body), key: secret }));
  assert.throws(() => unwrapWebhook(body, { headers: h(body, ts, "ws_other"), key: secret }));
  assert.throws(() => unwrapWebhook(body, { headers: h(body, ts - 600), key: secret }));
});

/* ---------------- the engine ---------------- */

test("FLOW B: a server checkout's membership activates without credits; the paid payment credits 800 exactly once", async () => {
  const w = world();
  w.s.checkouts.set("rmc_a", { userId: "u1", planKey: "explorer" });
  w.a.mems.set("mem_1", mem({ metadata: { rm_c: "rmc_a", rm_u: "u1" } }));
  w.a.pays.set("pay_1", pay({ metadata: { rm_c: "rmc_a", rm_u: "u1" } }));
  assert.equal(await w.run(ev("e1", "membership.activated", "mem_1")), "processed");
  assert.equal(w.s.wallet.get("u1") ?? 0, 0, "activation alone grants nothing");
  assert.equal(w.s.mems.get("mem_1").userId, "u1");
  assert.equal(await w.run(ev("e2", "payment.succeeded", "pay_1")), "processed");
  assert.equal(w.s.wallet.get("u1"), 800);
  /* the same delivery again, and a different delivery of the same payment */
  assert.equal(await w.run(ev("e2", "payment.succeeded", "pay_1")), "duplicate");
  assert.equal(await w.run(ev("e3", "payment.succeeded", "pay_1")), "processed");
  assert.equal(await w.run(ev("e4", "membership.activated", "mem_1")), "processed");
  assert.equal(w.s.wallet.get("u1"), 800, "never twice");
  assert.equal(w.s.grants.length, 1);
});

test("out of order: the payment arrives before the activation and is still credited once", async () => {
  const w = world();
  w.s.checkouts.set("rmc_b", { userId: "u2", planKey: "explorer" });
  w.a.mems.set("mem_1", mem({ metadata: { rm_c: "rmc_b", rm_u: "u2" } }));
  w.a.pays.set("pay_1", pay());
  await w.run(ev("e1", "payment.succeeded", "pay_1"));
  await w.run(ev("e2", "membership.activated", "mem_1"));
  assert.equal(w.s.wallet.get("u2"), 800);
  assert.equal(w.s.grants.length, 1);
});

test("FLOW A: bought on Whop first — kept unclaimed, credited once when that Whop user signs in", async () => {
  const w = world();
  w.a.mems.set("mem_1", mem({ user_id: "user_buyer9" }));
  w.a.pays.set("pay_1", pay({ user: { id: "user_buyer9" } }));
  await w.run(ev("e1", "membership.activated", "mem_1"));
  await w.run(ev("e2", "payment.succeeded", "pay_1"));
  assert.equal(w.s.mems.get("mem_1").userId, null);
  assert.equal(w.s.pays.get("pay_1").verdict, "awaiting_claim");
  assert.equal(w.s.grants.length, 0);
  w.s.identities.set("user_buyer9", "u9");
  const r = await claimForUser(w.store, "u9", "user_buyer9");
  assert.deepEqual(r, { memberships: 1, payments: 1 });
  assert.equal(w.s.wallet.get("u9"), 800);
  /* a second sign-in claims nothing more */
  assert.deepEqual(await claimForUser(w.store, "u9", "user_buyer9"), { memberships: 0, payments: 0 });
  assert.equal(w.s.wallet.get("u9"), 800);
});

test("a known Whop identity owns its membership directly", async () => {
  const w = world();
  w.s.identities.set("user_buyer1", "u1");
  w.a.mems.set("mem_1", mem());
  w.a.pays.set("pay_1", pay());
  await w.run(ev("e1", "payment.succeeded", "pay_1"));
  assert.equal(w.s.wallet.get("u1"), 800);
});

test("metadata alone cannot claim a membership: rm_u must match the server's own checkout row", async () => {
  const w = world();
  w.s.checkouts.set("rmc_c", { userId: "u1", planKey: "explorer" });
  w.a.mems.set("mem_1", mem({ user_id: "user_x", metadata: { rm_c: "rmc_c", rm_u: "attacker" } }));
  w.a.pays.set("pay_1", pay({ user: { id: "user_x" } }));
  await w.run(ev("e1", "payment.succeeded", "pay_1"));
  assert.equal(w.s.mems.get("mem_1").userId, null);
  assert.equal(w.s.grants.length, 0);
});

test("payer mismatch: the server checkout decides, and the founder is told", async () => {
  const w = world();
  w.s.checkouts.set("rmc_d", { userId: "u1", planKey: "explorer" });
  w.s.identities.set("user_buyer1", "u7");
  w.a.mems.set("mem_1", mem({ metadata: { rm_c: "rmc_d", rm_u: "u1" } }));
  w.a.pays.set("pay_1", pay());
  await w.run(ev("e1", "payment.succeeded", "pay_1"));
  assert.equal(w.s.wallet.get("u1"), 800);
  assert.ok(w.s.flags.some((f) => f.kind === "payer_mismatch"));
});

test("a renewal credits its own period once; a failed renewal credits nothing", async () => {
  const w = world();
  w.s.identities.set("user_buyer1", "u1");
  w.a.mems.set("mem_1", mem());
  w.a.pays.set("pay_1", pay());
  w.a.pays.set("pay_2", pay({ id: "pay_2", billing_reason: "subscription_cycle" }));
  w.a.pays.set("pay_3", pay({ id: "pay_3", status: "open", substatus: "failed", billing_reason: "subscription_cycle" }));
  await w.run(ev("e1", "payment.succeeded", "pay_1"));
  await w.run(ev("e2", "payment.succeeded", "pay_2"));
  await w.run(ev("e3", "payment.failed", "pay_3"));
  await w.run(ev("e4", "payment.requires_action", "pay_3"));
  assert.equal(w.s.wallet.get("u1"), 1600);
  assert.equal(w.s.pays.get("pay_3").verdict, "not_paid");
});

test("pending or unverified payments never grant credits", async () => {
  const w = world();
  w.s.identities.set("user_buyer1", "u1");
  w.a.mems.set("mem_1", mem());
  w.a.pays.set("pay_1", pay({ status: "pending", substatus: null }));
  await w.run(ev("e1", "payment.pending", "pay_1"));
  assert.equal(w.s.grants.length, 0);
});

test("an amount or currency that does not match the plan version is held for review, never credited", async () => {
  const w = world();
  w.s.identities.set("user_buyer1", "u1");
  w.a.mems.set("mem_1", mem());
  w.a.pays.set("pay_1", pay({ currency: "usd", total: { amount: "9.99", currency: "usd" }, subtotal: { amount: "9.99", currency: "usd" } }));
  w.a.pays.set("pay_2", pay({ id: "pay_2", total: { amount: "1.00", currency: "eur" }, subtotal: { amount: "1.00", currency: "eur" } }));
  await w.run(ev("e1", "payment.succeeded", "pay_1"));
  await w.run(ev("e2", "payment.succeeded", "pay_2"));
  assert.equal(w.s.grants.length, 0);
  assert.equal(w.s.pays.get("pay_1").verdict, "review");
  assert.equal(w.s.flags.filter((f) => f.kind === "amount_mismatch").length, 2);
});

test("legacy plans, other products and the other business never grant ReflectMe access", async () => {
  const w = world();
  w.s.identities.set("user_buyer1", "u1");
  w.a.mems.set("mem_L", mem({ id: "mem_L", variant_id: LEGACY_WHOP_PLAN_IDS[1] }));
  w.a.pays.set("pay_L", pay({ id: "pay_L", membership_id: "mem_L", variant_id: LEGACY_WHOP_PLAN_IDS[1], total: { amount: "29.99", currency: "usd" } }));
  w.a.mems.set("mem_O", mem({ id: "mem_O", product_id: "prod_other" }));
  assert.equal(await w.run(ev("e1", "membership.activated", "mem_L")), "ignored");
  assert.equal(await w.run(ev("e2", "payment.succeeded", "pay_L")), "ignored");
  assert.equal(await w.run(ev("e3", "membership.activated", "mem_O")), "ignored");
  assert.equal(await w.run({ ...ev("e4", "payment.succeeded", "pay_1"), account_id: "biz_mirrorentity" }), "ignored");
  assert.equal(w.s.grants.length, 0);
  assert.equal(w.s.mems.size, 0);
  assert.ok(w.s.flags.some((f) => f.kind === "legacy_plan"));
});

test("cancel at period end keeps the membership active; expiry ends it", async () => {
  const w = world();
  w.s.identities.set("user_buyer1", "u1");
  w.a.mems.set("mem_1", mem({ cancel_at_period_end: true }));
  await w.run(ev("e1", "membership.updated", "mem_1"));
  assert.equal(w.s.mems.get("mem_1").status, "active");
  assert.equal(w.s.mems.get("mem_1").cancelAtPeriodEnd, true);
  w.a.mems.set("mem_1", mem({ cancel_at_period_end: false }));
  await w.run(ev("e2", "membership.updated", "mem_1"));
  assert.equal(w.s.mems.get("mem_1").cancelAtPeriodEnd, false, "a reversed cancellation is honoured");
  w.a.mems.set("mem_1", mem({ status: "expired" }));
  await w.run(ev("e3", "membership.updated", "mem_1"));
  assert.equal(w.s.mems.get("mem_1").status, "expired");
});

test("the owner of a membership never changes once bound", async () => {
  const w = world();
  w.s.identities.set("user_buyer1", "u1");
  w.a.mems.set("mem_1", mem());
  await w.run(ev("e1", "membership.activated", "mem_1"));
  w.s.identities.set("user_buyer1", "u2");
  await w.run(ev("e2", "membership.updated", "mem_1"));
  assert.equal(w.s.mems.get("mem_1").userId, "u1");
});

test("a partial refund takes back its share of unspent credits; a full refund the rest; never below zero", async () => {
  const w = world();
  w.s.identities.set("user_buyer1", "u1");
  w.a.mems.set("mem_1", mem({ variant_id: INFINITE }));
  w.a.pays.set("pay_1", pay({ variant_id: INFINITE, total: { amount: "49.99", currency: "eur" }, subtotal: { amount: "49.99", currency: "eur" } }));
  await w.run(ev("e1", "payment.succeeded", "pay_1"));
  assert.equal(w.s.wallet.get("u1"), 4500);
  w.a.refunds.set("rf_1", { id: "rf_1", paymentId: "pay_1", status: "succeeded", amountMinor: 2500, currency: "EUR" });
  await w.run(ev("e2", "refund.created", "rf_1"));
  await w.run(ev("e3", "refund.updated", "rf_1"));
  const afterPartial = w.s.wallet.get("u1");
  assert.equal(afterPartial, 4500 - Math.floor((4500 * 2500) / 4999));
  w.s.wallet.set("u1", 100); // most of it was spent meanwhile
  w.a.refunds.set("rf_2", { id: "rf_2", paymentId: "pay_1", status: "succeeded", amountMinor: 2499, currency: "EUR" });
  await w.run(ev("e4", "refund.created", "rf_2"));
  assert.equal(w.s.wallet.get("u1"), 0);
  assert.ok(w.s.recoveries.at(-1).exception > 0, "the spent part is recorded as an exception");
  assert.equal(w.s.pays.get("pay_1").substatus, "refunded");
});

test("a pending refund changes nothing yet", async () => {
  const w = world();
  w.s.identities.set("user_buyer1", "u1");
  w.a.mems.set("mem_1", mem());
  w.a.pays.set("pay_1", pay());
  await w.run(ev("e1", "payment.succeeded", "pay_1"));
  w.a.refunds.set("rf_1", { id: "rf_1", paymentId: "pay_1", status: "pending", amountMinor: 999, currency: "EUR" });
  await w.run(ev("e2", "refund.created", "rf_1"));
  assert.equal(w.s.wallet.get("u1"), 800);
});

test("an open dispute takes nothing; a lost dispute takes back the unspent credits; a won one restores the status", async () => {
  const w = world();
  w.s.identities.set("user_buyer1", "u1");
  w.a.mems.set("mem_1", mem());
  w.a.pays.set("pay_1", pay());
  await w.run(ev("e1", "payment.succeeded", "pay_1"));
  w.a.disputes.set("dspt_1", normalizeDispute({ id: "dspt_1", status: "needs_response", amount: 9.99, currency: "eur", payment: { id: "pay_1" }, reason: "fraudulent" }));
  await w.run(ev("e2", "dispute.created", "dspt_1"));
  assert.equal(w.s.wallet.get("u1"), 800);
  assert.equal(w.s.pays.get("pay_1").disputed, true);
  w.a.disputes.set("dspt_1", normalizeDispute({ id: "dspt_1", status: "lost", amount: 9.99, currency: "eur", payment: { id: "pay_1" }, reason: "fraudulent" }));
  await w.run(ev("e3", "dispute.updated", "dspt_1"));
  assert.equal(w.s.wallet.get("u1"), 0);
});

test("another provider's active membership is flagged, never auto-cancelled", async () => {
  const w = world();
  w.s.identities.set("user_buyer1", "u1");
  w.s.paypalActive.add("u1");
  w.a.mems.set("mem_1", mem());
  await w.run(ev("e1", "membership.activated", "mem_1"));
  assert.ok(w.s.flags.some((f) => f.kind === "duplicate_recurring"));
  assert.equal(w.s.mems.get("mem_1").status, "active");
});

test("an unreadable object fails the event so Whop retries; the retry then succeeds once", async () => {
  const w = world();
  w.s.identities.set("user_buyer1", "u1");
  assert.equal(await w.run(ev("e1", "payment.succeeded", "pay_1")), "failed");
  w.a.mems.set("mem_1", mem());
  w.a.pays.set("pay_1", pay());
  assert.equal(await w.run(ev("e1", "payment.succeeded", "pay_1")), "processed");
  assert.equal(w.s.wallet.get("u1"), 800);
});

test("unsupported events are kept and ignored; stored payloads drop personal data", async () => {
  const w = world();
  assert.equal(await w.run(ev("e1", "chat.message.created", "x")), "ignored");
  const r = redact({ type: "payment.succeeded", data: { id: "pay_1", membership_id: "mem_1", user: { id: "user_1", email: "a@b.c", name: "N", username: "u" }, billing_address: { line1: "x" } } });
  const s = JSON.stringify(r);
  assert.ok(!s.includes("a@b.c") && !s.includes("line1") && !s.includes('"name"'));
  assert.ok(s.includes("mem_1") && s.includes("user_1"));
});

test("money: Whop's decimal strings become exact minor units", () => {
  assert.equal(moneyMinor({ amount: "49.99", currency: "eur" }, "EUR"), 4999);
  assert.equal(moneyMinor("9.9", "EUR"), 990);
  assert.equal(moneyMinor(null, "EUR"), null);
  assert.equal(moneyMinor({ amount: "1.234", currency: "eur" }, "EUR"), null);
  assert.equal(normalizePayment({ id: "pay_x", plan_id: EXPLORER, company_id: ACC, currency: "eur" }).variantId, EXPLORER, "older field names are read too");
});

/* ---------------- OAuth ---------------- */

test("PKCE: S256 challenge of the verifier; the authorize URL carries state, nonce and the minimal scopes", () => {
  const { verifier, challenge } = pkcePair();
  assert.equal(pkceChallenge(verifier), challenge);
  assert.match(verifier, /^[A-Za-z0-9_-]{43}$/);
  const u = new URL(authorizeUrl({ authorization_endpoint: "https://api.whop.com/oauth/authorize" }, { clientId: "app_abc", redirectUri: "https://www.reflectme.space/api/auth/whop/callback", state: "S", nonce: "N", challenge }));
  assert.equal(u.searchParams.get("code_challenge_method"), "S256");
  assert.equal(u.searchParams.get("state"), "S");
  assert.equal(u.searchParams.get("nonce"), "N");
  assert.equal(u.searchParams.get("scope"), "openid profile email");
  assert.equal(u.searchParams.get("response_type"), "code");
  const body = tokenRequestBody({ code: "c", redirectUri: "r", clientId: "app_abc", verifier });
  assert.equal(body.grant_type, "authorization_code");
  assert.equal(body.code_verifier, verifier);
  assert.equal("client_secret" in body, false);
});

test("the OAuth handoff cookie is signed, short-lived and tamper-proof", () => {
  const c = { s: "st", v: "ver", n: "no", r: "/x", i: "login", u: null, exp: Date.now() + 60000 };
  const sealed = sealOAuthCookie(c, "k1");
  assert.deepEqual(openOAuthCookie(sealed, "k1"), c);
  assert.equal(openOAuthCookie(sealed, "k2"), null);
  assert.equal(openOAuthCookie(sealed.replace(/^./, (x) => (x === "e" ? "f" : "e")), "k1"), null);
  assert.equal(openOAuthCookie(sealOAuthCookie({ ...c, exp: Date.now() - 1 }, "k1"), "k1"), null);
});

test("discovery must point at whop.com over https", () => {
  const good = { issuer: "https://api.whop.com", authorization_endpoint: "https://api.whop.com/oauth/authorize", token_endpoint: "https://api.whop.com/oauth/token", userinfo_endpoint: "https://api.whop.com/oauth/userinfo", jwks_uri: "https://api.whop.com/.well-known/jwks.json" };
  assert.ok(discoveryLooksRight(good));
  assert.ok(!discoveryLooksRight({ ...good, token_endpoint: "https://whop.com.evil.io/token" }));
  assert.ok(!discoveryLooksRight({ ...good, jwks_uri: "http://api.whop.com/jwks" }));
});

test("ID token: ES256 signature, issuer, audience, expiry and nonce are all enforced", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "ES256" };
  const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const mint = (claims, header = { alg: "ES256", kid: "k1" }) => {
    const data = `${b(header)}.${b(claims)}`;
    const sig = cryptoSign("sha256", Buffer.from(data), { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url");
    return `${data}.${sig}`;
  };
  const now = Math.floor(Date.now() / 1000);
  const claims = { sub: "user_abc123", iss: "https://api.whop.com", aud: "app_abc", exp: now + 300, nonce: "N1" };
  const o = { jwks: { keys: [jwk] }, issuer: "https://api.whop.com", clientId: "app_abc", nonce: "N1" };
  assert.equal(verifyIdToken(mint(claims), o).ok, true);
  assert.equal(verifyIdToken(mint({ ...claims, iss: "https://evil" }), o).reason, "issuer");
  assert.equal(verifyIdToken(mint({ ...claims, aud: "app_other" }), o).reason, "audience");
  assert.equal(verifyIdToken(mint({ ...claims, exp: now - 3600 }), o).reason, "expired");
  assert.equal(verifyIdToken(mint({ ...claims, nonce: "N2" }), o).reason, "nonce");
  assert.equal(verifyIdToken(mint({ ...claims, sub: "not-a-user" }), o).reason, "subject");
  assert.equal(verifyIdToken(mint(claims, { alg: "HS256", kid: "k1" }), o).reason, "alg");
  const t = mint(claims);
  assert.equal(verifyIdToken(t.slice(0, -4) + "AAAA", o).reason, "signature");
  const other = generateKeyPairSync("ec", { namedCurve: "P-256" }).publicKey.export({ format: "jwk" });
  assert.equal(verifyIdToken(t, { ...o, jwks: { keys: [{ ...other, kid: "k1" }] } }).reason, "signature");
});

/* ---------------- one person, one account; the founder's lock ---------------- */

const F = "founder@example.com";
const facts = (o = {}) => ({ intent: "login", sub: "user_abc123", email: "x@y.z", emailVerified: true, session: null, boundTo: null, emailOwner: null, cookieUser: null, founderEmail: F, ...o });

test("a Whop account carrying the founder's email never signs in, links or creates", () => {
  assert.deepEqual(decideWhopSignIn(facts({ email: F })), { kind: "refuse", reason: "founder" });
  assert.deepEqual(decideWhopSignIn(facts({ email: F.toUpperCase(), emailVerified: false })), { kind: "refuse", reason: "founder" });
  assert.deepEqual(decideWhopSignIn(facts({ boundTo: { userId: "f", role: "ADMIN" } })), { kind: "refuse", reason: "founder" });
  assert.deepEqual(decideWhopSignIn(facts({ intent: "link", session: { id: "f", role: "ADMIN", email: F }, cookieUser: "f" })), { kind: "refuse", reason: "founder" });
});

test("never merged by email alone: an existing account with that email must sign in first and link", () => {
  assert.deepEqual(decideWhopSignIn(facts({ emailOwner: { id: "u1", role: "user" } })), { kind: "refuse", reason: "email_exists" });
  assert.deepEqual(decideWhopSignIn(facts()), { kind: "create" });
  assert.deepEqual(decideWhopSignIn(facts({ boundTo: { userId: "u5", role: "user" }, emailOwner: { id: "u1", role: "user" } })), { kind: "sign_in", userId: "u5" });
});

test("linking needs the same signed-in account at both ends, and a Whop id bound once", () => {
  const s = { id: "u1", role: "user", email: "u1@x.y" };
  assert.deepEqual(decideWhopSignIn(facts({ intent: "link", session: s, cookieUser: "u1" })), { kind: "link", userId: "u1" });
  assert.deepEqual(decideWhopSignIn(facts({ intent: "link", session: s, cookieUser: "u2" })), { kind: "refuse", reason: "session_changed" });
  assert.deepEqual(decideWhopSignIn(facts({ intent: "link", session: null, cookieUser: "u1" })), { kind: "refuse", reason: "not_signed_in" });
  assert.deepEqual(decideWhopSignIn(facts({ intent: "link", session: s, cookieUser: "u1", boundTo: { userId: "u9", role: "user" } })), { kind: "refuse", reason: "linked_elsewhere" });
});

test("unlinking needs another way in and a recent sign-in", () => {
  const now = Date.now();
  assert.deepEqual(mayUnlink({ hasPassword: false, hasGoogle: false, email: whopPlaceholderEmail("user_a"), sessionIssuedAt: now, now }), { ok: false, reason: "last_login" });
  assert.deepEqual(mayUnlink({ hasPassword: true, hasGoogle: false, email: whopPlaceholderEmail("user_a"), sessionIssuedAt: now, now }), { ok: false, reason: "last_login" });
  assert.deepEqual(mayUnlink({ hasPassword: false, hasGoogle: true, email: "a@b.c", sessionIssuedAt: now - 60 * 60 * 1000, now }), { ok: false, reason: "not_fresh" });
  assert.deepEqual(mayUnlink({ hasPassword: false, hasGoogle: true, email: "a@b.c", sessionIssuedAt: null, now }), { ok: false, reason: "not_fresh" });
  assert.deepEqual(mayUnlink({ hasPassword: true, hasGoogle: false, email: "a@b.c", sessionIssuedAt: now - 60000, now }), { ok: true });
});

test("a Whop-made account's mailbox is never real (no letters, no founder match)", () => {
  const e = whopPlaceholderEmail("user_ABC");
  assert.ok(e.endsWith(".invalid"));
  assert.ok(isWhopPlaceholderEmail(e));
  assert.ok(!isWhopPlaceholderEmail("a@b.c"));
});

/* ---------------- the wiring (source checks) ---------------- */

const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("the founder's door still opens only for a Google session", () => {
  const admin = src("src/lib/server/admin.ts");
  assert.match(admin, /if \(!user \|\| user\.via !== "google"\) return false;/);
  const cb = src("src/app/api/auth/whop/callback/route.ts");
  assert.match(cb, /setSessionCookie\(res, userId, version, req, "whop"\)/);
  assert.ok(!/role: "ADMIN"/.test(cb.replace(/u\.role === "ADMIN"/g, "")), "the Whop callback never writes the founder's role");
  assert.ok(!/googleSub/.test(cb), "the Whop callback never touches the Google binding");
});

test("the webhook verifies the raw body with Whop's helper before anything else and stays open when checkout is off", () => {
  const r = src("src/app/api/webhooks/whop/route.ts");
  assert.ok(r.indexOf("await req.text()") < r.indexOf("unwrapWebhook<"));
  assert.ok(r.indexOf("unwrapWebhook<") < r.indexOf("handleWhopEvent("));
  assert.ok(!/checkoutReady|checkoutEnabled/.test(r));
});

test("checkout success comes only from the webhook: the return page polls our own status", () => {
  const home = src("src/components/mirror/MirrorHome.tsx");
  assert.match(home, /\/api\/payments\/whop\/status\?c=/);
  const st = src("src/app/api/payments/whop/status/route.ts");
  assert.match(st, /"pending"/);
  assert.match(st, /ck\.userId !== user\.id/);
});

test("Whop tiers follow the house's tier map and only count once the founder opens memberships", () => {
  const t = src("src/lib/server/orb-tier.ts");
  assert.match(t, /WHOP_MEMBERSHIPS_ENABLED === "true"/);
  const keys = WHOP_PLANS.map((p) => p.key);
  assert.deepEqual(keys, ["explorer", "expansion", "infinite-explorer"]);
});

test("the schema change is additive (new Whop models only)", () => {
  const s = src("prisma/schema.prisma");
  for (const m of ["ExternalIdentity", "WhopCheckout", "WhopMembership", "WhopPayment", "WhopRefund", "WhopWebhookEvent", "WhopReview"]) assert.match(s, new RegExp(`model ${m} \\{`));
  assert.match(s, /@@unique\(\[provider, subject\]\)/);
  assert.match(s, /grantLock\s+String\?\s+@unique/);
});

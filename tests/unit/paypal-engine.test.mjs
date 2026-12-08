import test from "node:test";
import assert from "node:assert/strict";
import { handleEvent } from "../../src/lib/server/payments/paypal/engine.ts";
import { approveRefund, rejectRefund } from "../../src/lib/server/payments/paypal/refunds.ts";
import { sellablePlan, PROPOSED_PLANS } from "../../src/lib/server/payments/paypal/subscriptions.ts";
import { parseMinor, maxRefundable } from "../../src/lib/server/payments/paypal/money.ts";
import { paypalConfig } from "../../src/lib/server/payments/paypal/config.ts";

function fakeStore() {
  const s = { events: new Map(), ledger: { id: "L1", userId: "u1", amountCents: 1000, currency: "EUR", coinsCredited: 100, status: "captured", kind: "credits" }, refunds: new Map(), reviews: [], grants: new Set(), granted: 0, sub: { id: "S1", userId: "u1", status: "approval_pending", priceMinor: 999, currency: "EUR", creditsPerPeriod: 800 }, subStatus: null };
  return Object.assign(s, {
    async recordEvent(e) { if (s.events.has(e.eventId)) return "duplicate"; s.events.set(e.eventId, "received"); return "new"; },
    async finishEvent(id, st) { s.events.set(id, st); },
    async ledgerByCapture(c) { return c === "CAP1" ? s.ledger : null; },
    async setLedgerStatus(_id, st) { s.ledger.status = st; },
    async refundedSoFar() { return [...s.refunds.values()].reduce((a, b) => a + b, 0); },
    async recordRefundFact(r) { if (s.refunds.has(r.providerRefundId)) return "duplicate"; s.refunds.set(r.providerRefundId, r.amountMinor); return "new"; },
    async proposeCreditReview(r) { s.reviews.push(r); },
    async subscription(id) { return id === "PSUB" ? s.sub : null; },
    async updateSubscription(_id, p) { s.subStatus = p.status; },
    async grantPeriod(_s, txn, c) { if (s.grants.has(txn)) return "duplicate"; s.grants.add(txn); s.granted += c; return "granted"; },
    async paidBalance() { return 50; },
  });
}
const refundEv = (id, v) => ({ id: "EV" + id, event_type: "PAYMENT.CAPTURE.REFUNDED", resource: { id, amount: { value: v, currency_code: "EUR" }, links: [{ rel: "up", href: "https://api.paypal.com/v2/payments/captures/CAP1" }] } });

test("a replayed event is acknowledged once and changes nothing twice", async () => {
  const s = fakeStore();
  assert.equal(await handleEvent(s, refundEv("R1", "2.50")), "processed");
  assert.equal(await handleEvent(s, refundEv("R1", "2.50")), "duplicate");
  assert.equal(s.reviews.length, 1);
});

test("refunds never auto claw back credits; they open a review and mark the ledger", async () => {
  const s = fakeStore();
  await handleEvent(s, refundEv("R1", "2.50"));
  assert.equal(s.ledger.status, "partially_refunded");
  await handleEvent(s, refundEv("R2", "7.50"));
  assert.equal(s.ledger.status, "refunded");
  assert.equal(s.reviews.length, 2);
});

test("a refund of a capture we do not hold is ignored; a bad amount fails closed", async () => {
  const s = fakeStore();
  const ev = refundEv("R9", "1.00"); ev.resource.links[0].href = "https://x/captures/OTHER";
  assert.equal(await handleEvent(s, ev), "ignored");
  assert.equal(await handleEvent(s, refundEv("R8", "abc")), "failed");
});

test("subscription allowance: only a matching sale, once per transaction", async () => {
  const s = fakeStore();
  const sale = (id, total) => ({ id: "E" + id, event_type: "PAYMENT.SALE.COMPLETED", resource: { id, state: "completed", billing_agreement_id: "PSUB", amount: { total, currency: "EUR" } } });
  await handleEvent(s, { id: "A", event_type: "BILLING.SUBSCRIPTION.ACTIVATED", resource: { id: "PSUB" } });
  assert.equal(s.granted, 0, "activation alone grants nothing");
  await handleEvent(s, sale("T1", "9.99"));
  await handleEvent(s, { ...sale("T1", "9.99"), id: "E-again" });
  assert.equal(s.granted, 800);
  assert.equal(await handleEvent(s, sale("T2", "1.00")), "ignored");
  assert.equal(s.granted, 800);
});

function refundFake(over = {}) {
  const row = { id: "RF", ledgerId: "L1", userId: "u1", captureId: "CAP1", amountMinor: 500, currency: "EUR", status: "requested", idempotencyKey: "key-1", reason: null };
  const st = { row, totals: { purchaseMinor: 1000, refundedMinor: 0, pendingMinor: 500, ...over } };
  return Object.assign(st, { async get() { return st.row; }, async update(_i, p) { Object.assign(st.row, p); }, async ledgerTotals() { return st.totals; } });
}

test("refund approval calls PayPal with the stored idempotency key and records only a confirmed completion", async () => {
  const st = refundFake(); let seen;
  const client = { refundCapture: async (...a) => { seen = a; return { status: 201, data: { id: "PR1", status: "COMPLETED" } }; } };
  const r = await approveRefund(st, client, "RF", "founder");
  assert.deepEqual(r, { ok: true, status: "completed" });
  assert.equal(seen[0], "CAP1"); assert.equal(seen[1], "5.00"); assert.equal(seen.at(-1), "key-1");
});

test("refund over the remaining amount is refused before any provider call; a thrown call stays pending", async () => {
  let called = false;
  const over = refundFake({ refundedMinor: 700, pendingMinor: 500 });
  assert.deepEqual(await approveRefund(over, { refundCapture: async () => { called = true; } }, "RF", "f"), { ok: false, reason: "over_limit" });
  assert.equal(called, false);
  const st = refundFake();
  const r = await approveRefund(st, { refundCapture: async () => { throw new Error("net"); } }, "RF", "f");
  assert.equal(r.ok, false); assert.equal(st.row.status, "pending_provider");
});

test("reject only works on a requested refund", async () => {
  const st = refundFake();
  assert.equal((await rejectRefund(st, "RF", "f", "no")).ok, true);
  assert.equal((await rejectRefund(st, "RF", "f", "no")).ok, false);
});

test("proposed plans are not sellable until approved; money parsing is exact", () => {
  assert.equal(sellablePlan(PROPOSED_PLANS, "explorer"), null);
  assert.equal(sellablePlan([{ ...PROPOSED_PLANS[0], approved: true }], "explorer").label, "Explorer");
  assert.equal(parseMinor("9.99", "EUR"), 999);
  assert.equal(maxRefundable(1000, 300, 200), 500);
});

test("PayPal stays off with no configuration", () => {
  const c = paypalConfig({});
  assert.equal(c.ready, false);
});

/* ---- the plan desk ---- */
import { approvePlan, provisionPlan, startSubscription, publicOffers } from "../../src/lib/server/payments/paypal/plans.ts";

function planStore() {
  const s = { plans: [], subs: [], active: false };
  return Object.assign(s, {
    async list() { return s.plans; },
    async upsertApproved(p) { s.plans.push({ ...p, providerProductId: null, providerPlanId: null }); },
    async setProvider(k, v, ids) { Object.assign(s.plans.find((p) => p.key === k && p.version === v), ids); },
    async createSubscription(x) { s.subs.push(x); },
    async activeSubscriptionFor() { return s.active; },
  });
}
const okClient = (calls = []) => ({
  async createProduct(n) { calls.push(["product", n]); return { status: 201, data: { id: "PROD1" } }; },
  async createPlan(_p, o) { calls.push(["plan", o]); return { status: 201, data: { id: "P-PLAN1" } }; },
  async createSubscription(plan, o) { calls.push(["sub", plan, o]); return { status: 201, data: { id: "I-SUB1", links: [{ rel: "approve", href: "https://www.sandbox.paypal.com/webapps/billing/subscriptions?ba_token=X" }] } }; },
});

test("only a proposed plan can be approved, each approval is a new immutable version, bad prices are refused", async () => {
  const s = planStore();
  assert.deepEqual(await approvePlan(s, { key: "nope" }, "f"), { ok: false, reason: "unknown_plan" });
  assert.deepEqual(await approvePlan(s, { key: "explorer", priceMinor: 5 }, "f"), { ok: false, reason: "bad_price" });
  const a = await approvePlan(s, { key: "explorer" }, "f");
  const b = await approvePlan(s, { key: "explorer", priceMinor: 1199 }, "f");
  assert.equal(a.plan.version, 1);
  assert.equal(b.plan.version, 2);
  assert.equal(s.plans[0].priceMinor, 999, "an agreed version is never edited");
});

test("a plan is sellable only when approved AND provisioned; provisioning is once per version", async () => {
  const s = planStore(); const calls = [];
  await approvePlan(s, { key: "explorer" }, "f");
  assert.equal((await publicOffers(s)).find((o) => o.key === "explorer").sellable, false);
  assert.deepEqual(await startSubscription(s, okClient(calls), { userId: "u1", key: "explorer", origin: "https://x.test", consent: true }), { ok: false, reason: "not_sellable" });
  assert.deepEqual(await provisionPlan(s, okClient(calls), "explorer", 1), { ok: true });
  assert.deepEqual(await provisionPlan(s, okClient(calls), "explorer", 1), { ok: false, reason: "already" });
  assert.equal((await publicOffers(s)).find((o) => o.key === "explorer").sellable, true);
  assert.deepEqual(await provisionPlan(s, okClient(), "expansion", 1), { ok: false, reason: "not_found" });
});

test("a subscription needs consent, is refused for an existing member, only follows a PayPal address, and records its snapshot first", async () => {
  const s = planStore(); const calls = [];
  await approvePlan(s, { key: "explorer" }, "f"); await provisionPlan(s, okClient(), "explorer", 1);
  const o = { userId: "u1", key: "explorer", origin: "https://x.test", consent: true };
  assert.deepEqual(await startSubscription(s, okClient(calls), { ...o, consent: false }), { ok: false, reason: "consent" });
  s.active = true;
  assert.deepEqual(await startSubscription(s, okClient(calls), o), { ok: false, reason: "already_member" });
  s.active = false;
  const bad = { createSubscription: async () => ({ status: 201, data: { id: "I-X", links: [{ rel: "approve", href: "https://evil.example/pay" }] } }) };
  assert.deepEqual(await startSubscription(s, bad, o), { ok: false, reason: "provider_error" });
  assert.equal(s.subs.length, 0, "nothing is recorded for a refused approval");
  const r = await startSubscription(s, okClient(calls), o);
  assert.equal(r.ok, true);
  assert.equal(s.subs[0].plan.priceMinor, 999);
  assert.equal(calls.at(-1)[2].customId, "u1");
});

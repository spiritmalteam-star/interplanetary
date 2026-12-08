import test from "node:test";
import assert from "node:assert/strict";
import { financialFactFromEvent as f } from "../../src/lib/server/stripe-financial-events.ts";

test("refund: integer minor units, customer id resolved from string or object", () => {
  const a = f({ id: "evt_1", type: "charge.refunded", created: 1700000000, data: { object: { id: "ch_1", amount_refunded: 1250, currency: "eur", customer: "cus_9", payment_intent: "pi_1", status: "succeeded" } } });
  assert.equal(a.kind, "refund"); assert.equal(a.amountCents, 1250); assert.equal(a.currency, "eur");
  assert.equal(a.customerId, "cus_9"); assert.equal(a.feeCents, null, "fee is unavailable, never zero");
  assert.equal(a.occurredAt.getTime(), 1700000000000);
  const b = f({ id: "evt_2", type: "charge.refunded", data: { object: { id: "ch_2", amount_refunded: 5, customer: { id: "cus_8" } } } });
  assert.equal(b.customerId, "cus_8"); assert.equal(b.currency, "usd");
});
test("disputes open and close", () => {
  const o = f({ id: "e3", type: "charge.dispute.created", data: { object: { id: "dp_1", amount: 900, charge: "ch_1", reason: "fraudulent", status: "needs_response" } } });
  const c = f({ id: "e4", type: "charge.dispute.closed", data: { object: { id: "dp_1", amount: 900, charge: "ch_1", status: "lost" } } });
  assert.equal(o.kind, "dispute_opened"); assert.equal(o.reason, "fraudulent"); assert.equal(c.kind, "dispute_closed"); assert.equal(c.status, "lost");
});
test("failed invoice payment", () => {
  const p = f({ id: "e5", type: "invoice.payment_failed", data: { object: { id: "in_1", amount_due: 2000, customer: "cus_1", billing_reason: "subscription_cycle" } } });
  assert.equal(p.kind, "payment_failed"); assert.equal(p.amountCents, 2000);
});
test("unrecorded types and malformed objects yield null, never a guess", () => {
  assert.equal(f({ id: "x", type: "checkout.session.completed", data: { object: {} } }), null);
  assert.equal(f({ id: "x", type: "charge.refunded", data: { object: { id: "ch" } } }), null);
  assert.equal(f({ id: "x", type: "charge.refunded", data: { object: { id: "ch", amount_refunded: 1.5e308 * 10 } } }), null);
  assert.equal(f({ id: "x", type: "charge.dispute.created", data: { object: { amount: 1 } } }), null);
});

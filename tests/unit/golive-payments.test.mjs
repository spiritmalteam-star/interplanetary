import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { handleEvent } from "../../src/lib/server/payments/paypal/engine.ts";
import { approveRefund } from "../../src/lib/server/payments/paypal/refunds.ts";
import { planRefundRecovery } from "../../src/lib/server/refund-recovery.ts";

const read = (f) => readFileSync(f, "utf8");

function store(capture = "CAP1") {
  const s = { ledger: { id: "L1", userId: "u1", amountCents: 999, currency: "EUR", coinsCredited: 800, status: "captured", kind: "membership" }, events: new Set(), refunds: new Map(), reviews: [] };
  return Object.assign(s, {
    async recordEvent(e) { if (s.events.has(e.eventId)) return "duplicate"; s.events.add(e.eventId); return "new"; },
    async finishEvent() {},
    async ledgerByCapture(c) { return c === capture ? s.ledger : null; },
    async setLedgerStatus(_id, st) { s.ledger.status = st; },
    async refundedSoFar() { return [...s.refunds.values()].reduce((a, b) => a + b, 0); },
    async recordRefundFact(r) { if (s.refunds.has(r.providerRefundId)) return "duplicate"; s.refunds.set(r.providerRefundId, r.amountMinor); return "new"; },
    async proposeCreditReview(r) { s.reviews.push(r); },
    async paidBalance() { return 800; },
  });
}
const saleRefund = (evId, refundId, saleId, total) => ({ id: evId, event_type: "PAYMENT.SALE.REFUNDED", resource: { id: refundId, sale_id: saleId, amount: { total, currency: "EUR" } } });

test("a refunded membership charge marks the payment refunded and files its credits' recovery", async () => {
  const s = store("SALE1");
  assert.equal(await handleEvent(s, saleRefund("E1", "RF1", "SALE1", "9.99")), "processed");
  assert.equal(s.ledger.status, "refunded");
  assert.equal(s.reviews.length, 1);
  assert.equal(s.reviews[0].key, "paypal:refund:RF1");
  assert.equal(s.reviews[0].grantedCredits, 800);
});

test("a refund the founder's desk already recorded still files the recovery when PayPal confirms it", async () => {
  const s = store("SALE1");
  s.refunds.set("RF1", 999); // the desk recorded the completed refund first
  assert.equal(await handleEvent(s, saleRefund("E2", "RF1", "SALE1", "9.99")), "processed");
  assert.equal(s.reviews.length, 1, "duplicate fact, but the recovery still follows (it is keyed, so it happens once)");
  assert.equal(s.ledger.status, "refunded");
});

test("a sale refund for a payment we do not hold is ignored, never invented", async () => {
  const s = store("SALE1");
  assert.equal(await handleEvent(s, saleRefund("E3", "RF9", "OTHER", "9.99")), "ignored");
  assert.equal(s.reviews.length, 0);
});

test("the desk refunds a membership charge as a sale when PayPal has no capture by that id", async () => {
  const row = { id: "RF", ledgerId: "L1", userId: "u1", captureId: "SALE1", amountMinor: 999, currency: "EUR", status: "requested", idempotencyKey: "k-1", reason: null };
  const st = Object.assign({ row }, { async get() { return row; }, async update(_i, p) { Object.assign(row, p); }, async ledgerTotals() { return { purchaseMinor: 999, refundedMinor: 0, pendingMinor: 0 }; } });
  const calls = [];
  const client = {
    refundCapture: async (...a) => { calls.push(["capture", ...a]); return { status: 404, data: { name: "RESOURCE_NOT_FOUND" } }; },
    refundSale: async (...a) => { calls.push(["sale", ...a]); return { status: 201, data: { id: "SR1", state: "completed" } }; },
  };
  assert.deepEqual(await approveRefund(st, client, "RF", "founder"), { ok: true, status: "completed" });
  assert.deepEqual(calls.map((c) => c[0]), ["capture", "sale"]);
  assert.equal(calls[1][1], "SALE1"); assert.equal(calls[1][2], "9.99"); assert.equal(calls[1].at(-1), "k-1", "same idempotency key: a retry cannot refund twice");
  assert.equal(row.status, "completed"); assert.equal(row.providerRefundId, "SR1");
});

test("two partial refunds never take back more than the payment granted", () => {
  const first = planRefundRecovery({ grantedCredits: 800, purchaseCents: 1000, refundedCumulativeCents: 500, alreadyRecoveredCredits: 0, alreadyExceptionCredits: 0, paidBalance: 800 });
  assert.equal(first.recoverableCredits, 400);
  const second = planRefundRecovery({ grantedCredits: 800, purchaseCents: 1000, refundedCumulativeCents: 1000, alreadyRecoveredCredits: first.recoverableCredits, alreadyExceptionCredits: 0, paidBalance: 400 });
  assert.equal(second.recoverableCredits, 400);
  assert.equal(first.recoverableCredits + second.recoverableCredits, 800);
  const store = read("src/lib/server/payments/paypal/prisma-store.ts");
  assert.match(store, /alreadyRecoveredCredits: already, alreadyExceptionCredits: alreadyEx/, "the store counts earlier recoveries of the same payment");
});

test("refunded means returned: recovery is automatic, atomic, never below zero, and records what was already spent", () => {
  const store = read("src/lib/server/payments/paypal/prisma-store.ts");
  assert.match(store, /await applyRefundRecovery\(db, created\.id, `auto:paypal-\$\{r\.kind\}`\)/);
  const rec = read("src/lib/server/reconciliation.ts");
  const fn = rec.slice(rec.indexOf("export async function applyRefundRecovery"));
  assert.match(fn, /updateMany\(\{ where: \{ id, status: "proposed" \}/, "claimed exactly once");
  assert.match(fn, /paidCreditsRemaining: \{ gte: take \}/, "never below zero");
  assert.match(fn, /exceptionCredits: shortfall/, "spent credits become an exception, not a negative balance");
  assert.doesNotMatch(fn, /getRecoveryPolicy/, "not gated by the old review switch");
});

test("every membership charge becomes a refundable purchase on the member's record", () => {
  const store = read("src/lib/server/payments/paypal/prisma-store.ts");
  assert.match(store, /providerRef: `paypal-sale:\$\{providerTxnId\}`, kind: "membership"/);
  assert.match(store, /paypalCapture\.create\(\{ data: \{ captureId: providerTxnId, ledgerId: led\.id \} \}\)/);
  const req = read("src/app/api/payments/paypal/refund-request/route.ts");
  assert.match(req, /row\.userId !== user\.id/, "only the buyer may ask");
});

test("one price list: the old passes and packs are no longer sold", async () => {
  const cat = read("src/lib/server/payments/catalog.ts");
  assert.match(cat, /export const LEGACY_SHOP_RETIRED = true;/);
  assert.match(cat, /if \(LEGACY_SHOP_RETIRED\) return \{ memberships: \[\], coins: \[\] \};/);
  assert.match(cat, /if \(LEGACY_SHOP_RETIRED\) return null;/);
  const shop = read("src/components/mirror/purse/PurseShop.tsx");
  assert.doesNotMatch(shop, /\/api\/payments\/catalog|\/api\/payments\/checkout/);
  assert.match(shop, /<PaypalPlansPanel signedIn \/>/);
  assert.match(shop, /\/api\/payments\/capture/, "a payment already approved can still be confirmed");
});

import { sharedBucketId } from "../../src/lib/server/rate-limit.ts";
test("abuse limits are shared by every server and store no raw identity", () => {
  const rule = { limit: 5, windowMs: 60_000 };
  const a = sharedBucketId("login:203.0.113.9", rule, 1_000_000_000_000);
  assert.match(a.id, /^[0-9a-f]{40}$/, "a one-way hash, never the IP");
  assert.equal(a.id, sharedBucketId("login:203.0.113.9", rule, 1_000_000_000_000 + 59_000 - (1_000_000_000_000 % 60_000)).id, "same window, same counter");
  assert.notEqual(a.id, sharedBucketId("login:203.0.113.10", rule, 1_000_000_000_000).id);
  const rl = read("src/lib/server/rate-limit.ts");
  assert.match(rl, /ON CONFLICT \("id"\) DO UPDATE SET "count" = "RateBucket"\."count" \+ 1 RETURNING "count"/, "atomic increment");
  for (const r of ["auth/login", "auth/register", "payments/checkout", "payments/capture", "payments/paypal/refund-request", "auth/password/reset", "music/generate"])
    assert.match(read(`src/app/api/${r}/route.ts`), /await rateLimitShared\(/, r);
  assert.match(read("prisma/schema.prisma"), /model RateBucket \{/);
});

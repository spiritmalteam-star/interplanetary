import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { handleEvent } from "../../src/lib/server/payments/paypal/engine.ts";
import { summarizeSpending } from "../../src/lib/wallet-spending.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

function store(answer = "credited") {
  const calls = [];
  const events = new Map();
  return {
    calls,
    async recordEvent(e) { if (events.get(e.eventId) === "processed") return "duplicate"; events.set(e.eventId, "received"); return "new"; },
    async finishEvent(id, st) { events.set(id, st); },
    async ledgerByCapture() { return null; },
    async setLedgerStatus() {},
    async refundedSoFar() { return 0; },
    async recordRefundFact() { return "new"; },
    async proposeCreditReview() {},
    async subscription() { return null; },
    async updateSubscription() {},
    async grantPeriod() { return "granted"; },
    async paidBalance() { return 0; },
    async confirmOrder(orderId, capture) { calls.push([orderId, capture]); return answer; },
  };
}

test("an approved order is captured by the webhook even if the buyer never comes back", async () => {
  const s = store();
  assert.equal(await handleEvent(s, { id: "E1", event_type: "CHECKOUT.ORDER.APPROVED", resource: { id: "ORDER1" } }), "processed");
  assert.deepEqual(s.calls, [["ORDER1", true]]);
});

test("a completed capture (also after a PayPal review) is credited through its order, read-only", async () => {
  const s = store();
  const ev = { id: "E2", event_type: "PAYMENT.CAPTURE.COMPLETED", resource: { id: "CAP9", supplementary_data: { related_ids: { order_id: "ORDER9" } } } };
  assert.equal(await handleEvent(s, ev), "processed");
  assert.deepEqual(s.calls, [["ORDER9", false]]);
  /* PayPal delivering the same event again changes nothing */
  assert.equal(await handleEvent(s, ev), "duplicate");
  assert.equal(s.calls.length, 1);
});

test("when the provider does not answer, the webhook asks PayPal to deliver again", async () => {
  const s = store("error");
  assert.equal(await handleEvent(s, { id: "E3", event_type: "CHECKOUT.ORDER.APPROVED", resource: { id: "ORDER3" } }), "failed");
});

test("credits are claimed in the same transaction as the credit — no double credit, no lost credit", () => {
  const src = read("src/lib/server/payments/confirm.ts");
  const tx = src.slice(src.indexOf("db.$transaction"), src.indexOf("return { credited: true"));
  assert.match(tx, /paymentLedger\.updateMany\(\{\s*where: \{ id: row\.id, status: \{ in: OPEN \} \}/);
  assert.match(tx, /if \(claim\.count === 0\) return \{ credited: false/);
  assert.match(tx, /paidCreditsRemaining: \{ increment: coins \}/);
  assert.doesNotMatch(tx, /DEPOSIT_DRY/, "a paid purchase is never refused for the house's own reasons");
  assert.match(src, /cap\.amountMinor === row\.amountCents && \(cap\.currency \?\? ""\)\.toUpperCase\(\) === row\.currency\.toUpperCase\(\)/, "amount AND currency must match");
  assert.match(src, /r\.status !== "created"/, "an order nobody approved is only read, never captured");
});

test("captures are idempotent at PayPal and an already-captured order is read back and verified", () => {
  const src = read("src/lib/server/payments/providers/paypal.ts");
  assert.match(src, /"PayPal-Request-Id": `cap-\$\{orderId\}`/);
  assert.match(src, /ORDER_ALREADY_CAPTURED\/i\.test\(raw\)\) return readPaypalOrder\(orderId\)/);
  assert.match(src, /cap\.status === "PENDING" \? "pending"/);
});

test("the person's ledger never carries internal costs; the price list never carries how prices are made", () => {
  const ledger = read("src/app/api/wallet/ledger/route.ts");
  assert.doesNotMatch(ledger, /rawCostUsd: row/);
  assert.doesNotMatch(read("src/components/mirror/wallet/TransactionsPanel.tsx"), /rawCostUsd/);
  const prices = read("src/app/api/wallet/prices/route.ts");
  assert.doesNotMatch(prices, /multiplier|gemini|provider/i);
});

test("spending by category: spends, automatic returns, purchases, gifts", () => {
  const now = new Date("2026-12-17T12:00:00Z");
  const at = "2026-12-16T10:00:00Z";
  const s = summarizeSpending(
    [
      { actionType: "AKASHIC", creditsDeducted: -5, createdAt: at },
      { actionType: "AKASHIC", creditsDeducted: -5, createdAt: at },
      { actionType: "AKASHIC", creditsDeducted: 5, metadata: { refundOf: "x" }, createdAt: at },
      { actionType: "LIGHT_CODES", creditsDeducted: -15, createdAt: "2026-12-17T08:00:00Z" },
      { actionType: "TOPUP_PURCHASE", creditsDeducted: 4990, createdAt: at },
      { actionType: "DEPOSIT_ZAI", creditsDeducted: 1000, createdAt: at },
    ],
    7,
    now
  );
  assert.equal(s.spent, 20);
  assert.equal(s.returned, 5);
  assert.equal(s.added, 4990);
  assert.deepEqual(s.categories.map((c) => [c.key, c.credits, c.count, c.returned]), [["LIGHT_CODES", 15, 1, 0], ["AKASHIC", 5, 2, 5]]);
  assert.equal(s.daily.length, 7);
  assert.deepEqual(s.daily.slice(-2), [{ date: "2026-12-16", credits: 5 }, { date: "2026-12-17", credits: 15 }]);
});

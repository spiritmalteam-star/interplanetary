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
      { actionType: "TOPUP_PURCHASE", creditsDeducted: 399, createdAt: at },
      { actionType: "DEPOSIT_ZAI", creditsDeducted: 1000, createdAt: at },
    ],
    7,
    now
  );
  assert.equal(s.spent, 20);
  assert.equal(s.returned, 5);
  assert.equal(s.added, 399);
  assert.deepEqual(s.categories.map((c) => [c.key, c.credits, c.count, c.returned]), [["LIGHT_CODES", 15, 1, 0], ["AKASHIC", 5, 2, 5]]);
  assert.equal(s.daily.length, 7);
  assert.deepEqual(s.daily.slice(-2), [{ date: "2026-12-16", credits: 5 }, { date: "2026-12-17", credits: 15 }]);
});

test("the receipt is a real PDF with the receipt number, amount, credits and refunds", async () => {
  const { receiptPdf, receiptNumber } = await import("../../src/lib/server/payments/receipt-pdf.ts");
  const { PDFDocument } = await import("pdf-lib");
  const paidAt = new Date("2026-12-17T08:30:00Z");
  const number = receiptNumber("cmabcdef123xyz9k", paidAt);
  assert.equal(number, "RM-20261217-3XYZ9K");
  const bytes = await receiptPdf({ kind: "coins", number, ledgerId: "cmabcdef123xyz9k", paidAt, buyer: "Genti · g@example.com", item: "399 credits (one-time top-up)", amountMinor: 499, currency: "EUR", credits: 399, method: "PayPal", providerRef: "CAP-1", refundedMinor: 100, status: "Paid · partly refunded" });
  assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), "%PDF-");
  const doc = await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(), 1);
  assert.equal(doc.getTitle(), `Receipt ${number}`);
});

test("a refund tells the buyer once per refund, and every completed charge sends its receipt", async () => {
  const notes = [];
  const s = {
    ...store(),
    async ledgerByCapture() { return { id: "L1", userId: "u1", amountCents: 1000, currency: "EUR", coinsCredited: 100, status: "captured", kind: "coins" }; },
    async notifyRefund(r) { notes.push(r); },
  };
  const ev = { id: "R-EV1", event_type: "PAYMENT.CAPTURE.REFUNDED", resource: { id: "RF1", amount: { value: "10.00", currency_code: "EUR" }, links: [{ rel: "up", href: "https://api.paypal.com/v2/payments/captures/CAP1" }] } };
  assert.equal(await handleEvent(s, ev), "processed");
  assert.deepEqual(notes, [{ ledgerId: "L1", refundId: "RF1", amountMinor: 1000, currency: "EUR" }]);
  assert.match(read("src/lib/server/payments/receipt.ts"), /idempotencyKey: `refund:\$\{o\.refundId\}`/);
  assert.match(read("src/lib/server/payments/receipt.ts"), /idempotencyKey: `receipt:\$\{d\.ledgerId\}`/);
  assert.match(read("src/lib/server/payments/paypal/prisma-store.ts"), /sendPurchaseReceipt\(led\.id\)/, "membership charges get a receipt too");
  const route = read("src/app/api/payments/receipt/[id]/route.ts");
  assert.match(route, /receiptTokenOk\(id, token\)/);
  assert.match(route, /user\.id === data\.userId/, "without the signed link only the owner may open it");
});

test("a creation that breaks after it started gives its credits back", () => {
  const meter = read("src/lib/server/meter.ts");
  assert.match(meter, /guardStream\(res\.body, \(\) => ctx\.refund\("stream_error"\)\)/);
  assert.match(meter, /if \(!id \|\| refundedInStream\) return;/);
  const book = read("src/app/api/dream-book/route.ts");
  assert.match(book, /if \(!payload \|\| inner\.status >= 400\) await ctx\?\.refund/);
  assert.match(book, /await ctx\?\.refund\("weave_threw"\)/);
});

test("receipt money reads like the app: €4.99 in English, 4,99 € in Albanian; a €4.99 top-up is 399 credits at the Explorer rate", async () => {
  const { displayMoney } = await import("../../src/lib/server/payments/paypal/money.ts");
  assert.equal(displayMoney(499, "EUR", "en"), "€4.99");
  assert.match(displayMoney(499, "EUR", "sq"), /^4,99\s€$/);
  const { PROPOSED_PLANS } = await import("../../src/lib/server/payments/paypal/subscriptions.ts");
  const explorer = PROPOSED_PLANS.find((p) => p.key === "explorer");
  assert.equal(Math.floor(499 * (explorer.creditsPerPeriod / explorer.priceMinor)), 399);
});

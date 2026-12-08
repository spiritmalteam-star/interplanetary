// Integration test of credit reservations against a REAL Postgres (run in db-safety CI after `prisma generate`).
// Asserts: never negative under concurrency, idempotent reserve, settle/release exactly once, unused credits return, ledger sums match.
import { PrismaClient } from "@prisma/client";
import { createReservations } from "../src/lib/server/reservations.ts";
import { syncFees, proposeRefundRecoveries, decide, applyApproved, setRecoveryPolicy } from "../src/lib/server/reconciliation.ts";
const db = new PrismaClient();
const R = createReservations(db);
let fails = 0;
const ok = (c, m) => { console.log(`${c ? "PASS" : "FAIL"} ${m}`); if (!c) fails++; };
const wallet = (u) => db.userWallet.findUnique({ where: { userId: u } });
const total = async (u) => { const w = await wallet(u); return w.freeCreditsRemaining + w.paidCreditsRemaining; };
const mk = async (id, free, paid) => { await db.user.create({ data: { id, email: `${id}@fin.test` } }); await db.userWallet.create({ data: { userId: id, freeCreditsRemaining: free, paidCreditsRemaining: paid } }); };

await mk("fa", 2, 3); // 5 total
const conc = await Promise.all(Array.from({ length: 20 }, (_, i) => R.reserve({ userId: "fa", amount: 1, idempotencyKey: `c${i}`, operation: "t" })));
ok(conc.filter((r) => r.ok).length === 5, "20 concurrent 1-credit holds on a 5-credit wallet: exactly 5 succeed");
ok((await total("fa")) === 0, "wallet is exactly 0, never negative");
const w0 = await wallet("fa"); ok(w0.freeCreditsRemaining >= 0 && w0.paidCreditsRemaining >= 0, "neither pool negative");

await mk("fb", 1, 9); // 10
const a = await R.reserve({ userId: "fb", amount: 6, idempotencyKey: "k1", operation: "gen" });
const a2 = await R.reserve({ userId: "fb", amount: 6, idempotencyKey: "k1", operation: "gen" });
ok(a.ok && a2.ok && a.reservationId === a2.reservationId && a2.replay, "same idempotency key returns the same hold");
ok((await total("fb")) === 4, "replayed reserve charged once (10-6=4)");
const par = await Promise.all([1, 2, 3, 4, 5].map(() => R.reserve({ userId: "fb", amount: 2, idempotencyKey: "k2", operation: "gen" })));
ok(new Set(par.filter((r) => r.ok).map((r) => r.reservationId)).size === 1 && (await total("fb")) === 2, "5 parallel same-key reserves create one hold");
const s1 = await R.settle(a.reservationId, 4);
const s2 = await R.settle(a.reservationId, 4);
const s3 = await R.settle(a.reservationId, 0);
ok(s1.ok && s1.consumed === 4 && s1.returned === 2 && !s1.replay, "settle consumes 4, returns 2");
ok(s2.ok && s2.replay && s3.ok && s3.replay, "second/third settle are no-ops");
ok((await total("fb")) === 4, "wallet after settle: 2 + 2 returned = 4 (the second hold of 2 still held)");
const rel = await Promise.all([R.release(par.find((r) => r.ok).reservationId), R.release(par.find((r) => r.ok).reservationId)]);
ok(rel.filter((r) => r.ok && !r.replay).length === 1, "concurrent release closes exactly once");
ok((await total("fb")) === 6, "release returned the hold (4+2=6)");
const over = await R.reserve({ userId: "fb", amount: 5, idempotencyKey: "k3", operation: "gen" });
const so = await R.settle(over.reservationId, 99);
ok(so.ok && so.consumed === 5 && so.returned === 0 && (await total("fb")) === 1, "consumption beyond the hold is capped at the hold (max request cost)");
const poor = await R.reserve({ userId: "fb", amount: 50, idempotencyKey: "k4", operation: "gen" });
ok(!poor.ok && poor.reason === "insufficient" && (await total("fb")) === 1, "insufficient credits: no hold, balance untouched");
ok(!(await R.reserve({ userId: "fb", amount: 0, idempotencyKey: "k5", operation: "x" })).ok && !(await R.reserve({ userId: "fb", amount: -3, idempotencyKey: "k6", operation: "x" })).ok, "zero/negative amounts rejected");
ok(!(await R.reserve({ userId: "fa", amount: 1, idempotencyKey: "k1", operation: "x" })).ok, "another user cannot reuse a key");

await mk("fc", 0, 4);
const e = await R.reserve({ userId: "fc", amount: 3, idempotencyKey: "e1", operation: "gen", ttlMs: -1000 });
ok((await R.expireStale()) >= 1 && (await total("fc")) === 4 && e.ok, "expired holds return to the wallet");


/* ===================== refund reconciliation & fees ===================== */
const sessionOf = (n) => `cs_test_${n}`;
const mkPurchase = async (u, n, credits, cents, balancePaid) => {
  await mk(u, 0, balancePaid);
  await db.payment.create({ data: { userId: u, stripeId: sessionOf(n), type: "credit_pack", amountCents: cents, currency: "usd", status: "complete" } });
  await db.creditLedger.create({ data: { userId: u, actionType: "TOPUP_PURCHASE", creditsDeducted: credits, metadata: { referenceId: `topup:${sessionOf(n)}` } } });
};
const refundEv = (id, n, cum, at) => db.paymentEvent.create({ data: { stripeEventId: id, kind: "refund", stripeObjectId: `ch_${n}`, chargeId: `ch_${n}`, paymentIntentId: `pi_${n}`, customerId: null, userId: null, amountCents: cum, currency: "usd", occurredAt: new Date(at) } });
const fake = (extra = {}) => ({
  checkout: { sessions: {
    list: async ({ payment_intent }) => ({ data: [{ id: sessionOf(payment_intent.replace("pi_", "")) }] }),
    retrieve: async (id) => extra.session?.[id] ?? { id, payment_intent: null },
  } },
  disputes: { retrieve: async (id) => extra.dispute?.[id] ?? { id, amount: 500, currency: "usd", balance_transactions: [] } },
});

await mkPurchase("ra", "ra", 1000, 1000, 1000);
await refundEv("evt_ra1", "ra", 250, 1000);
await refundEv("evt_ra2", "ra", 250, 2000); // duplicate notification, same cumulative amount
await refundEv("evt_ra3", "ra", 500, 3000); // later partial growth
await setRecoveryPolicy(db, "off", "test");
await Promise.all([proposeRefundRecoveries(db, fake()), proposeRefundRecoveries(db, fake())]);
await proposeRefundRecoveries(db, fake()); // a sync that lost the lock-row race is simply retried by the next sync
const rows = await db.refundReconciliation.findMany({ where: { chargeId: "ch_ra" }, orderBy: { createdAt: "asc" } });
ok(rows.length === 3, "three notifications -> exactly three rows even with two concurrent proposers");
const live = rows.filter((r) => r.status === "proposed");
ok(live.reduce((a, r) => a + r.recoverableCredits, 0) === 500 && rows.filter((r) => r.status === "dismissed").length === 1, "cumulative 500/1000 refund: 500 credits owed in total; the duplicate notification owes nothing");
ok((await total("ra")) === 1000, "proposing moved no balance");
const first = live[0];
ok(!(await applyApproved(db, first.id, "f")).ok, "apply refused while policy is off and nothing approved");
await setRecoveryPolicy(db, "review", "test");
ok((await applyApproved(db, first.id, "f")).reason === "not_approved", "apply refused until the founder approves");
ok(await decide(db, first.id, "approve", "founder@test"), "founder approves");
ok(!(await decide(db, first.id, "dismiss", "founder@test")), "an approved proposal cannot be dismissed afterwards");
await db.userWallet.update({ where: { userId: "ra" }, data: { paidCreditsRemaining: { decrement: 100 } } }); // the customer spends 100 after the proposal
const ap = await Promise.all([1, 2, 3, 4, 5].map(() => applyApproved(db, first.id, "f")));
ok(ap.filter((r) => r.ok).length === 1, "five concurrent applies execute exactly once");
const applied = ap.find((r) => r.ok);
const done1 = await db.refundReconciliation.findUnique({ where: { id: first.id } });
ok(applied.applied === done1.appliedCredits && done1.appliedCredits + done1.exceptionCredits >= 0, "applied amount recorded");
ok((await wallet("ra")).paidCreditsRemaining >= 0, "paid pool never negative");
const well = await db.depositLedger.aggregate({ where: { reference: "refund:ch_ra" }, _sum: { amount: true } });
ok((well._sum.amount ?? 0) === done1.appliedCredits, "recovered credits returned to the deposit well, exactly once");
const l2 = (await db.refundReconciliation.findMany({ where: { chargeId: "ch_ra", status: "proposed" } }))[0];
if (l2) { await decide(db, l2.id, "approve", "f"); await applyApproved(db, l2.id, "f"); }
const ledgerRec = await db.creditLedger.aggregate({ where: { userId: "ra", actionType: "REFUND_RECOVERY" }, _sum: { creditsDeducted: true } });
ok(-(ledgerRec._sum.creditsDeducted ?? 0) <= 500 && (await wallet("ra")).paidCreditsRemaining === 1000 - 100 + (ledgerRec._sum.creditsDeducted ?? 0), "total recovered never exceeds the proportional 500; wallet = start - spent - recovered");

await mkPurchase("rb", "rb", 1000, 1000, 0); // everything already consumed
await refundEv("evt_rb1", "rb", 1000, 1000);
await proposeRefundRecoveries(db, fake());
const rb = await db.refundReconciliation.findFirst({ where: { chargeId: "ch_rb" } });
ok(rb.recoverableCredits === 0 && rb.exceptionCredits === 1000, "fully consumed purchase: 1000 credits recorded as an exception, nothing forced");

await refundEv("evt_rc1", "zz", 100, 1000);
await proposeRefundRecoveries(db, { checkout: { sessions: { list: async () => ({ data: [] }), retrieve: async () => ({}) } }, disputes: { retrieve: async () => ({}) } });
ok((await db.refundReconciliation.findUnique({ where: { stripeEventId: "evt_rc1" } })).status === "unresolved", "unknown purchase is marked unresolved, not guessed");

/* fees */
await db.payment.create({ data: { userId: "ra", stripeId: "cs_fee_ok", type: "credit_pack", amountCents: 1000, currency: "usd", status: "complete" } });
await db.payment.create({ data: { userId: "ra", stripeId: "cs_fee_pending", type: "credit_pack", amountCents: 500, currency: "usd", status: "complete" } });
await db.payment.create({ data: { userId: "ra", stripeId: "cs_fee_sub", type: "subscription", amountCents: 900, currency: "usd", status: "complete" } });
await db.paymentEvent.create({ data: { stripeEventId: "evt_dp1", kind: "dispute_opened", stripeObjectId: "dp_1", chargeId: "ch_ra", amountCents: 700, currency: "usd", occurredAt: new Date() } });
const fees = fake({ session: {
  cs_fee_ok: { id: "cs_fee_ok", payment_intent: { id: "pi_ok", latest_charge: { id: "ch_ok", currency: "usd", balance_transaction: { amount: 1000, fee: 59, net: 941, currency: "eur", exchange_rate: 0.92, fee_details: [{ type: "stripe_fee", amount: 59 }] } } } },
  cs_fee_pending: { id: "cs_fee_pending", payment_intent: { id: "pi_p", latest_charge: { id: "ch_p", currency: "usd", balance_transaction: null } } },
}, dispute: { dp_1: { id: "dp_1", amount: 700, currency: "usd", balance_transactions: [{ amount: -700, fee: 1500, net: -2200, currency: "usd", fee_details: [{ type: "stripe_fee", amount: 1500 }] }] } } });
const fr = await syncFees(db, fees, 50);
const f1 = await db.paymentFee.findUnique({ where: { objectId: "ch_ok" } });
ok(f1.status === "verified" && f1.grossCents === 1000 && f1.feeCents === 59 && f1.netCents === 941 && f1.settlementCurrency === "eur" && f1.exchangeRate === "0.92", "verified fee: gross/fee/net/settlement currency/exchange rate stored exactly");
const f2 = await db.paymentFee.findUnique({ where: { objectId: "ch_p" } });
ok(f2.status === "pending" && f2.feeCents === null, "no balance transaction yet: pending with fee null, never zero");
const f3 = await db.paymentFee.findUnique({ where: { objectId: "cs:cs_fee_sub" } });
ok(f3.status === "unavailable" && f3.feeCents === null, "subscription checkout: unavailable, never zero");
const f4 = await db.paymentFee.findUnique({ where: { objectId: "dp_1" } });
ok(f4.status === "verified" && f4.feeCents === 1500 && f4.kind === "dispute", "dispute fee recorded");
const again = await syncFees(db, fees, 50);
ok((await db.paymentFee.count({ where: { objectId: { in: ["ch_ok", "ch_p", "cs:cs_fee_sub", "dp_1"] } } })) === 4, "re-sync is idempotent (no duplicate rows)");

for (const u of ["fa", "fb", "fc"]) {
  const lg = await db.creditLedger.aggregate({ where: { userId: u }, _sum: { creditsDeducted: true } });
  const start = { fa: 5, fb: 10, fc: 4 }[u];
  ok(start + (lg._sum.creditsDeducted ?? 0) === (await total(u)), `ledger reconciles with wallet for ${u}`);
}
await db.$disconnect();
if (fails) { console.error(`${fails} FAILED`); process.exit(1); }
console.log("ALL FINANCIAL INTEGRATION CHECKS PASSED");

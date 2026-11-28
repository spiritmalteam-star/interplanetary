// Integration test of credit reservations against a REAL Postgres (run in db-safety CI after `prisma generate`).
// Asserts: never negative under concurrency, idempotent reserve, settle/release exactly once, unused credits return, ledger sums match.
import { PrismaClient } from "@prisma/client";
import { createReservations } from "../src/lib/server/reservations.ts";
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

for (const u of ["fa", "fb", "fc"]) {
  const lg = await db.creditLedger.aggregate({ where: { userId: u }, _sum: { creditsDeducted: true } });
  const start = { fa: 5, fb: 10, fc: 4 }[u];
  ok(start + (lg._sum.creditsDeducted ?? 0) === (await total(u)), `ledger reconciles with wallet for ${u}`);
}
await db.$disconnect();
if (fails) { console.error(`${fails} FAILED`); process.exit(1); }
console.log("ALL FINANCIAL INTEGRATION CHECKS PASSED");

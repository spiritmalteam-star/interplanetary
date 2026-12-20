import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { reconcileLots, spendOrder } from "../../src/lib/server/credit-lots-core.ts";

const day = 86400000;
const lot = (id, kind, granted, remaining, expiresIn, created = 0) => ({ id, kind, granted, remaining, expiresAt: expiresIn == null ? null : new Date(Date.UTC(2027, 0, 1) + expiresIn * day), createdAt: new Date(Date.UTC(2026, 0, 1) + created * day) });

test("membership credits are spent first, then the coins that end soonest", () => {
  assert.deepEqual(spendOrder([lot("c2", "coins", 100, 100, 300), lot("p", "plan", 50, 50, null), lot("c1", "coins", 100, 100, 100)]).map((r) => r.id), ["p", "c1", "c2"]);
});

test("a spend takes what ends first; the old endless credits are used last", () => {
  const rows = [lot("p", "plan", 50, 50, null), lot("c1", "coins", 100, 100, 100)];
  /* wallet 190 = 150 in lots + 40 endless; 70 spent → 120 */
  const r = reconcileLots(rows, 120, 40);
  assert.equal(r.lots.get("p"), 0);
  assert.equal(r.lots.get("c1"), 80);
  assert.equal(r.endless, 40);
  /* everything in the lots spent, then 10 of the endless */
  const r2 = reconcileLots(rows, 30, 40);
  assert.equal(r2.lots.get("p") + r2.lots.get("c1"), 0);
  assert.equal(r2.endless, 30);
});

test("a return (a hold settled lower) goes back to the lots, never above their grant; the rest is endless", () => {
  const rows = [lot("p", "plan", 50, 0, null), lot("c1", "coins", 100, 60, 100)];
  const r = reconcileLots(rows, 60 + 30 + 10, 0); /* 40 came back */
  assert.equal(r.lots.get("p"), 40);
  assert.equal(r.lots.get("c1"), 60);
  assert.equal(r.endless, 0);
  const r2 = reconcileLots(rows, 60 + 200, 0); /* more came back than the lots can hold */
  assert.equal(r2.lots.get("p"), 50);
  assert.equal(r2.lots.get("c1"), 100);
  assert.equal(r2.endless, 110);
});

test("nothing moved: nothing changes", () => {
  const rows = [lot("p", "plan", 50, 20, null), lot("c1", "coins", 100, 100, 100)];
  const r = reconcileLots(rows, 120 + 5, 5);
  assert.equal(r.lots.get("p"), 20);
  assert.equal(r.lots.get("c1"), 100);
  assert.equal(r.endless, 5);
});

test("the lots are made only after a captured, credited purchase; terms are told before paying", () => {
  const confirm = readFileSync(new URL("../../src/lib/server/payments/confirm.ts", import.meta.url), "utf8");
  assert.match(confirm, /await audit\("purchase_credited"[\s\S]{0,10}|recordCreditLot\(\{ userId, kind: row\.kind === "membership" \? "plan" : "coins", credits: coins, reference: `ledger:\$\{row\.id\}` \}\);\n\s*await audit\("purchase_credited"/);
  const lots = readFileSync(new URL("../../src/lib/server/credit-lots.ts", import.meta.url), "utf8");
  assert.match(lots, /export const COINS_VALID_DAYS = 365;/);
  assert.match(lots, /actionType: "CREDIT_EXPIRY"/);
  assert.match(lots, /paidCreditsRemaining: \{ gte: take \}/);
  const terms = readFileSync(new URL("../../src/app/terms/page.tsx", import.meta.url), "utf8");
  assert.match(terms, /credits you buy last for one year from the day you buy them/);
  const topup = readFileSync(new URL("../../src/components/mirror/purse/TopUpPanel.tsx", import.meta.url), "utf8");
  assert.match(topup, /Bought credits stay valid for one year/);
});

test("HealX and Manifest answer 3 times a day where the plan does not reach them; the profile marks them open with their allowance", () => {
  const tier = readFileSync(new URL("../../src/lib/server/orb-tier.ts", import.meta.url), "utf8");
  assert.match(tier, /export const TRIAL_SCOPES: Record<string, number> = \{ healx: 3, manifest: 3 \};/);
  assert.match(tier, /code: "trial_spent"/);
  const scope = readFileSync(new URL("../../src/app/api/mirror-scope/route.ts", import.meta.url), "utf8");
  assert.match(scope, /scopeGate\(req, scope, \{ trial: true \}\)/);
  const live = readFileSync(new URL("../../src/app/api/mirror-live/token/route.ts", import.meta.url), "utf8");
  /* a voice call in HealX / Manifest is one of the day's uses, and a short one */
  assert.match(live, /scopeAccess\(req, mini\.key, \{ trial: true \}\)/);
  assert.match(live, /expireTime: new Date\(now \+ \(trial \? 5 : 30\) \* 60_000\)/);
  const prof = readFileSync(new URL("../../src/app/api/orb/profile/route.ts", import.meta.url), "utf8");
  assert.match(prof, /scopeOpenFor\(tier, k\) \|\| k in trial/);
});

test("cool phones: no endless repaint animations at rest; the Orb draws fewer pixels and frames on phones", () => {
  const css = readFileSync(new URL("../../src/app/globals.css", import.meta.url), "utf8");
  assert.match(css, /animation: rc-call-invite 2\.6s ease-out 1\.2s 3;/);
  assert.match(css, /@media \(pointer: coarse\) \{\n  \.rc-hall \.mm-orb__hold \{ animation: none; \}/);
  const sphere = readFileSync(new URL("../../src/components/mirror/world/LivingMirrorSphere.tsx", import.meta.url), "utf8");
  assert.match(sphere, /const restGap = 1000 \/ 10;/);
  assert.match(sphere, /#define STEPS \$\{coarseNow \|\| perfLite\(\) \? 40 : 56\}/);
});

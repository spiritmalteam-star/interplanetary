import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { generateKeyPairSync, sign as cryptoSign } from "node:crypto";
import { verifyWhopUserToken, WHOP_USER_TOKEN_ISSUER, WHOP_USER_TOKEN_JWK, MIRROR_ENTRANCE, accessLevelOf, isCompanyId, isExperienceId } from "../../src/lib/server/whop/app-core.ts";
import { whopConfig } from "../../src/lib/server/payments/whop/config.ts";
import { engineConfig, handleWhopEvent, normalizeMembership, normalizePayment, sandboxBlocked } from "../../src/lib/server/payments/whop/engine.ts";
import { whopReport, USD_PER_CREDIT, PRICE_MULTIPLE } from "../../src/lib/server/payments/whop/report-core.ts";

const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

/* ---------------- the iframe user token ---------------- */

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const JWK = JSON.stringify(publicKey.export({ format: "jwk" }));
const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const mint = (claims, header = { alg: "ES256" }) => {
  const data = `${b(header)}.${b(claims)}`;
  return `${data}.${cryptoSign("sha256", Buffer.from(data), { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
};
const now = Math.floor(Date.now() / 1000);
const good = { iss: WHOP_USER_TOKEN_ISSUER, aud: "app_reflect", sub: "user_viewer01", exp: now + 300 };

test("a Whop iframe token verifies only with Whop's key, Whop's issuer and OUR app id", () => {
  assert.deepEqual(verifyWhopUserToken(mint(good), { appId: "app_reflect", jwk: JWK }), { ok: true, whopUserId: "user_viewer01", appId: "app_reflect" });
  assert.equal(verifyWhopUserToken(mint({ ...good, aud: "app_someone_else" }), { appId: "app_reflect", jwk: JWK }).reason, "audience");
  assert.equal(verifyWhopUserToken(mint({ ...good, aud: ["app_reflect"] }), { appId: "app_reflect", jwk: JWK }).reason, "audience", "an array audience is refused, like Whop's own verifier");
  assert.equal(verifyWhopUserToken(mint({ ...good, iss: "https://evil" }), { appId: "app_reflect", jwk: JWK }).reason, "issuer");
  assert.equal(verifyWhopUserToken(mint({ ...good, exp: now - 3600 }), { appId: "app_reflect", jwk: JWK }).reason, "expired");
  assert.equal(verifyWhopUserToken(mint({ ...good, sub: "biz_x" }), { appId: "app_reflect", jwk: JWK }).reason, "subject");
  assert.equal(verifyWhopUserToken(mint(good, { alg: "HS256" }), { appId: "app_reflect", jwk: JWK }).reason, "alg");
  assert.equal(verifyWhopUserToken(mint(good), { appId: "app_reflect" }).reason, "signature", "our test key is not Whop's key");
  assert.equal(verifyWhopUserToken(mint(good), { appId: "", jwk: JWK }).reason, "app_id_unset", "no app id configured = nothing is trusted");
  assert.equal(verifyWhopUserToken(null, { appId: "app_reflect", jwk: JWK }).reason, "missing");
  const t = mint(good);
  assert.equal(verifyWhopUserToken(t.slice(0, -3) + "AAA", { appId: "app_reflect", jwk: JWK }).reason, "signature");
});

test("Whop's published key is a P-256 public key (no private part)", () => {
  const k = JSON.parse(WHOP_USER_TOKEN_JWK);
  assert.equal(k.kty, "EC");
  assert.equal(k.crv, "P-256");
  assert.equal(k.d, undefined);
});

test("Open the Mirror goes to our own entrance with nothing about the viewer in the URL", () => {
  const u = new URL(MIRROR_ENTRANCE);
  assert.equal(u.origin, "https://www.reflectme.space");
  assert.equal(u.search, "");
  assert.equal(u.hash, "");
  const home = src("src/components/whop/WhopAppHome.tsx");
  assert.match(home, /openExternalUrl\(\{ url: MIRROR_ENTRANCE \}\)/);
  assert.doesNotMatch(home, /localStorage|sessionStorage/);
  const enter = src("src/app/api/auth/whop/enter/route.ts");
  assert.match(enter, /if \(signedIn\) return go\("\/"\)/, "already signed in = no second sign-in");
  assert.match(enter, /\/api\/auth\/whop\?next=/);
});

test("ids and access levels from Whop are validated", () => {
  assert.ok(isExperienceId("exp_abc123"));
  assert.ok(!isExperienceId("../../etc"));
  assert.ok(isCompanyId("biz_oNXnrK7m1W5jvS"));
  assert.equal(accessLevelOf({ has_access: true, access_level: "admin" }), "admin");
  assert.equal(accessLevelOf({ has_access: true, access_level: "customer" }), "customer");
  assert.equal(accessLevelOf({ has_access: false, access_level: "admin" }), "no_access");
  assert.equal(accessLevelOf(null), "no_access");
});

test("every Whop-app API checks the signed viewer and stays shut while the app flag is off", () => {
  for (const f of ["src/app/api/whop-app/me/route.ts", "src/app/api/whop-app/manage/route.ts", "src/app/api/whop-app/checkout/route.ts", "src/app/api/whop-app/dashboard/route.ts"]) {
    const s = src(f);
    assert.match(s, /appEnabled/, f);
    assert.match(s, /whopViewer\(req\.headers\)/, f);
    assert.ok(s.indexOf("whopViewer(req.headers)") < s.indexOf("NextResponse.json({", s.indexOf("whopViewer(req.headers)") + 1) + 1, f);
  }
  assert.equal(whopConfig({}).appEnabled, false);
});

test("the dashboard view is for admins of the Reflect Me business only", () => {
  const s = src("src/app/api/whop-app/dashboard/route.ts");
  assert.match(s, /companyId !== c\.accountId/);
  assert.match(s, /level !== "admin"/);
  assert.doesNotMatch(s, /amountMinor|email/, "no money and no personal data in the Whop dashboard view");
});

test("management inside Whop touches only the viewer's own membership", () => {
  const s = src("src/lib/server/whop/app.ts");
  assert.match(s, /if \(m\.whopUserId === whopUserId\) return m;/);
  assert.match(s, /m\.userId === ident\.userId \? m : null/);
});

test("in-app checkout from Whop obeys the same doors and credits only by webhook", () => {
  const s = src("src/app/api/whop-app/checkout/route.ts");
  assert.match(s, /\(await whopDoors\(c\)\)\.checkout/);
  assert.match(s, /consent !== true/);
  assert.match(s, /already_member/);
  assert.doesNotMatch(s, /grantWalletCredits|grantPayment/);
  assert.match(src("src/components/whop/WhopAppHome.tsx"), /inAppPurchase\(\{ planId: j\.planId, id: j\.checkoutId \}\)/);
});

test("only the Whop app paths may be framed, and only by Whop", () => {
  const n = src("next.config.ts");
  assert.match(n, /source: "\/whop-app\/:path\*"/);
  assert.match(n, /frame-ancestors 'self' https:\/\/whop\.com https:\/\/\*\.whop\.com/);
  assert.match(n, /\{ key: "X-Frame-Options", value: "SAMEORIGIN" \}/, "every other page keeps its frame lock");
  assert.match(n, /"frame-ancestors 'self'",/);
});

/* ---------------- sandbox can never grant production access ---------------- */

test("a sandbox purchase is recorded but never credited on the production deployment", async () => {
  assert.equal(sandboxBlocked("sandbox", "production"), true);
  assert.equal(sandboxBlocked("sandbox", "preview"), false);
  assert.equal(sandboxBlocked("production", "production"), false);
  const env = { WHOP_API_KEY: "k", WHOP_ACCOUNT_ID: "biz_sandbox1", WHOP_PRODUCT_ID: "prod_sandbox1", WHOP_EXPLORER_PLAN_ID: "plan_sbx1", WHOP_EXPANSION_PLAN_ID: "plan_sbx2", WHOP_INFINITE_EXPLORER_PLAN_ID: "plan_sbx3", WHOP_WEBHOOK_SECRET: "ws_x" };
  const cfg = engineConfig(whopConfig(env), "production");
  assert.equal(cfg.grantsAllowed, false);
  const saved = new Map();
  const grants = [];
  const store = {
    recordEvent: async () => "new", finishEvent: async () => {}, checkout: async () => null, completeCheckout: async () => {},
    userForWhopId: async () => "u1", membership: async (id) => saved.get(id) ?? null, saveMembership: async (r) => saved.set(r.membershipId, r),
    unclaimedMemberships: async () => [], payment: async (id) => saved.get(id) ?? null, savePayment: async (r) => saved.set(r.paymentId, r), paymentsOf: async () => [],
    grantPayment: async (p) => { grants.push(p); return "granted"; }, recordRefund: async () => "new", refundedSoFar: async () => 0, recoverCredits: async () => 0,
    otherProviderActive: async () => false, flag: async () => {},
  };
  const api = {
    membership: async () => normalizeMembership({ id: "mem_s", status: "active", user_id: "user_s1", product_id: "prod_sandbox1", variant_id: "plan_sbx1", account: { id: "biz_sandbox1" }, metadata: {} }),
    payment: async () => normalizePayment({ id: "pay_s", status: "paid", membership_id: "mem_s", user: { id: "user_s1" }, product_id: "prod_sandbox1", variant_id: "plan_sbx1", account_id: "biz_sandbox1", currency: "eur", total: { amount: "9.99", currency: "eur" }, subtotal: { amount: "9.99", currency: "eur" }, metadata: {} }),
    refund: async () => null, dispute: async () => null,
  };
  assert.equal(await handleWhopEvent(store, api, cfg, { id: "e1", type: "payment.succeeded", data: { id: "pay_s" }, account_id: "biz_sandbox1" }), "processed");
  assert.equal(grants.length, 0);
  assert.equal(saved.get("pay_s").verdict, "sandbox_hold");
  /* the same world on a preview credits normally */
  const grants2 = [];
  const store2 = { ...store, payment: async () => null, grantPayment: async (p) => { grants2.push(p); return "granted"; } };
  await handleWhopEvent(store2, api, engineConfig(whopConfig(env), "preview"), { id: "e2", type: "payment.succeeded", data: { id: "pay_s" }, account_id: "biz_sandbox1" });
  assert.equal(grants2.length, 1);
});

test("Whop tiers count only for the current Whop world, and never the sandbox on production", () => {
  const t = src("src/lib/server/orb-tier.ts");
  assert.match(t, /environment: world/);
  assert.match(t, /whopWorldProd \|\| process\.env\.VERCEL_ENV !== "production"/);
});

/* ---------------- per-member finances ---------------- */

test("per-member report: revenue, fees, refunds, net, credits, AI cost (recorded + flagged estimate), margin, MRR, retention, conversion", () => {
  const plans = [{ key: "explorer", priceMinor: 999, currency: "EUR", periodDays: 30 }, { key: "infinite-explorer", priceMinor: 4999, currency: "EUR", periodDays: 30 }];
  const members = [
    { membershipId: "mem_a", userId: "ua", whopUserId: "user_a", planKey: "explorer", status: "active", cancelAtPeriodEnd: false, createdAt: "2026-11-01" },
    { membershipId: "mem_b", userId: "ub", whopUserId: "user_b", planKey: "infinite-explorer", status: "active", cancelAtPeriodEnd: true, createdAt: "2026-11-01" },
    { membershipId: "mem_c", userId: null, whopUserId: "user_c", planKey: "explorer", status: "expired", cancelAtPeriodEnd: false, createdAt: "2026-10-01" },
  ];
  const P = (o) => ({ currency: "EUR", feeMinor: 80, refundedMinor: 0, creditsGranted: 800, creditsRecovered: 0, verdict: "credited", status: "paid", billingReason: "subscription_create", paidAt: "2026-11-01", ...o });
  const payments = [
    P({ paymentId: "p1", membershipId: "mem_a", userId: "ua", amountMinor: 999 }),
    P({ paymentId: "p2", membershipId: "mem_a", userId: "ua", amountMinor: 999, billingReason: "subscription_cycle" }),
    P({ paymentId: "p3", membershipId: "mem_b", userId: "ub", amountMinor: 4999, feeMinor: 300, refundedMinor: 2500, creditsGranted: 4500, creditsRecovered: 2250 }),
    P({ paymentId: "p4", membershipId: "mem_c", userId: null, amountMinor: 999, verdict: "awaiting_claim", creditsGranted: 0 }),
    P({ paymentId: "p5", membershipId: "mem_a", userId: "ua", amountMinor: 999, status: "open", verdict: "not_paid", creditsGranted: 0 }),
  ];
  const usage = { ua: { creditsSpent: 1000, recordedCostUsd: 0.3, uncostedCredits: 200 }, ub: { creditsSpent: 100, recordedCostUsd: 0.05, uncostedCredits: 0 } };
  const r = whopReport({ members, payments, usage, plans, checkouts: { created: 10, completed: 4 }, linkedWhopAccounts: 5, eurPerUsd: 0.9 });
  const a = r.members.find((m) => m.membershipId === "mem_a");
  assert.equal(a.revenueMinor, 1998, "a failed renewal is not revenue");
  assert.equal(a.paidPeriods, 2);
  assert.equal(a.netMinor, 1998 - 160);
  assert.equal(a.aiCostUsd, Math.round((0.3 + (200 * USD_PER_CREDIT) / PRICE_MULTIPLE) * 100) / 100);
  assert.equal(a.aiCostEstimated, true);
  assert.equal(a.marginEur, Math.round(((1998 - 160) / 100 - a.aiCostUsd * 0.9) * 100) / 100);
  const bb = r.members.find((m) => m.membershipId === "mem_b");
  assert.equal(bb.netMinor, 4999 - 300 - 2500);
  assert.equal(bb.creditsRecovered, 2250);
  assert.equal(r.members.find((m) => m.membershipId === "mem_c").creditsConsumed, null, "an unclaimed membership has no account usage");
  assert.equal(r.totals.revenueMinor.EUR, 1998 + 4999 + 999);
  assert.equal(r.totals.mrrMinor.EUR, Math.round((999 * 365) / 12 / 30), "only renewing active memberships count toward MRR");
  assert.deepEqual([r.retention.everPaid, r.retention.active, r.retention.scheduledToEnd, r.retention.ended], [3, 2, 1, 1]);
  assert.equal(r.retention.renewedPct, 33.3);
  assert.equal(r.conversion.checkoutCompletionPct, 40);
  assert.equal(r.conversion.payingLinkedAccounts, 2);
  const noRate = whopReport({ members, payments, usage, plans, checkouts: { created: 0, completed: 0 }, linkedWhopAccounts: 0, eurPerUsd: null });
  assert.equal(noRate.totals.marginEur, null);
  assert.equal(noRate.conversion.checkoutCompletionPct, null);
});

test("the report is founder-only and shows accounts by internal id, never email", () => {
  const s = src("src/app/api/admin/founder/whop/report/route.ts");
  assert.match(s, /if \(!\(await isAdminRequest\(req\)\)\) return NextResponse\.json\(\{ error: "Not found" \}, \{ status: 404/);
  assert.doesNotMatch(s, /email/);
});

/* ---------------- the auth e2e repair keeps the lock ---------------- */

test("the CI founder session stands in for Google only on a throwaway sqlite db; the password door must still refuse the founder", () => {
  const m = src("qa/mint_founder_session.mjs");
  assert.match(m, /startsWith\("file:"\)/);
  assert.match(m, /refusing: not on a Vercel deployment/);
  assert.match(m, /m: "google"/);
  const e = src("qa/founder_e2e.py");
  assert.match(e, /founder email refused at the password door/);
  assert.match(e, /no founder access through the password door/);
  assert.doesNotMatch(src("src/lib/server/admin.ts"), /CI|ci-only|AUTH_E2E/, "the app has no test door");
});

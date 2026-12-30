import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanExchange, EXCHANGE_DEFAULTS } from "../../src/lib/server/exchange-rules.ts";
import { MAKERS_REST_MS, MIRROR_BUSY_MS, readSignal, restingNow, signalFrom } from "../../src/lib/server/house-signals-core.ts";
import { countryCode, lastDays, looksLikeBot, visitCode } from "../../src/lib/server/visits-core.ts";

const read = (f) => readFileSync(f, "utf8");

test("payments start paused and the house open to accounts, also for settings saved before the switches existed", () => {
  assert.equal(EXCHANGE_DEFAULTS.paymentsPaused, true);
  assert.equal(EXCHANGE_DEFAULTS.openToMembers, true);
  assert.equal(cleanExchange({ apiMultiplier: 1.8 }).paymentsPaused, true);
  assert.equal(cleanExchange({ paymentsPaused: false, openToMembers: false }).paymentsPaused, false);
  assert.equal(cleanExchange({ openToMembers: false }).openToMembers, false);
});

test("every door that takes new money asks the pause; confirming, refunding and cancelling never do", () => {
  for (const f of ["payments/checkout", "payments/paypal/subscribe", "payments/paypal/offers", "payments/topups", "billing/checkout"])
    assert.match(read(`src/app/api/${f}/route.ts`), /paymentsPaused\(\)/, f);
  assert.match(read("src/lib/server/whop/oauth.ts"), /checkout: doors\.checkout && !\(await paymentsPaused\(\)\)/);
  for (const f of ["payments/capture", "payments/paypal/refund-request", "payments/paypal/cancel", "webhooks/paypal"])
    assert.doesNotMatch(read(`src/app/api/${f}/route.ts`), /paymentsPaused/, f);
});

test("a refusal is read for what it is: spent, busy, or nothing lasting", () => {
  assert.equal(signalFrom("gemini", 'gemini-2.5-flash-image: 402 { "message": "Your prepayment credits are depleted." }'), "spent");
  assert.equal(signalFrom("gemini", "Gemini chat 429: per-minute limit"), null, "a passing limit does not close the makers");
  assert.equal(signalFrom("gemini", "Gemini chat 400: blocked"), null);
  assert.equal(signalFrom("zai", 'Z.ai chat 429: {"error":{"code":"1302"}}'), "busy");
  assert.equal(signalFrom("zai", "Z.ai chat 429: 1113 insufficient balance"), "spent");
  assert.equal(signalFrom("zai", "Z.ai chat 400: bad"), null);
});

test("the resting notes pass by themselves", () => {
  const now = 1_000_000_000;
  assert.deepEqual(restingNow({ makers: null, mirror: null }, now), { makers: false, mirror: null });
  assert.equal(restingNow({ makers: null, mirror: { kind: "busy", at: now - MIRROR_BUSY_MS + 1 } }, now).mirror, "busy");
  assert.equal(restingNow({ makers: null, mirror: { kind: "busy", at: now - MIRROR_BUSY_MS } }, now).mirror, null);
  assert.equal(restingNow({ makers: { kind: "spent", at: now - MAKERS_REST_MS }, mirror: null }, now).makers, false);
  assert.equal(readSignal({ kind: "x", at: 1 }), null);
});

test("a visitor's code changes every day and never holds the address", () => {
  const a = visitCode("s", "2026-12-26", "1.2.3.4", "UA");
  assert.equal(a, visitCode("s", "2026-12-26", "1.2.3.4", "UA"));
  assert.notEqual(a, visitCode("s", "2026-12-27", "1.2.3.4", "UA"));
  assert.ok(!a.includes("1.2.3.4"));
  assert.ok(looksLikeBot("Googlebot/2.1") && looksLikeBot("") && !looksLikeBot("Mozilla/5.0 (iPhone)"));
  assert.deepEqual(lastDays(3, "2027-01-01"), ["2026-12-30", "2026-12-31", "2027-01-01"]);
});

test("guests sign in first; the founder's numbers stay the founder's", () => {
  assert.match(read("src/lib/server/meter.ts"), /\(exchange\.openToMembers \|\| exchange\.freeTaste\) && isGuest && !GUEST_DOORS\.has\(operation\)/);
  assert.match(read("src/lib/server/allowance.ts"), /if \(conf\.openToMembers && !first\)\s*return \{ ok: false, status: 401, code: "sign_in_required"/);
  for (const f of ["growth", "recheck"]) assert.match(read(`src/app/api/admin/founder/${f}/route.ts`), /if \(!\(await isAdminRequest\(req\)\)\) return NextResponse\.json\(\{ error: "Not found" \}, \{ status: 404/);
});

test("sign-ups are counted by country and never tied to a person", () => {
  assert.equal(countryCode("al"), "AL");
  for (const bad of [null, "", "ALB", "1.2.3.4"]) assert.equal(countryCode(bad), "??");
  const lib = read("src/lib/server/signup-count.ts");
  assert.doesNotMatch(lib.replace(/\/\*[\s\S]*?\*\//g, ""), /email|userId|requestIp|forwarded/i);
  for (const f of ["register", "google/callback", "whop/callback"]) assert.match(read(`src/app/api/auth/${f}/route.ts`), /await countSignup\(req\);/, f);
  assert.match(read("src/app/api/auth/google/callback/route.ts"), /if \(!existing\) await countSignup/);
});

test("the founder's sign-up statistics carry no name, email or account id", () => {
  assert.doesNotMatch(read("src/app/api/admin/founder/growth/route.ts"), /email: true|name: true/);
  assert.doesNotMatch(read("src/components/mirror/admin/FounderGrowth.tsx"), /u\.(email|name)/);
  assert.match(read("src/components/mirror/admin/FounderGrowth.tsx"), /<FounderSiteAnalytics \/>/);
});

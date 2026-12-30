import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { categoryOf, cleanExchange, dayIn, EXCHANGE_DEFAULTS } from "../../src/lib/server/exchange-rules.ts";

const read = (f) => readFileSync(f, "utf8");

test("the founder's configuration is the default, and every value is cleaned into bounds", () => {
  const d = EXCHANGE_DEFAULTS;
  assert.equal(d.websiteMultiplier, 2);
  assert.equal(d.mcpMultiplier, 1.8);
  assert.equal(d.apiMultiplier, 1.8);
  assert.equal(d.guestDailyAllowancePerEligibleCategory, 10);
  assert.equal(d.memberDailyAllowancePerEligibleCategory, 86);
  assert.equal(d.registeredVoiceEnabled, true);
  assert.equal(d.apiEnabled, true);
  assert.equal(d.dailyProviderBudget, 100);
  assert.equal(d.externalGeminiAllowed, false, "outside callers never reach Gemini until the founder allows it");
  assert.deepEqual(d.guestCategories, ["mirror", "healx"]);
  assert.deepEqual(d.paidOnlyCategories, ["hyperx", "evolvemed", "akashic", "book"]);
  const c = cleanExchange({ websiteMultiplier: 0, guestDailyAllowancePerEligibleCategory: -5, memberDailyAllowancePerEligibleCategory: 1e9, resetTimeZone: "Mars/Olympus", apiEnabled: "yes", guestCategories: ["mirror", "DROP TABLE"] });
  assert.equal(c.websiteMultiplier, 1, "a price can never fall below cost");
  assert.equal(c.guestDailyAllowancePerEligibleCategory, 0);
  assert.equal(c.memberDailyAllowancePerEligibleCategory, 10000);
  assert.equal(c.resetTimeZone, "Europe/Tirane");
  assert.equal(c.apiEnabled, true, "only a real boolean changes a switch");
  assert.deepEqual(c.guestCategories, ["mirror"]);
});

test("one name per category, so no alias opens a second allowance; the day follows the founder's time zone", () => {
  for (const a of ["", null, "mirror", "interplanetary", "central", "MIRROR"]) assert.equal(categoryOf(a), "mirror");
  assert.equal(categoryOf("healing"), "healx");
  assert.equal(categoryOf("hyperx"), "hyperx");
  assert.equal(dayIn("Europe/Tirane", new Date("2026-12-13T23:30:00Z")), "2026-12-14", "past midnight in Tirana is tomorrow");
});

test("the counter rises atomically, only while under the limit; a failed answer gives the question back", () => {
  const a = read("src/lib/server/allowance.ts");
  assert.match(a, /updateMany\(\{ where: \{ subject, category, day, count: \{ lt: limit \} \}, data: \{ count: \{ increment: 1 \} \} \}\)/);
  assert.match(a, /if \(res\.status >= 400\) await verdict\.release\(\)/);
  assert.match(a, /consume\(net, category, day, limit \* 3\)/, "a guest is counted by passage and by network");
  assert.match(read("prisma/schema.prisma"), /@@unique\(\[subject, category, day\]\)/);
});

test("guests: only Mirror and HealX, never the voice; members: voice while the founder keeps it open", () => {
  const a = read("src/lib/server/allowance.ts");
  assert.match(a, /if \(!first && !conf\.guestCategories\.includes\(category\)\)[\s\S]{0,80}status: 401, code: "sign_in_required"/);
  const voice = a.slice(a.indexOf("export async function decideVoice"));
  assert.match(voice, /if \(guest\) return \{ ok: false, status: 401/);
  assert.match(voice, /if \(!conf\.registeredVoiceEnabled\)/);
  assert.match(read("src/app/api/mirror-live/token/route.ts"), /export const POST = gateVoice\(/);
  for (const f of ["src/app/api/transmission/route.ts", "src/app/api/mirror-scope/route.ts"])
    assert.match(read(f), /export const POST = gateQuestion\(/, f);
  /* the branches' growth: members only first (founder, 2026-12-14), then the day's questions */
  const grow = read("src/app/api/orb/grow/route.ts");
  assert.match(grow, /const metered = gateQuestion\(/);
  assert.match(grow, /export const POST = async \(req: NextRequest\) => \(await branchesGate\(req\)\) \?\? metered\(req\);/);
});

test("the external API obeys the founder's switch; images (which may use Gemini) stay closed to outside callers", () => {
  for (const f of ["chat", "channel"]) assert.match(read(`src/app/api/v1/${f}/route.ts`), /export const POST = gateApi\(postInner\)/);
  assert.match(read("src/app/api/v1/images/route.ts"), /export const POST = gateApi\(gateExternalGemini\(postInner\)\)/);
  assert.doesNotMatch(read("src/lib/model-allocation.ts"), /v1_(chat|channel)/, "external text has no Gemini rung: it runs on Z.ai");
});

test("THE FOUNDER'S LOCK: Google's stable id, never the email alone; every other door refuses the founder's email", () => {
  const admin = read("src/lib/server/admin.ts");
  assert.match(admin, /if \(!user \|\| user\.via !== "google"\) return false;\s*return user\.role === "ADMIN" && isAdminEmail\(user\.email\);/);
  assert.doesNotMatch(admin, /ensureAdminAccount|hashPassword/, "no routine sets a password on the founder's account");
  for (const r of ["login", "register", "forgot-password", "reset-password", "verify-code", "resend-code"])
    assert.match(read(`src/app/api/auth/${r}/route.ts`), /if \(founderEmailGoogleOnly\(email\)\)/, r);
  const cb = read("src/app/api/auth/google/callback/route.ts");
  assert.match(cb, /if \(isKeeperEmail && \(!sub \|\| \(boundSub && boundSub !== sub\)\)\)/);
  assert.match(cb, /keeperBinds \? \{ role: "ADMIN", passwordHash: null \}/);
  assert.match(read("prisma/schema.prisma"), /googleSub\s+String\?\s+@unique/);
  assert.match(read("src/app/api/admin/exchange/route.ts"), /if \(!\(await isAdminRequest\(req\)\)\) return NextResponse\.json\(\{ error: "Founder only\." \}, \{ status: 403/);
});

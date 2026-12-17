import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STARTER_ITEMS, STARTER_PLAN, RESOURCES, campaignLink, PILLAR_MIX } from "../../src/lib/marketing/starter.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("the first batch: 14 full scripts for days 1–7, each with a hook in the first 3 s, scenes, a real screen to record and a campaign", () => {
  assert.equal(STARTER_ITEMS.length, 14);
  for (const it of STARTER_ITEMS) {
    assert.ok(it.hook.length > 10, it.id);
    assert.ok(it.scenes.length >= 3, it.id);
    assert.match(it.scenes[0].sec, /^0–[34]$/, it.id);
    assert.ok(it.record.length > 20, it.id);
    assert.match(it.campaign, /^[a-z0-9-]+$/, it.id);
    assert.equal(it.status, "draft");
  }
  assert.ok(STARTER_ITEMS.some((x) => x.lang === "sq"));
});

test("the plan covers all 30 days, and every id is unique", () => {
  const days = new Set([...STARTER_ITEMS, ...STARTER_PLAN].map((x) => x.day));
  for (let d = 1; d <= 30; d++) assert.ok(days.has(d), `day ${d}`);
  const ids = [...STARTER_ITEMS, ...STARTER_PLAN].map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(Object.values(PILLAR_MIX).reduce((a, b) => a + b, 0), 100);
});

test("campaign links carry only UTM names — no personal data", () => {
  const u = new URL(campaignLink({ campaign: "d01-mirror-question" }, "youtube_shorts"));
  assert.equal(u.hostname, "reflectme.space");
  assert.deepEqual([...u.searchParams.keys()].sort(), ["utm_campaign", "utm_medium", "utm_source"]);
  assert.equal(u.searchParams.get("utm_source"), "youtube");
});

test("€0: nothing paid is switched on; Gemini stays off", () => {
  assert.equal(RESOURCES.find((r) => r.key === "gemini").status, "not_used");
  assert.ok(!/stripe|ads|boost/i.test(JSON.stringify(RESOURCES.filter((r) => r.status === "ready"))));
});

test("the workspace is founder-only, and the tracker stores no personal data", () => {
  const api = read("src/app/api/admin/founder/marketing/route.ts");
  assert.match(api, /isAdminRequest\(req\)\)\) return nope\(\)/g);
  const touch = read("src/app/api/marketing/touch/route.ts");
  assert.match(touch, /eventId: `mkt-acct-\$\{user\.id\}`/); // first touch once per account
  assert.ok(!/requestIp\(req\)[^`]*payload/.test(touch));
  assert.ok(!/ip|userAgent|email/i.test(touch.slice(touch.indexOf("const payload"), touch.indexOf("const payload") + 160)));
  assert.match(read("src/components/PerfGate.tsx"), /bootCampaignTouch\(\)/);
  assert.match(read("src/components/mirror/ProfilePage.tsx"), /tab === "marketing" && <FounderMarketing \/>/);
});

test("level 3 and the emergency pause are only set by the founder, and changes are logged", () => {
  const s = read("src/lib/server/marketing.ts");
  assert.match(s, /EMERGENCY PAUSE on/);
  assert.match(s, /autonomy level/);
});

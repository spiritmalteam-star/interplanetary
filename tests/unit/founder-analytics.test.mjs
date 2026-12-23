import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { toRow, period } from "../../src/lib/server/site-analytics.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("analytics rows keep only the dimension and the two counts (no visitor id ever)", () => {
  assert.deepEqual(toRow({ country: "AL", visitors: 12, pageviews: 40, visitorId: "v_secret" }, "country"), { label: "AL", visitors: 12, pageviews: 40 });
  assert.deepEqual(toRow({ timestamp: "2026-12-23T00:00:00Z", visitors: 3, pageviews: 5 }, "day"), { label: "2026-12-23", visitors: 3, pageviews: 5 });
  assert.equal(toRow({ referrerHostname: "", visitors: 1 }, "referrerHostname").label, "Direct");
});

test("the period is one of 24 h, 7, 30 or 90 days", () => {
  assert.equal(period("30").days, 30);
  assert.equal(period("999").days, 7);
  const p = period(1, Date.UTC(2026, 11, 23));
  assert.equal(p.until, "2026-12-23T00:00:00.000Z");
  assert.equal(p.since, "2026-12-22T00:00:00.000Z");
});

test("founder only, token only on the server, and the button sits in the console", () => {
  const r = read("src/app/api/admin/founder/analytics/route.ts");
  assert.match(r, /if \(!\(await isAdminRequest\(req\)\)\) return NextResponse\.json\(\{ error: "Not found" \}, \{ status: 404/);
  const lib = read("src/lib/server/site-analytics.ts");
  assert.match(lib, /process\.env\.VERCEL_ACCESS_TOKEN/);
  assert.doesNotMatch(read("src/components/mirror/admin/FounderSiteAnalytics.tsx"), /VERCEL_ACCESS_TOKEN \|\||Bearer/);
  assert.match(read("src/components/mirror/AdminConsole.tsx"), /<FounderSiteAnalytics \/>/);
});

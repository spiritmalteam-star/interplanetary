import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isAsk, lastStep, markJoined, markStep, stepAfter } from "../../src/lib/journey.ts";
import { findings, MIN } from "../../src/lib/server/insights-core.ts";
import { leftAt } from "../../src/lib/server/perf-beacon.ts";

const O = "https://www.reflectme.space";
const none = { leaves: [], screens: [], features: [], members: { joined: 0, confirmed: 0, asked: 0, returned: 0 } };

test("only a visitor's own question counts as asking", () => {
  assert.ok(isAsk("/api/transmission", O, "POST") && isAsk(`${O}/api/mirror-scope`, O, "post"));
  for (const [u, m] of [["/api/transmission", "GET"], ["/api/orb/cables", "POST"], ["/api/visit", "POST"], ["https://x.com/api/transmission", "POST"], ["/api/transmission-x", "POST"]]) assert.equal(isAsk(u, O, m), false, u);
});
test("the last step follows what happened", () => {
  assert.equal(lastStep(), "looked"); markJoined(); assert.equal(lastStep(), "looked");
  markStep("door"); markJoined(); assert.equal(lastStep(), "joined");
  assert.equal(stepAfter(200), "answered"); assert.equal(stepAfter(503), "refused"); assert.equal(stepAfter(429), "refused"); assert.equal(stepAfter(401), null);
});
test("the beacon can carry one of six words and nothing else", () => {
  assert.equal(leftAt({ left: "door" }), "door");
  for (const bad of [null, {}, { left: "my secret" }, { left: ["door"] }]) assert.equal(leftAt(bad), null);
});
test("no advice from too few cases; clear advice from enough", () => {
  assert.deepEqual(findings(none), []);
  assert.deepEqual(findings({ ...none, leaves: [{ step: "door", n: MIN - 1 }], features: [{ name: "x", n: 5, failed: 5, p50: 1, p95: 99999 }] }), []);
  const f = findings({ ...none, leaves: [{ step: "looked", n: 60 }, { step: "door", n: 40 }], features: [{ name: "illustrate", n: 32, failed: 16, p50: 270, p95: 9709 }], screens: [{ device: "desktop", sessions: 883, short: 441, lcp: 1500, inp: 698, stopped: 10, errors: 9 }] });
  assert.equal(f.length, 4); assert.ok(f.every((x) => x.level === "fix" && x.todo));
  assert.ok(f.some((x) => /16 of 32 requests failed \(50%\)/.test(x.text)));
});
test("the founder's route is closed to others and carries totals only", () => {
  const r = readFileSync("src/app/api/admin/founder/insights/route.ts", "utf8");
  assert.match(r, /if \(!\(await isAdminRequest\(req\)\)\) return NextResponse\.json\(\{ error: "Not found" \}, \{ status: 404/);
  assert.doesNotMatch(r, /AS email|email: true|name: true/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeBeacon as s, percentile as pc } from "../../src/lib/server/perf-beacon.ts";

const good = { v: 1, kind: "abnormal", visibleAtEnd: true, route: "hyperx", durationMs: 120000, device: { mobile: true, browser: "chrome", cores: 8, memory: 4, vw: 390 }, vitals: { lcp: 1800, cls: 0.02, inp: 140 }, longTasks: { count: 4, worstMs: 900 }, lagMaxMs: 1200, jsErrors: 0, memoryMb: 61, streams: { started: 3, interrupted: 1 }, hiddenCount: 2 };
test("a good beacon becomes a clamped row with a device class", () => {
  const r = s(good); assert.equal(r.deviceClass, "mobile-chrome"); assert.equal(r.visibleAtEnd, true); assert.equal(r.longTaskWorstMs, 900); assert.equal(r.cls, 0.02);
});
test("unknown version, kind or shape is refused", () => {
  assert.equal(s(null), null); assert.equal(s({ ...good, v: 2 }), null); assert.equal(s({ ...good, kind: "x" }), null); assert.equal(s("str"), null);
});
test("numbers are clamped, negatives and NaN become null (never zero)", () => {
  const r = s({ ...good, memoryMb: -5, lagMaxMs: NaN, jsErrors: 1e12, longTasks: { count: "9", worstMs: 1e12 } });
  assert.equal(r.memoryMb, null); assert.equal(r.lagMaxMs, null); assert.equal(r.jsErrors, 1_000_000); assert.equal(r.longTaskCount, null); assert.equal(r.longTaskWorstMs, 600_000);
});
test("free text cannot ride in: route is a short token, browser is an allow-list, extra fields dropped", () => {
  const r = s({ ...good, route: "/../etc/passwd?x=<script>alert(1)</script>", device: { ...good.device, browser: "<b>evil</b>" }, conversation: "secret", sid: "abc" });
  assert.match(r.route, /^[a-z0-9_\-/]{0,24}$/i); assert.equal(r.deviceClass, "mobile-other"); assert.equal("conversation" in r, false); assert.equal("sid" in r, false);
});
test("visibleAtEnd only exists on abnormal beacons", () => {
  assert.equal(s({ ...good, kind: "end" }).visibleAtEnd, null);
});
test("percentile: nearest rank, null when empty", () => {
  assert.equal(pc([], 95), null); assert.equal(pc([5], 95), 5); assert.equal(pc([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 50), 5); assert.equal(pc([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 95), 10);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { askEither } from "../../src/lib/server/house-line.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
/* machines that answer after `ms`, or fail when ms is negative */
const lineOf = (ms, log) => ({
  start: async (_app, cls) => {
    log.push(`start ${cls}`);
    return {
      wait: () => new Promise((yes, no) => setTimeout(() => (ms[cls] < 0 ? no(new Error(`${cls} failed`)) : yes(cls)), Math.abs(ms[cls]))),
      stop: async () => { log.push(`stop ${cls}`); },
    };
  },
});
const ask = { app: "a", quick: "Quick", near: "Near", method: "m", words: {}, headStart: 60, patience: 2000 };

test("a machine that is awake answers alone", async () => {
  const log = [];
  assert.deepEqual(await askEither(ask, lineOf({ Quick: 10, Near: 10 }, log)), { value: "Quick", nearSeconds: 0 });
  await new Promise((r) => setTimeout(r, 90));
  assert.deepEqual(log, ["start Quick"]);
});

test("when it sleeps, the standby answers and the waking one is left to wake", async () => {
  const log = [];
  const got = await askEither(ask, lineOf({ Quick: 600, Near: 40 }, log));
  assert.equal(got.value, "Near");
  assert.ok(got.nearSeconds > 0.02);
  assert.deepEqual(log, ["start Quick", "start Near"]);
});

test("a machine that fails hands over at once, and the slower answer is let go", async () => {
  let log = [];
  const t = Date.now();
  assert.equal((await askEither({ ...ask, headStart: 1500 }, lineOf({ Quick: -5, Near: 20 }, log))).value, "Near");
  assert.ok(Date.now() - t < 700, "nobody waits out the head start");
  log = [];
  assert.equal((await askEither(ask, lineOf({ Quick: 120, Near: 900 }, log))).value, "Quick");
  assert.deepEqual(log, ["start Quick", "start Near", "stop Near"]);
  await assert.rejects(askEither(ask, lineOf({ Quick: -5, Near: -5 }, [])), /Near failed/);
});

test("the ear and the voice both have a standby without a graphics card", () => {
  for (const [f, cls] of [["ear", "EarsNear"], ["voice", "VoicesNear"]]) {
    const app = read(`services/${f}/app.py`);
    const head = app.slice(0, app.indexOf(`class ${cls}`)).split("@app.cls(").at(-1);
    assert.doesNotMatch(head, /gpu/, `${cls} needs no card`);
    assert.match(read(`src/lib/server/house-${f}.ts`), new RegExp(`near: "${cls}"`));
  }
  assert.match(read("src/components/mirror/world/useChamberVoice.ts"), /One moment, the Mirror is waking to your voice/);
});

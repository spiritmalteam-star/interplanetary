import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("the house's notice no longer lists what cannot be created", () => {
  const notice = read("src/components/mirror/HouseNotice.tsx");
  assert.doesNotMatch(notice, /MAKERS_REST|makers/);
  assert.match(notice, /const words = mirror === "busy" \? MIRROR_BUSY : mirror === "spent" \? MIRROR_SPENT : "";/);
  /* and nothing anywhere says it over the whole house */
  for (const p of ["src/lib/house-store.ts", "src/lib/orb/sign-in-gate.ts"]) {
    assert.doesNotMatch(read(p), /can't be created at the moment/, p);
  }
  assert.doesNotMatch(read("src/lib/orb/sign-in-gate.ts"), /makers_resting/);
  /* whoever reaches for a maker is still answered in that moment, by the maker's own words */
  assert.match(read("src/lib/server/house-signals.ts"), /MAKERS_RESTING_MESSAGE = "This can't be created at the moment/);
});

test("the Aether's player is folded into one button beside the history", () => {
  const rc = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(rc, /\{musical && playerOpen && <Player \/>\}/);
  const tab = rc.indexOf('data-testid="am-player-tab"');
  const history = rc.indexOf("<HallHistoryButton");
  assert.ok(tab > 0 && tab < history, "the player's button stands before the history's");
  /* it opens by itself when a song is asked for or arrives, and the button folds it back */
  assert.match(rc, /useAetherSongs\.subscribe\(\(st\) => \{[\s\S]*?setPlayerOpen\(true\);/);
  assert.match(rc, /onClick=\{\(\) => setPlayerOpen\(\(o\) => !o\)\}/);
  /* it says that a song is being made while it is folded away */
  assert.match(rc, /data-busy=\{songMaking \|\| undefined\}/);
  assert.match(read("src/app/globals.css"), /\.mq-tool\[data-busy\] \{ animation: mq-tool-breath/);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const tune = readFileSync(new URL("../../src/lib/orb/scope-tune.ts", import.meta.url), "utf8");
const interp = readFileSync(new URL("../../src/lib/server/music/interpreter.ts", import.meta.url), "utf8");

test("the Aether offers 'Other — my prompt only'; it sends no house genre, mood or instruments", () => {
  assert.match(tune, /\{ id: "other", label: "Other — my prompt only" \}/);
  assert.match(tune, /if \(t\.genre === "other"\)\s*return \{\s*genres: \[\],\s*moods: \[\],\s*instruments: "",/);
  assert.match(tune, /promptOnly: true/);
});

test("a prompt-only song follows the visitor's words without spiritual framing, and each take keeps to it", () => {
  assert.match(interp, /const literal = args\.studio\?\.promptOnly === true;/);
  assert.match(interp, /Do not add spiritual, healing, meditative, ambient, new-age, sacred or cosmic character unless the prompt asks for it/);
  assert.match(interp, /const literal = base\.style\.startsWith\(PROMPT_ONLY_MARK\)/);
  /* the gentle house turns (pads, harp, choir) are never imposed on a prompt-only set */
  const lit = interp.slice(interp.indexOf("const LITERAL_TURNS"), interp.indexOf("/** one track's own walk"));
  assert.doesNotMatch(lit, /harp|choir|pads|drones/);
});

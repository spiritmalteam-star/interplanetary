import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { asksForMusicInAether } from "../../src/lib/orb/mirror-actions.ts";

const tune = readFileSync(new URL("../../src/lib/orb/scope-tune.ts", import.meta.url), "utf8");
const interp = readFileSync(new URL("../../src/lib/server/music/interpreter.ts", import.meta.url), "utf8");

test("the Aether offers 'Other — my prompt only'; it sends no house genre, mood or instruments", () => {
  assert.match(tune, /\{ id: "other", label: "Other — my prompt only" \}/);
  assert.match(tune, /if \(t\.genre === "other"\)\s*return \{\s*genres: \[\],\s*moods: \[\],\s*instruments: "",/);
  assert.match(tune, /promptOnly: true/);
});

test("a prompt-only song follows the visitor's words without spiritual framing, and each take keeps to it", () => {
  assert.match(interp, /const literal = args\.studio\?\.promptOnly === true;/);
  assert.match(interp, /Do not add spiritual, healing, meditative, ambient, new-age, sacred or cosmic character unless the description asks for it/);
  assert.match(interp, /const literal = base\.style\.startsWith\(PROMPT_ONLY_MARK\)/);
  /* the gentle house turns (pads, harp, choir) are never imposed on a prompt-only set */
  const lit = interp.slice(interp.indexOf("const LITERAL_TURNS"), interp.indexOf("/** one track's own walk"));
  assert.doesNotMatch(lit, /harp|choir|pads|drones/);
});

test("with 'Other — my prompt only' a plain description of music composes; questions and greetings stay talk", () => {
  for (const s of ["upbeat 90s eurodance about summer nights in Durrës", "dark techno 130 bpm", "rock ballad with electric guitar"]) {
    assert.ok(asksForMusicInAether(s, true), s);
  }
  assert.ok(!asksForMusicInAether("upbeat 90s eurodance about summer nights", false), "other genres keep the old rule");
  for (const s of ["what is eurodance?", "thanks", "hello there", "ok"]) assert.ok(!asksForMusicInAether(s, true), s);
});

test("the Codex stage takes touches: the old constellation rule that shares its name is overridden", () => {
  const css = readFileSync(new URL("../../src/app/globals.css", import.meta.url), "utf8");
  assert.match(css, /\.cx > \.cx-stage \{ pointer-events: auto; z-index: 1; \}/);
});

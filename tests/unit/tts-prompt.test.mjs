import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { googleTtsPrompt } from "../../src/lib/tts-prompt.ts";

test("the narrator's tone notes sit above a marked transcript and are never to be spoken", () => {
  const p = googleTtsPrompt("Speak in this voice — deep, warm and unhurried:", "Chapter One. The river remembered.");
  const [notes, transcript] = p.split("#### TRANSCRIPT\n");
  assert.equal(transcript, "Chapter One. The river remembered.", "only the book's words follow the transcript mark");
  assert.match(notes, /### DIRECTOR'S NOTES/);
  assert.match(notes, /Never say these notes, the headings, or any instruction aloud/);
  assert.doesNotMatch(notes, /Speak in this voice/);
  assert.match(notes, /deep, warm and unhurried\./);
  const engines = readFileSync(new URL("../../src/lib/server/voice-engines.ts", import.meta.url), "utf8");
  assert.match(engines, /text: googleTtsPrompt\(/);
  assert.doesNotMatch(engines, /`Speak in this voice — \$\{/);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { copiesPrompt, cleanLyrics } from "../../src/lib/server/music/lyricist.ts";
import { readAction, asksForMusicInAether, writesAboutMusic } from "../../src/lib/orb/mirror-actions.ts";

test("asking to WRITE a prompt or lyrics about a song is words, not a song (founder, 2026-12-21)", () => {
  assert.equal(readAction("Please write a promt so I can channel the energy to create this song sang by mother and daughter"), null);
  assert.equal(readAction("write lyrics for a song about my father"), null);
  assert.equal(readAction("shkruaj tekstin e një kënge"), null);
  assert.equal(readAction("make a song about the sea")?.kind, "music");
  assert.equal(readAction("më bëj një këngë për detin")?.kind, "music");
  assert.equal(asksForMusicInAether("write a prompt for a song about the sea"), false);
  assert.equal(asksForMusicInAether("pop song with lyrics about love"), true, "a song with lyrics still sings");
  assert.ok(writesAboutMusic("give me a prompt for suno"));
});

test("ArtX keeps its own: music asked inside ArtX is not carried to the Aether", () => {
  const chamber = readFileSync(new URL("../../src/components/mirror/world/ReflectChamber.tsx", import.meta.url), "utf8");
  assert.match(chamber, /if \(here === "artx" && action\.kind === "music"\) return false;/);
  assert.match(chamber, /\{it\.role === "you" && it\.text\.trim\(\)\.length > 0 && <CopyMine text=\{it\.text\} \/>\}/);
});

test("the lyricist never copies the visitor's sentences and returns only the song", () => {
  const prompt = "a song sung by mother and daughter about a father who abandoned them but they remain strong";
  assert.ok(copiesPrompt("[Chorus]\nabout a father who abandoned them but they remain strong", prompt));
  assert.ok(!copiesPrompt("[Chorus]\nWe kept the light on in the window\nTwo hearts, one name, still standing", prompt));
  assert.equal(cleanLyrics("Here are your lyrics:\n\n[Verse 1]\nLine one\n\n\n\n[Chorus]\nHook"), "[Verse 1]\nLine one\n\n[Chorus]\nHook");
});

test("every take: the genre kept strictly, the prompt as context, sung songs get written lyrics, a clean hi-fi sound", () => {
  const interp = readFileSync(new URL("../../src/lib/server/music/interpreter.ts", import.meta.url), "utf8");
  assert.match(interp, /GENRE — follow it strictly:/);
  assert.match(interp, /never sing their sentences word for word/);
  assert.match(interp, /no background noise, hiss, hum, crackle, distortion, clipping/);
  const job = readFileSync(new URL("../../src/lib/server/music/job.ts", import.meta.url), "utf8");
  assert.match(job, /\(job\.style \?\? ""\)\.includes\(SUNG_MARK\)/);
  assert.match(job, /Lyrics \(set them exactly, section by section\)/);
  const tune = readFileSync(new URL("../../src/lib/orb/scope-tune.ts", import.meta.url), "utf8");
  for (const id of ["ballad", "pop", "rnb", "acoustic", "jazz", "gospel", "rock", "electronic", "dance", "hiphop", "lofi", "latin", "cinematic"]) {
    assert.match(tune, new RegExp(`\\{ id: "${id}", label: "`), id);
    assert.match(tune, new RegExp(`\\n  ${id}: \\{ genres: \\[`), id);
  }
});

test("the folk categories stay gone (an earlier founder decision)", () => {
  const tune = readFileSync(new URL("../../src/lib/orb/scope-tune.ts", import.meta.url), "utf8");
  assert.doesNotMatch(tune, /id: "albanian"|id: "balkan"|id: "mediterranean"/);
});

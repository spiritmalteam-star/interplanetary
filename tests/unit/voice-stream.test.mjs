import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nextVoicePiece } from "../../src/lib/mirror/voice-pieces.ts";

test("a reply still being written is read from its first paragraph, never mid-sentence, and whole at the end", () => {
  const p1 = "The first movement names what the question is really asking, and where its weight lies.";
  const p2 = "The second movement opens the hidden layer. ".repeat(10).trim();
  let text = p1;
  assert.equal(nextVoicePiece(text, 0, false), null, "no paragraph end yet: wait");
  text = `${p1}\n\n${p2.slice(0, 40)}`;
  const a = nextVoicePiece(text, 0, false);
  assert.equal(a.piece, p1);
  assert.equal(nextVoicePiece(text, a.upTo, false), null, "half a sentence waits");
  text = `${p1}\n\n${p2}\n\nThe third`;
  const b = nextVoicePiece(text, a.upTo, false);
  assert.equal(b.piece, p2);
  const c = nextVoicePiece(text + " movement ends.", b.upTo, true);
  assert.equal(c.piece, "The third movement ends.");
  assert.equal(nextVoicePiece(text, text.length, true), null);
});

test("a very long paragraph is cut at a sentence end so the voice starts before it ends", () => {
  const long = "One clear sentence about the field. ".repeat(40);
  const r = nextVoicePiece(long + "and half", 0, false);
  assert.ok(r && /\.$/.test(r.piece) && r.piece.length <= 1600);
});

test("the hall reads mini Mirror replies while they stream; the line has a house ear and ends a phrase on silence", () => {
  const hall = readFileSync(new URL("../../src/components/mirror/world/ReflectChamber.tsx", import.meta.url), "utf8");
  assert.match(hall, /voiceFeed\(m\.id, m\.failed \? "" : m\.text, finished\)/);
  const v = readFileSync(new URL("../../src/components/mirror/world/useChamberVoice.ts", import.meta.url), "utf8");
  assert.match(v, /\/api\/asr/);
  assert.match(v, /houseStartRef\.current\(\)/);
  assert.match(v, /settleRef\.current = window\.setTimeout/);
});

test("Evolve Med is a HyperX-grade engine: seven movements, formula, simulated experiment, illuminated path; written by Z.ai", () => {
  const r = readFileSync(new URL("../../src/app/api/mirror-scope/route.ts", import.meta.url), "utf8");
  assert.match(r, /m\.key === "evolvemed"\s*\?\s*EVOLVEMED_LAW/);
  assert.match(r, /THE SIMULATED EXPERIMENT/);
  assert.match(r, /THE ILLUMINATED PATH/);
  assert.match(r, /A simulated number is never spoken as an observed one/);
  assert.match(r, /never give doses, protocols/);
  assert.match(r, /const zai = scope === "hyperx" \|\| scope === "evolvemed"/);
  assert.match(r, /scope === "hyperx" \|\| scope === "evolvemed" \? 6400/);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

/* the splitter, taken from the hook file (it imports React; the pure function is evaluated alone) */
const src = read("src/components/mirror/world/useChamberVoice.ts");
const fn = src.slice(src.indexOf("export function splitForVoice"), src.indexOf("export function useChamberVoice"))
  .replace("export function splitForVoice(text: string, max = 1700): string[] {", "return function splitForVoice(text, max = 1700) {")
  .replace(/: string\[\] = \[\]/g, " = []").replace(/let cur = ""/, 'let cur = ""').replace(/\(piece: string, joiner: string\)/, "(piece, joiner)");
const splitForVoice = new Function(fn)();

test("a long HyperX answer is read whole, in parts of at most 1700 characters, never cut mid-sentence", () => {
  const para = "This is one sentence about the hidden layer of the question. ".repeat(10).trim();
  const text = Array.from({ length: 9 }, () => para).join("\n\n") + "\n\n" + "◇ crystal line\n◇ another";
  const parts = splitForVoice(text);
  assert.ok(parts.length >= 3);
  for (const p of parts) assert.ok(p.length <= 1700, String(p.length));
  assert.equal(parts.join(" ").replace(/\s+/g, " ").length, text.replace(/\s+/g, " ").length);
  const huge = "A very long sentence that keeps going. ".repeat(120);
  for (const p of splitForVoice(huge)) assert.ok(p.length <= 1700 && /\.$/.test(p));
});

test("HyperX is written by Z.ai again; the live line is never opened in HyperX; Google reads it in the researcher's voice", () => {
  const scope = read("src/app/api/mirror-scope/route.ts");
  assert.match(scope, /const zai = scope === "hyperx" \|\| scope === "evolvemed";/);
  assert.match(scope, /\.\.\.\(zai \? \{ zai: true \} : \{\}\)/);
  assert.match(scope, /export const maxDuration = 300;/);
  const client = read("src/lib/zai-client.ts");
  assert.match(client, /if \(pinned \|\| !\(tier \?\? tierForOperation/);
  assert.match(client, /\(params\.zai === true \|\| !t\.tier\) && fallback\.chat\.completions\.createStream/);
  const rc = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(rc, /if \(scopeRef\.current === "hyperx"\) \{\s*if \(!isGuest\(\)\) void voice\.bridge\(\);\s*return;/);
  assert.match(read("src/lib/server/voice-engines.ts"), /HYPERX_TTS_VOICE = process\.env\.HYPERX_VOICE \|\| "Iapetus"/);
});

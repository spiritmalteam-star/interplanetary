/* The very call ReflectMe makes, against the real machine: a set of six for a book page, then a second set on a warm machine. */
import { mkdirSync, writeFileSync } from "node:fs";
import { askHouse } from "../../src/lib/server/house-line.ts";

const STYLE = "Style: storybook illustration, rich painterly detail, warm cinematic light.";
const girl = "a ten-year-old girl with short red hair and a long green coat";
const sets = {
  book: [`${girl} stands before a tall library door in the rain, lantern light`, `${girl} opens a glowing book on a stone table, golden dust rising`, `a paper bird flies out of the book above ${girl}`, `${girl} follows the paper bird through a forest of tall blue trees at night`, `a silver river with a small wooden boat, ${girl} sitting in it`, `${girl} asleep under a great oak at dawn, the paper bird on her shoulder`],
  mirror: ["a still mirror lake under a violet sky, one gold light on the horizon", "a spiral staircase of light inside a crystal cave", "a seed opening into a galaxy, close view", "an old stone bridge between two floating islands", "hands of light holding a small flame", "a quiet desert with a single glowing door"],
};
mkdirSync("samples", { recursive: true });
let bad = 0;
for (const [name, scenes] of Object.entries(sets)) {
  const t = Date.now();
  try {
    const out = await askHouse("reflectme-pictures", "Pictures", "paint", { prompts: scenes.map((s) => `${s}. ${STYLE}`), width: 768, height: 768 }, 900_000);
    out.forEach((b, i) => b.length && writeFileSync(`samples/${name}-${i + 1}.webp`, b));
    const n = out.filter((b) => b.length > 5_000).length;
    if (n < scenes.length) bad++;
    console.log(`[pictures] ${name}: ${n} of ${scenes.length} in ${((Date.now() - t) / 1000).toFixed(1)} s, ${Math.round(out.reduce((a, b) => a + b.length, 0) / 1024)} KB`);
  } catch (err) {
    bad++;
    console.log(`[pictures] ${name}: FAILED ${err.name} ${String(err.message).slice(0, 600)}`);
  }
}
await new Promise((r) => setTimeout(r, 90_000));
const t = Date.now();
await askHouse("reflectme-pictures", "Pictures", "paint", { prompts: sets.mirror, width: 768, height: 768 }, 900_000);
console.log(`[pictures] six from sleep: ${((Date.now() - t) / 1000).toFixed(1)} s`);
process.exit(bad ? 1 : 0);

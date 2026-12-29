/* Run by house-deploy.yml on a trial copy: one sheet cut in eight, beside eight separate pictures of the same scenes. */
import { mkdirSync, writeFileSync } from "node:fs";
import { askHouse } from "../../src/lib/server/house-line.ts";
import { SHEET, sheetPrompt } from "../../src/lib/server/illustrate-sheet.ts";

const APP = process.env.PICTURES_APP;
const girl = "a ten-year-old girl with short red hair and a long green coat";
const sets = {
  book: ["storybook illustration, rich painterly detail, warm cinematic light", [`${girl} stands before a tall library door in the rain, lantern light`, `${girl} opens a glowing book on a stone table, golden dust rising`, "a white paper bird flies out of an open book in a dark library", `${girl} follows a white paper bird through a forest of tall blue trees at night`, `${girl} sits in a small wooden boat on a silver river`, "a stone bridge over a deep valley at sunrise, a white paper bird above it", `${girl} climbs a spiral stair inside a hollow tree, fireflies around her`, `${girl} asleep under a great oak at dawn, a white paper bird on her shoulder`]],
  akashic: ["ancient luminous archive aesthetic, golden light, starlit indigo, sacred geometry subtly present, painterly", ["an endless hall of glowing scrolls under a starry ceiling", "a stone observatory on a mountain, a bronze star map turning", "a harbour city of white towers at dusk, ships with golden sails", "an old weaver at a loom whose threads are light", "a desert temple gate half buried in sand, two moons above", "a circle of elders around a blue fire in a cave", "a flooded garden with floating lamps and lotus flowers", "a single door of light standing open in a field of wheat"]],
  mirror: ["luminous painterly digital art, cinematic soft light, deep indigo, violet and warm gold, ethereal and serene", ["a still mirror lake under a violet sky, one gold light on the horizon", "a spiral staircase of light inside a crystal cave", "a seed opening into a galaxy, close view", "an old stone bridge between two floating islands", "hands of light holding a small flame", "a quiet desert with a single glowing door", "a tree whose roots are rivers of gold", "a person walking on a path of stars toward dawn"]],
};
mkdirSync("samples", { recursive: true });
let bad = 0;
async function go(name, ask) {
  const t = Date.now();
  try {
    const out = await askHouse(APP, "Pictures", "paint", ask, 900_000);
    out.forEach((b, i) => b.length && writeFileSync(`samples/${name}-${i + 1}.webp`, b));
    console.log(`[sheet] ${name}: ${out.filter((b) => b.length > 3_000).length} of ${out.length} in ${((Date.now() - t) / 1000).toFixed(1)} s, ${Math.round(out.reduce((a, b) => a + b.length, 0) / 1024)} KB`);
  } catch (err) {
    bad++;
    console.log(`[sheet] ${name}: FAILED ${err.name} ${String(err.message).slice(0, 500)}`);
  }
}
const each = (k, side) => ({ prompts: sets[k][1].map((x) => `${x}. Style: ${sets[k][0]}. A single wordless picture.`), width: side, height: side });
const tall = (k) => ({ prompts: [sheetPrompt(sets[k][1], sets[k][0], { cols: 2, rows: 4 })], width: 1024, height: 2048, sheet: { cols: 2, rows: 4, count: 8 } });
await go("a-wake", { prompts: ["a quiet lake at dawn"], width: 512, height: 512 });
await go("b-book-512", each("book", 512));
await go("c-akashic-512", each("akashic", 512));
await go("d-mirror-512", each("mirror", 512));
await go("e-book-640", each("book", 640));
await go("f-book-768", each("book", 768));
await go("g-book-tall", tall("book"));
await go("h-akashic-tall", tall("akashic"));
process.exit(bad ? 1 : 0);

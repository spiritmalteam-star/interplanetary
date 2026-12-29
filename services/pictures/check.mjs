/* The very call ReflectMe makes, against the real machine: one set of eight for a book page. Every picture here is paid, so one set is enough. */
import { mkdirSync, writeFileSync } from "node:fs";
import { askHouse } from "../../src/lib/server/house-line.ts";

const APP = process.env.PICTURES_APP || "reflectme-pictures";
const STYLE = "Style: storybook illustration, rich painterly detail, warm cinematic light. A single wordless picture.";
const girl = "a ten-year-old girl with short red hair and a long green coat";
const scenes = [`${girl} stands before a tall library door in the rain, lantern light`, `${girl} opens a glowing book on a stone table, golden dust rising`, "a white paper bird flies out of an open book in a dark library", `${girl} follows a white paper bird through a forest of tall blue trees at night`, `${girl} sits in a small wooden boat on a silver river`, "a stone bridge over a deep valley at sunrise, a white paper bird above it", `${girl} climbs a spiral stair inside a hollow tree, fireflies around her`, `${girl} asleep under a great oak at dawn, a white paper bird on her shoulder`];
mkdirSync("samples", { recursive: true });
const set = async (name, side) => {
  const t = Date.now();
  const out = await askHouse(APP, "Pictures", "paint", { prompts: scenes.map((s) => `${s}. ${STYLE}`), width: side, height: side }, 900_000);
  out.forEach((b, i) => b.length && writeFileSync(`samples/${name}-${i + 1}.webp`, b));
  const n = out.filter((b) => b.length > 3_000).length;
  console.log(`[pictures] ${name}: ${n} of ${scenes.length} in ${((Date.now() - t) / 1000).toFixed(1)} s, ${Math.round(out.reduce((a, b) => a + b.length, 0) / 1024)} KB`);
  return n === scenes.length;
};
let good = await set("fast-512", 512);
/* the sharper size is painted in more than one run: tried on a trial copy only */
if (process.env.PICTURES_APP) good = (await set("sharp-1024", 1024)) && good;
process.exit(good ? 0 : 1);

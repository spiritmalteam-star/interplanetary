// Stages the test stories (as the Mirror's composer would hand them over) into scene files for the harness.
import fs from "node:fs";
import { cleanPlan, directScene, seedOf, stageSafely } from "../../../src/lib/timelines/director.ts";
import { ARCHITECT } from "./architect.mjs";
import { validateManifest } from "../../../src/lib/timelines/manifest.ts";
const STORIES = {
  egypt: { title: "The Night of the Pyramids", classification: "historical-style-fiction", context: "Imagined in the style of Old Kingdom Egypt — not a record of a real night.", setting: "desert", era: "ancient", time: "night", mood: "sacred",
    landmarks: [{ type: "pyramid", label: "The Great Pyramid", question: "Why were the pyramids aligned to the stars?" }, { type: "obelisk", label: "Obelisks of the sun", question: "" }, { type: "camp", label: "The caravan's camp", question: "" }],
    people: [{ role: "Priests of the sky", count: 8, activity: "praying", near: 0, question: "What did the priests ask of the stars?" }, { role: "A caravan", count: 4, activity: "journeying", near: 2, question: "" }],
    narration: [{ at: 1, text: "Imagined in the style of ancient Egypt." }] },
  druids: { title: "The Grove at the Turning of the Year", classification: "symbolic-imagined", context: "A symbolic Celtic gathering, imagined.", setting: "forest", era: "tribal", time: "dusk", mood: "mysterious",
    landmarks: [{ type: "stone-circle", label: "The circle of stones", question: "What did the stones measure?" }, { type: "great-tree", label: "The old oak", question: "" }, { type: "fire", label: "The fire of the year", question: "" }],
    people: [{ role: "Druids", count: 9, activity: "seated", near: 2, question: "What were the druids keeping?" }, { role: "Elders", count: 5, activity: "gathered", near: 0, question: "" }], narration: [] },
  atlantis: { title: "The Harbour of the Island Kingdom", classification: "symbolic-imagined", context: "A symbolic island of legend — not history.", setting: "island", era: "classical", time: "dawn", mood: "serene",
    landmarks: [{ type: "temple", label: "Temple of the sea", question: "" }, { type: "lighthouse", label: "The light", question: "" }, { type: "ship", label: "Ships at dawn", question: "" }, { type: "grove", label: "Palms", question: "" }],
    people: [{ role: "Pilgrims", count: 7, activity: "procession", near: 0, question: "" }], narration: [] },
  tibet: { title: "Monastery Above the Clouds", classification: "historical-style-fiction", context: "Imagined in the style of a Himalayan monastery.", setting: "mountains", era: "eastern", time: "dawn", mood: "sacred",
    landmarks: [{ type: "temple", label: "The monastery hall", question: "" }, { type: "stairs", label: "The pilgrim stairs", question: "" }, { type: "fire", label: "The butter lamp fire", question: "" }],
    people: [{ role: "Monks", count: 10, activity: "kneeling", near: 0, question: "What did the monks chant at dawn?" }], narration: [] },
  village: { title: "The Village by the River", classification: "historical-style-fiction", context: "A medieval-style village, imagined.", setting: "river", era: "medieval", time: "day", mood: "joyful",
    landmarks: [{ type: "houses", label: "The village", question: "" }, { type: "bridge", label: "The old bridge", question: "" }, { type: "well", label: "The well", question: "" }],
    people: [{ role: "Villagers", count: 6, activity: "working", near: 0, question: "" }, { role: "Travellers", count: 3, activity: "walking", near: 1, question: "" }], narration: [] },
  stars: { title: "The Hall Among the Stars", classification: "speculative-future", context: "A speculative, symbolic vision — not a prediction.", setting: "cosmic", era: "future", time: "night", mood: "joyful",
    landmarks: [{ type: "temple", label: "The hall of light", question: "" }, { type: "tower", label: "The listening tower", question: "" }, { type: "statue", label: "The guardian", question: "" }],
    people: [{ role: "Beings of light", count: 8, activity: "celebrating", near: 0, question: "" }], narration: [] },
};
fs.mkdirSync("/tmp/lt-harness/plans", { recursive: true });
for (const [name, raw] of Object.entries(STORIES)) {
  const plan = cleanPlan(raw, raw.title);
  const { manifest, narration } = directScene(plan, seedOf(name));
  const v = validateManifest(manifest);
  if (!v.ok) { console.log(name, v.errors); process.exit(1); }
  fs.writeFileSync(`/tmp/lt-harness/plans/${name}.json`, JSON.stringify({ origin: "composed", manifest: v.manifest, narration }));
  console.log(name, v.manifest.objects.length, "objects, spawn", v.manifest.spawn.join(","));
}

for (const [name, raw] of Object.entries(ARCHITECT)) {
  const plan = cleanPlan(raw, raw.title);
  console.log(name, "forms kept", plan.forms?.length ?? 0, "of", raw.forms.length, "sky", !!plan.sky);
  const st = stageSafely(plan, seedOf(name));
  if (!st || st.dropped.length) { console.log(name, "dropped", st?.dropped, st?.errors); }
  if (!st) process.exit(1);
  fs.writeFileSync(`/tmp/lt-harness/plans/${name}.json`, JSON.stringify({ origin: "composed", manifest: st.manifest, narration: st.narration }));
  console.log(name, st.manifest.objects.length, "objects", st.manifest.forms?.length ?? 0, "forms");
}

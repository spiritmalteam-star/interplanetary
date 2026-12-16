import type { LivingScene, Manifest } from "./manifest.ts";
import harbor from "./samples/01_lost_harbor.json";
import sanctuary from "./samples/02_sanctuary_of_echoes.json";
import futures from "./samples/03_city_possible_futures.json";

/* ------------------------------------------------------------------ */
/*  THE SAMPLE MEMORIES — the founder's kit's three example manifests, */
/*  named as samples (never passed off as composed for the visitor).   */
/*  They open when the composer is unavailable, and in the preview.    */
/* ------------------------------------------------------------------ */

export const SAMPLE_SCENES: Record<"harbor" | "sanctuary" | "futures", LivingScene> = {
  harbor: {
    origin: "sample",
    manifest: harbor as unknown as Manifest,
    narration: [
      { at: 2, text: "This harbour is invented — a port in the manner of the ancient Mediterranean, composed for you, not a record of any real place." },
      { at: 16, text: "Arches carry the weight of the walls above them down into the piers, which is why a whole arcade can stand open to the quay." },
      { at: 34, text: "Ports like this lived by the sea: grain, wine, stone and news came and went with the ships. Walk where you like; time is yours to stop or turn back." },
    ],
  },
  sanctuary: {
    origin: "sample",
    manifest: sanctuary as unknown as Manifest,
    narration: [
      { at: 2, text: "An imagined sanctuary — symbolic, not historical. Its vaults and pillars repeat like a held breath." },
      { at: 15, text: "Ahead, a threshold gathers itself out of fragments. What it means is yours to decide." },
    ],
  },
  futures: {
    origin: "sample",
    manifest: futures as unknown as Manifest,
    narration: [
      { at: 2, text: "One possible city, a thousand years from now — a speculation, not a prediction." },
      { at: 20, text: "Its towers rise from shared terraces; bridges join them; gardens and water run through it. Ask what such a city would need to stay peaceful." },
    ],
  },
};

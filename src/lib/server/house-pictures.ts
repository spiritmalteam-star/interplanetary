import { openSpend } from "@/lib/server/spend/guard";
import { askHouse, houseOn } from "./house-line";

/* THE HOUSE'S OWN PAINTER — Z-Image-Turbo (services/pictures/app.py on Modal). On when MODAL_PICTURES is "on".
   All scenes of an answer are painted together in one run, each in its own place, so nothing has to be cut out of a grid. A null is a picture the machine's guard held back. */
export const PAINTER = "z-image-turbo";
const PATIENCE_MS = 200_000;

export const housePicturesOn = (): boolean => houseOn("MODAL_PICTURES");

export async function housePictures(prompts: string[], width: number, height: number): Promise<(Buffer | null)[]> {
  const started = Date.now();
  const gate = await openSpend({ kind: "image", provider: "modal", model: PAINTER, most: { seconds: 180 } });
  try {
    const out = await askHouse("reflectme-pictures", "Pictures", "paint", { prompts, width, height }, PATIENCE_MS, undefined, true);
    if (!Array.isArray(out) || out.length !== prompts.length) throw new Error("no pictures");
    return out.map((b) => (b instanceof Uint8Array && b.length > 1_000 ? Buffer.from(b) : null));
  } finally {
    gate.settle({ seconds: (Date.now() - started) / 1000 }, "estimate");
  }
}

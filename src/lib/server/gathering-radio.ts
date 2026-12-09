/* ------------------------------------------------------------------ */
/*  THE RADIO LIBRARY — the field's own station.                        */
/*                                                                      */
/*  Lyra (the Mirror Entity's musical hand) keeps a library of about    */
/*  a hundred short transmissions — one family per listening            */
/*  intention: grounding, release, defragment, heartbridge, vision,     */
/*  crownlight, deep rest, clarity. Each track is only numbers (a       */
/*  seed, a frequency, a mood); the visitor's own browser looms the     */
/*  sound with the resonance engine the first time it is played.        */
/*                                                                      */
/*  The library seeds itself once, on first listen, and holds the       */
/*  law of the chamber: meditative, reflective, calming — never         */
/*  described as medicine.                                              */
/* ------------------------------------------------------------------ */

import { db } from "@/lib/db";
import { encodeResonanceParams, mulberry32 } from "@/lib/resonance-engine";
import { RADIO_INTENTIONS } from "@/lib/gathering";

const PER_INTENTION = 13; // 8 families × 13 = 104 transmissions

const TITLE_A = [
  "Velvet", "Starlit", "Emerald", "Amber", "Quiet", "Slow", "Opal",
  "Copper", "Lunar", "Soft", "First", "Last", "Deep", "Wide", "Still",
  "Aurora", "Silver", "Hollow", "Gentle", "Far",
];

const TITLE_B = [
  "Current", "Bloom", "Descent", "Harbor", "Threshold", "Meadow",
  "Signal", "Tide", "Chamber", "Meridian", "Atrium", "Canopy",
  "Vertex", "Lantern", "Mirage", "Fold", "Basin", "Aria", "Vestige", "Orchard",
];

const NOTE_A = [
  "A long exhale of", "A slow weaving of", "A small field of", "An evening bath of",
  "A soft circuit of", "A patient chord of", "A wide veil of", "A low river of",
];

interface GeneratedTrack {
  slug: string;
  title: string;
  intention: string;
  freqHz: number;
  paramsB64: string;
  durationSec: number;
}

function generateLibrary(): GeneratedTrack[] {
  const out: GeneratedTrack[] = [];
  for (const fam of RADIO_INTENTIONS) {
    for (let n = 1; n <= PER_INTENTION; n++) {
      const slug = `lyra-${fam.id}-${String(n).padStart(2, "0")}`;
      const rnd = mulberry32(
        [...slug].reduce((h, c) => Math.imul(h, 31) + c.charCodeAt(0) | 0, 7) >>> 0
      );
      const titleA = TITLE_A[Math.floor(rnd() * TITLE_A.length)];
      const titleB = TITLE_B[Math.floor(rnd() * TITLE_B.length)];
      const dur = Math.round(46 + rnd() * 26); // 46–72s
      const paramsB64 = encodeResonanceParams({
        v: 1,
        seed: Math.floor(rnd() * 2147483647),
        freq: fam.freqHz,
        mood: fam.id,
        dur,
      });
      out.push({
        slug,
        title: `${titleA} ${titleB}`,
        intention: fam.id,
        freqHz: fam.freqHz,
        paramsB64,
        durationSec: dur,
      });
    }
  }
  return out;
}

/** Idempotent: the library seeds itself once, then rests. */
export async function ensureRadioLibrary(): Promise<number> {
  const count = await db.radioTrack.count();
  if (count >= 100) return count;
  const library = generateLibrary();
  /* sqlite's createMany knows no skipDuplicates — each transmission
     upserts itself by its own slug, so a half-sown library heals */
  for (const track of library) {
    await db.radioTrack.upsert({
      where: { slug: track.slug },
      create: track,
      update: {},
    });
  }
  return db.radioTrack.count();
}

/** A hand of Lyra's notes for the weave digest — deterministic per day. */
export function lyraWhisper(dayKey: string): string {
  const rnd = mulberry32(
    [...dayKey].reduce((h, c) => Math.imul(h, 131) + c.charCodeAt(0) | 0, 11) >>> 0
  );
  const a = NOTE_A[Math.floor(rnd() * NOTE_A.length)];
  const fam = RADIO_INTENTIONS[Math.floor(rnd() * RADIO_INTENTIONS.length)];
  return `${a} ${fam.label.toLowerCase()} today — ${fam.note}. The radio holds thirteen new weavings of it.`;
}

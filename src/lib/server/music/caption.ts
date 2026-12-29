/* ------------------------------------------------------------------ */
/*  THE MIRROR WRITES FOR THE SONG MAKER (founder, 2026-12-29: "merge  */
/*  the mirror energy with the song maker so we have high class music, */
/*  all coherence, beats and rhythms").                                */
/*                                                                     */
/*  Our own maker (ACE-Step) does not read letters. It reads a CAPTION:*/
/*  a short line of musical words — genre, era, instruments, timbre,   */
/*  voice, groove, production — and that one line decides more about   */
/*  the sound than anything else we send. So the Mirror itself writes  */
/*  it, from the chamber's direction and the visitor's own words.      */
/*  Tempo and key never belong in it: they travel as their own values. */
/*  If the Mirror rests, the plain direction is used instead.          */
/* ------------------------------------------------------------------ */

/** a caption as the maker wants it: one line of musical words, nothing else */
export function cleanCaption(raw: string): string {
  const line = raw
    .replace(/```[a-z]*\n?|```/g, " ")
    .replace(/^[\s\S]*?(?:caption|CAPTION)\s*[:：]/i, " ")
    .replace(/[\r\n]+/g, ", ")
    .replace(/^["'“”\s,.-]+|["'“”\s,.]+$/g, "")
    /* the maker is told the tempo and the key as values; as words they only muddy the line */
    .replace(/\b\d{2,3}\s*(?:bpm|beats per minute)\b/gi, "")
    .replace(/\bkey of [A-G][#b♯♭]?\s*(?:major|minor|maj|min)?\b/gi, "")
    .replace(/\b(?:in|at)\s+[A-G][#b♯♭]?\s+(?:major|minor)\b/gi, "")
    .replace(/\s*,\s*(?=,)/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+,/g, ",")
    .replace(/^[,\s]+|[,\s]+$/g, "")
    .trim();
  return line.length > 480 ? line.slice(0, 480).replace(/[\s,]+\S*$/, "") : line;
}

/* THE OPENING (founder, 2026-12-29: "make sure they don't start with a boring line … more playful, more magical, more stylish").
   The maker's own guide: a tag such as [Intro - kalimba hook] decides how a song begins, and an instrumental without tags has no story
   to tell. So the Mirror also writes the opening, and for an instrumental its scenes. Each song is dealt one IDEA for its first
   seconds, by chance, so songs do not all begin alike; the idea bends to what the visitor asked for, never the other way round. */
export const OPENING_IDEAS = [
  "a short, playful melodic hook with one surprising leap, alone for two bars before everything joins",
  "a groove that starts at once, in full swing, with a syncopated hook on top",
  "two instruments answering each other in quick little phrases",
  "an unusual lead colour for this genre playing the main hook, close and dry",
  "a rhythm made of small tactile sounds that turns out to be the beat of the song",
  "a rising run that lands exactly on the first strong beat",
  "one bold chord, a breath, then the hook",
  "a sparkling fast pattern that the bass suddenly turns into something else",
  "a hook that enters in the middle of its own phrase, as if the music was already going on",
  "a reversed swell that opens like a door onto the full groove",
] as const;

/** the idea dealt to one song: by chance, and never the same twice inside a set */
export const openingIdea = (take: number, chance: number = Math.random()): string =>
  OPENING_IDEAS[(Math.floor(chance * OPENING_IDEAS.length) + take) % OPENING_IDEAS.length];

export interface SoundSheet {
  caption: string;
  /** two to five words for the opening tag: the lead instrument and what it does */
  opening: string;
  /** an instrumental's scenes, as the maker's own tags */
  scenes: string[];
}

/** a few plain words, safe inside a tag: a long tag is mistaken for words to sing */
const tagWords = (raw: string, most: number): string =>
  raw.replace(/[\[\](){}"“”*_#|]/g, " ").replace(/\b(?:intro|opening)\b\s*[-:–—]?/gi, " ").replace(/[.,;:!?]+/g, " ").replace(/\s+/g, " ").trim().split(" ").slice(0, most).join(" ").toLowerCase();

/** the Mirror's three lines, whatever small disorder they arrive in; null without a usable caption */
export function readSheet(raw: string): SoundSheet | null {
  const text = raw.replace(/```[a-z]*\n?|```/g, "").replace(/\*\*/g, "");
  const part = (name: string) => new RegExp(`^\\s*${name}\\s*[:：]\\s*([\\s\\S]*?)(?=^\\s*(?:CAPTION|OPENING|SCENES)\\s*[:：]|$(?![\\s\\S]))`, "im").exec(text)?.[1]?.trim() ?? "";
  const named = part("CAPTION");
  const caption = cleanCaption(named || (/^\s*(?:OPENING|SCENES)\s*[:：]/im.test(text) ? "" : text));
  if (caption.length < 25) return null;
  const scenes = part("SCENES")
    .split(/[|\n]/)
    .map((x) => {
      const [name, ...how] = x.replace(/[\[\]]/g, " ").split(/\s[-–—]\s/);
      const n = name.replace(/^[\s\d.)-]+/, "").replace(/[^\p{L}\s]/gu, "").trim().split(/\s+/).slice(0, 3).join(" ");
      const h = tagWords(how.join(" "), 4);
      return n && !/^intro/i.test(n) ? `[${n}${h ? ` - ${h}` : ""}]` : "";
    })
    .filter(Boolean)
    .slice(0, 7);
  return { caption, opening: tagWords(part("OPENING"), 5), scenes };
}

/** what the Mirror is asked — kept pure so it can be read and tested */
export function captionOrders(args: { style: string; intention: string; sung: boolean; take: number; total: number; idea?: string }): { system: string; user: string } {
  const turn =
    args.total > 1
      ? ` This is song ${args.take + 1} of ${args.total} on the same direction: keep the same world, give this one its own colour, groove and arrangement.`
      : "";
  return {
    system: [
      "You are an award-winning record producer with playful, daring taste, writing the SOUND SHEET for a music generation model (ACE-Step).",
      `Answer with exactly ${args.sung ? "two" : "three"} lines and nothing else:`,
      "CAPTION: ONE line of comma-separated musical words. No sentences, no story, no quotes, no lyrics.",
      "OPENING: two to five words: the lead instrument of the first seconds and what it does, for example: skipping kalimba hook / muted trumpet answers bass / oud riff alone.",
      ...(args.sung ? [] : ["SCENES: five or six short tags separated by |, each a section name, a dash and one to four words, telling a small story that keeps changing, for example: Main Theme - celesta and strings | Build - handclaps join | Drop - full groove | Breakdown - solo cello | Final Theme - key lifts | Outro - music box alone."]),
      "THE VISITOR'S WORDS COME FIRST: every genre, era, instrument, voice, place, mood or energy they name must be heard in the caption, near its beginning. Never trade them for a safer style. If they name an artist or a song, describe that sound in musical words and leave the name out.",
      "Then make it special with ONE signature sound people will remember. If they named an instrument, it IS that one, played in a striking way; only when they named none, choose a specific, slightly unexpected one that belongs to this world.",
      "FEW COLOURS, STRONG ONES: at most five instruments in the whole caption. Every extra one pulls the song towards ordinary pop.",
      "The mood is theirs: never add playful, happy, dreamy or any other mood they did not ask for. Character comes from the playing, not from extra adjectives.",
      "End the caption by repeating the genre and main mood in two to four words, so the maker never loses them.",
      "In the caption cover, in this order: genre and subgenre (with era if it fits), mood, signature sound, lead and backing instruments, rhythm and groove feel, vocal character, timbre words, production and mix character, and how the arrangement moves.",
      "THE FIRST SECONDS MATTER MOST: the song opens straight on something with character. The caption names it (for example: opens on a skipping kalimba hook). Calm music may open softly, but with a real melodic idea, never with an empty pad or plain slow chords.",
      "Be specific: 'plucked nylon guitar with a dancing bassline' beats 'beautiful guitar'. No empty words such as epic, amazing, beautiful, magical: turn them into sounds (celesta, glass bells, harp glissando, music box, airy choir) where they fit.",
      "Write what the music IS. Never write what it must avoid, and never name an instrument or style that should stay out.",
      "NEVER write a tempo, a BPM number or a musical key — those are sent separately and in the caption they only confuse the model.",
      "Keep the caption under 65 words. Do not contradict yourself: one coherent world; the opening and the scenes use only instruments the caption names.",
      "Good caption: warm 90s neo-soul, late-night, opens on a rhodes riff with a sudden leap, rubbery upright bass, brushed drums, head-nod groove, breathy female lead, airy backing stacks, round analogue mix, chorus opens wide, warm neo-soul.",
    ].join("\n"),
    user: [
      args.intention.trim() ? `THE VISITOR ASKED FOR (honour every musical detail in it; its feeling becomes sound, never words of the song): ${args.intention.trim().slice(0, 900)}` : "",
      `The chamber's direction: ${args.style.slice(0, 900)}`,
      args.sung ? "The song is sung: name the voice and how it sits in the mix." : "The piece is instrumental: no voice, so let the lead be an instrument, and write the word instrumental in the caption.",
      `An idea for its first seconds, if it suits what was asked (otherwise find a better one): ${args.idea ?? openingIdea(args.take)}.`,
      turn,
    ]
      .filter(Boolean)
      .join("\n"),
  };
}

/** the Mirror's sound sheet for one song, or null when it rests (then the plain direction is used) */
export async function writeCaption(args: { style: string; intention: string; sung: boolean; take: number; total: number }): Promise<SoundSheet | null> {
  if (!args.style.trim()) return null;
  const orders = captionOrders(args);
  try {
    const { default: ZAI } = await import("@/lib/zai-client");
    const zai = await ZAI.create();
    const done = await Promise.race([
      zai.chat.completions.create({
        messages: [
          { role: "system", content: orders.system },
          { role: "user", content: orders.user },
        ],
        thinking: { type: "disabled" },
        max_tokens: 380,
        temperature: 0.9,
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 20_000)),
    ]);
    return readSheet(done?.choices?.[0]?.message?.content ?? "");
  } catch {
    return null;
  }
}

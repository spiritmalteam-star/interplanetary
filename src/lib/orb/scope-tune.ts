/* THE SCOPES' OWN HANDS (founder, 2026-12-13) — each focused Mirror may be tuned before it answers:
   · the BOOK's wand: reader's age, category, depth, the narrator's voice, the book's length and its form (novel, comic…)
   · the AKASHIC's time machine: epoch, millennium, century, year and day — the lens turns to that moment
   · the AETHER's sound panel: genre, civilisation, lyrics or none, the vocal, and how many songs (one, or a set of 3 or 6)
   One truth for the panel (client) and the scope route (server): the options, the cleaning, the words the Mirror
   receives, and the Book's price of two pages. Shared by both sides, so it imports nothing. */

export type TuneScope = "book" | "akashic" | "aether";

export type Opt = { id: string; label: string };

/* ----------------------------- THE BOOK ----------------------------- */

export const BOOK_AGES: Opt[] = [
  { id: "3-5", label: "3–5 years" },
  { id: "6-8", label: "6–8 years" },
  { id: "9-12", label: "9–12 years" },
  { id: "teen", label: "Teen" },
  { id: "adult", label: "Adult" },
];
export const BOOK_CATEGORIES: Opt[] = [
  { id: "fantasy", label: "Fantasy" },
  { id: "adventure", label: "Adventure" },
  { id: "mystery", label: "Mystery" },
  { id: "scifi", label: "Science fiction" },
  { id: "romance", label: "Romance" },
  { id: "spiritual", label: "Spiritual" },
  { id: "history", label: "Historical" },
  { id: "nature", label: "Nature & animals" },
];
export const BOOK_DEPTHS: Opt[] = [
  { id: "d1", label: "Light" },
  { id: "d2", label: "Gentle" },
  { id: "d3", label: "Rich" },
  { id: "d4", label: "Deep" },
  { id: "d5", label: "Profound" },
];
export const BOOK_VOICES: Opt[] = [
  { id: "storyteller", label: "Warm storyteller" },
  { id: "fireside", label: "Grandparent by the fire" },
  { id: "epic", label: "Epic narrator" },
  { id: "first", label: "First person (the hero)" },
  { id: "poetic", label: "Poetic voice" },
];
export const BOOK_LENGTHS: Opt[] = [
  { id: "10", label: "10 pages" },
  { id: "20", label: "20 pages" },
  { id: "40", label: "40 pages" },
  { id: "80", label: "80 pages" },
  { id: "120", label: "120 pages" },
];
export const BOOK_FORMS: Opt[] = [
  { id: "novel", label: "Novel" },
  { id: "short", label: "Short story" },
  { id: "fairy", label: "Fairy tale" },
  { id: "comic", label: "Comic book" },
  { id: "picture", label: "Picture book" },
  { id: "poetry", label: "Poetry" },
  { id: "fable", label: "Fable" },
];

export type BookTune = { age: string; category: string; depth: string; voice: string; pages: string; form: string };
export const BOOK_DEFAULT: BookTune = { age: "adult", category: "fantasy", depth: "d3", voice: "storyteller", pages: "20", form: "novel" };

/* ---------------------------- THE AKASHIC --------------------------- */

export const AK_EPOCHS: Opt[] = [
  { id: "any", label: "Any epoch" },
  { id: "primordial", label: "Primordial Earth" },
  { id: "lemuria", label: "Lemuria" },
  { id: "atlantis", label: "Atlantis" },
  { id: "ancient", label: "Ancient civilisations" },
  { id: "classical", label: "Classical antiquity" },
  { id: "medieval", label: "Middle Ages" },
  { id: "renaissance", label: "Renaissance" },
  { id: "modern", label: "Modern era" },
  { id: "now", label: "The present" },
  { id: "future", label: "The future" },
];
export const AK_MILLENNIA: Opt[] = [
  { id: "any", label: "Any millennium" },
  { id: "-10", label: "10th millennium BCE" },
  { id: "-5", label: "5th millennium BCE" },
  { id: "-3", label: "3rd millennium BCE" },
  { id: "-2", label: "2nd millennium BCE" },
  { id: "-1", label: "1st millennium BCE" },
  { id: "1", label: "1st millennium CE" },
  { id: "2", label: "2nd millennium CE" },
  { id: "3", label: "3rd millennium CE" },
];

export type AkashicTune = { epoch: string; millennium: string; year: string; era: "BCE" | "CE"; date: string };
export const AKASHIC_DEFAULT: AkashicTune = { epoch: "any", millennium: "any", year: "", era: "CE", date: "" };

/* ----------------------------- THE AETHER --------------------------- */

export const AE_GENRES: Opt[] = [
  { id: "relaxing", label: "Relaxing" },
  { id: "trauma", label: "Trauma healing" },
  { id: "earth", label: "Mother Earth" },
  { id: "healing", label: "Healing frequencies" },
  { id: "meditation", label: "Meditation" },
  { id: "sleep", label: "Deep sleep" },
  { id: "chakra", label: "Chakra balancing" },
  { id: "heart", label: "Heart opening" },
  { id: "soundbath", label: "Sound bath" },
  { id: "mantra", label: "Mantra" },
  { id: "chant", label: "Sacred chant" },
  { id: "angelic", label: "Angelic" },
  { id: "shamanic", label: "Shamanic journey" },
  { id: "cosmic", label: "Cosmic" },
  { id: "classical", label: "Classical" },
  /* EVERY KIND OF MUSIC (founder, 2026-12-21: "Aether needs more variety") — from the house's genre catalogue, each kept strictly */
  { id: "ballad", label: "Emotional ballad" },
  { id: "pop", label: "Pop" },
  { id: "rnb", label: "R&B & soul" },
  { id: "acoustic", label: "Acoustic & folk" },
  { id: "jazz", label: "Jazz & lounge" },
  { id: "gospel", label: "Gospel" },
  { id: "rock", label: "Rock" },
  { id: "electronic", label: "Electronic & house" },
  { id: "dance", label: "Dance" },
  { id: "hiphop", label: "Hip-hop" },
  { id: "lofi", label: "Lo-fi chill" },
  { id: "latin", label: "Latin" },
  { id: "cinematic", label: "Cinematic orchestra" },
  /* OTHER — MY PROMPT ONLY (founder, 2026-12-19): any music at all, made from the visitor's words alone — no spiritual frame */
  { id: "other", label: "Other — my prompt only" },
]
export const AE_CIVS: Opt[] = [
  { id: "none", label: "Earth today" },
  { id: "pleiadian", label: "Pleiadian" },
  { id: "arcturian", label: "Arcturian" },
  { id: "sirian", label: "Sirian" },
  { id: "lyran", label: "Lyran" },
  { id: "andromedan", label: "Andromedan" },
  { id: "atlantean", label: "Atlantean" },
  { id: "egyptian", label: "Ancient Egyptian" },
  { id: "illyrian", label: "Illyrian" },
];
export const AE_VOCALS: Opt[] = [
  { id: "female", label: "Female voice" },
  { id: "male", label: "Male voice" },
  { id: "choir", label: "Choir" },
  { id: "whisper", label: "Whispered" },
  { id: "duet", label: "Duet" },
];
/** how many songs one ask composes: one, or a set of three or six in the same vibe (each a different song) */
export const AE_COUNTS: Opt[] = [
  { id: "1", label: "One song" },
  { id: "3", label: "A set of 3 songs" },
  { id: "6", label: "A set of 6 songs" },
]

export type AetherTune = { genre: string; civ: string; lyrics: boolean; vocal: string; count: string };
export const AETHER_DEFAULT: AetherTune = { genre: "relaxing", civ: "none", lyrics: false, vocal: "female", count: "1" };

export type ScopeTunes = { book: BookTune; akashic: AkashicTune; aether: AetherTune };
export const TUNE_DEFAULTS: ScopeTunes = { book: BOOK_DEFAULT, akashic: AKASHIC_DEFAULT, aether: AETHER_DEFAULT };

/* ----------------------------- CLEANING ------------------------------ */

const pick = (list: Opt[], v: unknown, fb: string) => (typeof v === "string" && list.some((o) => o.id === v) ? v : fb);
const labelOf = (list: Opt[], id: string) => list.find((o) => o.id === id)?.label ?? id;

export function cleanBook(raw: unknown): BookTune {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    age: pick(BOOK_AGES, r.age, BOOK_DEFAULT.age),
    category: pick(BOOK_CATEGORIES, r.category, BOOK_DEFAULT.category),
    depth: pick(BOOK_DEPTHS, r.depth, BOOK_DEFAULT.depth),
    voice: pick(BOOK_VOICES, r.voice, BOOK_DEFAULT.voice),
    pages: pick(BOOK_LENGTHS, r.pages, BOOK_DEFAULT.pages),
    form: pick(BOOK_FORMS, r.form, BOOK_DEFAULT.form),
  };
}

export function cleanAkashic(raw: unknown): AkashicTune {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const year = typeof r.year === "string" ? r.year.replace(/[^0-9]/g, "").slice(0, 6) : "";
  const date = typeof r.date === "string" && /^\d{2}-\d{2}$/.test(r.date) ? r.date : "";
  return {
    epoch: pick(AK_EPOCHS, r.epoch, "any"),
    millennium: pick(AK_MILLENNIA, r.millennium, "any"),
    year,
    era: r.era === "BCE" ? "BCE" : "CE",
    date,
  };
}

export function cleanAether(raw: unknown): AetherTune {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    genre: pick(AE_GENRES, r.genre, AETHER_DEFAULT.genre),
    civ: pick(AE_CIVS, r.civ, AETHER_DEFAULT.civ),
    lyrics: r.lyrics === true,
    vocal: pick(AE_VOCALS, r.vocal, AETHER_DEFAULT.vocal),
    count: pick(AE_COUNTS, r.count, AETHER_DEFAULT.count),
  };
}

/* ------------------------------ PRICES ------------------------------- */

/** what one scope message costs today (the house's flat line) — the Book's two pages are weighed from it */
export const SCOPE_BASE_CREDITS = 5;
const DEPTH_W: Record<string, number> = { d1: 1, d2: 1.15, d3: 1.3, d4: 1.5, d5: 1.75 };
const AGE_W: Record<string, number> = { "3-5": 0.7, "6-8": 0.8, "9-12": 0.9, teen: 1, adult: 1.15 };
const FORM_W: Record<string, number> = { novel: 1.1, short: 1, fairy: 1, comic: 1.25, picture: 1.2, poetry: 0.9, fable: 0.9 };

/** credits for one turn of the Book (two pages) at these choices — deeper, older and richer forms weigh more */
export function bookStepCredits(t: BookTune): number {
  return Math.max(3, Math.round(SCOPE_BASE_CREDITS * (DEPTH_W[t.depth] ?? 1.3) * (AGE_W[t.age] ?? 1) * (FORM_W[t.form] ?? 1)));
}

/** credits for the whole book at its chosen length */
export function bookTotalCredits(t: BookTune): number {
  return bookStepCredits(t) * Math.ceil(Number(t.pages) / 2);
}

/* --------------------------- THE MIRROR'S BRIEF --------------------------- */

/** the visitor's tuning, in words for the scope's system law (English: the language law decides the reply's own tongue) */
export function tuneBrief(scope: string, raw: unknown): string {
  if (scope === "book") {
    const t = cleanBook(raw);
    const form: Record<string, string> = {
      novel: "a novel: chapters, living prose, characters who change",
      short: "a short story: one arc that closes within the chosen length",
      fairy: "a fairy tale: wonder, a clear moral heart, a gentle 'once upon a time' cadence",
      comic: "a comic book: each page written as numbered PANELS (Panel 1, Panel 2…) with a short scene description and the characters' speech-bubble lines",
      picture: "a picture book: short, rhythmic lines per page, each page describing the one picture it would carry",
      poetry: "a book of poetry: each page holds verse, not prose",
      fable: "a fable: animals or simple figures, a quick turn, a lesson spoken at the end",
    };
    return [
      "THE VISITOR TUNED THIS BOOK (obey it):",
      `- Reader's age: ${labelOf(BOOK_AGES, t.age)} — vocabulary, themes and sentence length fit this reader exactly.`,
      `- Category: ${labelOf(BOOK_CATEGORIES, t.category)}.`,
      `- Depth: ${labelOf(BOOK_DEPTHS, t.depth)} (from light and simple to profound and layered).`,
      `- Narration voice: ${labelOf(BOOK_VOICES, t.voice)}.`,
      `- Form: ${form[t.form] ?? t.form}.`,
      `- Whole length: ${t.pages} pages — pace the arc so the story reaches its true ending at page ${t.pages}; when the last page is written, close the book and stop.`,
    ].join("\n");
  }
  if (scope === "akashic") {
    const t = cleanAkashic(raw);
    const parts: string[] = [];
    if (t.epoch !== "any") parts.push(`epoch: ${labelOf(AK_EPOCHS, t.epoch)}`);
    if (t.millennium !== "any") parts.push(`millennium: ${labelOf(AK_MILLENNIA, t.millennium)}`);
    if (t.year) parts.push(`year: ${t.year} ${t.era}`);
    if (t.date) parts.push(`day: ${t.date.replace("-", "/")} (day/month)`);
    if (!parts.length) return "";
    return [
      "THE TIME MACHINE IS SET (the visitor turned the Akashic lens to a moment):",
      `- ${parts.join(" · ")}.`,
      "- Read the records AT that moment: what lived, was thought, built and felt there. Speak as one who stands in that time, then bring the insight back to the visitor.",
      "- Where the historical record is known, keep to it; where the reading goes beyond it, say so gently in the telling.",
    ].join("\n");
  }
  if (scope === "aether") {
    const t = cleanAether(raw);
    return [
      "THE VISITOR TUNED THE MUSIC (a song is being composed from their words as you answer):",
      ...(t.genre === "other"
        ? ["- GENRE: OTHER — THE VISITOR'S PROMPT ONLY. The song follows their words exactly (any style: pop, rock, rap, jazz, folk, electronic, metal…). Describe it in their terms, with no spiritual, healing or cosmic framing unless they asked for it."]
        : []),
      `- Genre: ${labelOf(AE_GENRES, t.genre)} · civilisation: ${labelOf(AE_CIVS, t.civ)} · ${t.lyrics ? `with lyrics, ${labelOf(AE_VOCALS, t.vocal)}` : "instrumental"} · ${t.count === "1" ? "one song" : `a set of ${t.count} different songs in one vibe`}.`,
      "- In 2–4 sentences, tell what the song will carry and how it will feel. Do not write the lyrics out; never promise a link or a file.",
    ].join("\n");
  }
  return "";
}

/** the music engine's own genre ids for the panel's choices */
const AE_ENGINE: Record<string, { genres: string[]; moods: string[]; instruments: string }> = {
  relaxing: { genres: ["ambient", "solo-piano"], moods: ["calm", "soothing", "peaceful"], instruments: "soft piano, warm pads, gentle strings" },
  trauma: { genres: ["healing-ambient", "neoclassical"], moods: ["gentle", "safe", "tender", "slowly releasing"], instruments: "soft strings, warm cello, slow piano, no sudden sounds" },
  earth: { genres: ["shamanic", "ambient"], moods: ["grounded", "nurturing", "alive"], instruments: "frame drum like a heartbeat, rain, forest, wooden flute, low earth drones" },
  healing: { genres: ["healing-ambient", "binaural"], moods: ["restorative", "luminous"], instruments: "solfeggio tones, crystal bowls, soft pads" },
  meditation: { genres: ["meditation"], moods: ["still", "centered"], instruments: "singing bowls, tanpura drone, soft breath-like pads" },
  sleep: { genres: ["ambient", "drone"], moods: ["deep rest", "slow", "weightless"], instruments: "very soft pads, distant waves, no percussion" },
  chakra: { genres: ["binaural", "healing-ambient"], moods: ["balancing", "rising"], instruments: "seven singing bowls tuned to the chakras, gentle drones" },
  heart: { genres: ["devotional", "neoclassical"], moods: ["loving", "compassionate", "open"], instruments: "harp, warm strings, soft choir" },
  soundbath: { genres: ["meditation", "drone"], moods: ["immersive", "resonant"], instruments: "crystal and Tibetan singing bowls, gongs, chimes" },
  mantra: { genres: ["mantra"], moods: ["devotional", "repetitive", "peaceful"], instruments: "tanpura, harmonium, soft hand drums" },
  chant: { genres: ["sacred-chant"], moods: ["sacred", "reverent"], instruments: "voices in a vast stone space, soft drone" },
  angelic: { genres: ["choral", "ambient"], moods: ["celestial", "radiant", "pure"], instruments: "angelic choir, harp, shimmering bells" },
  shamanic: { genres: ["shamanic"], moods: ["journeying", "primal", "visionary"], instruments: "shamanic frame drum, rattles, didgeridoo, overtone voice" },
  cosmic: { genres: ["cinematic", "ambient"], moods: ["vast", "awe", "stellar"], instruments: "deep space pads, slow evolving synths, distant choir" },
  classical: { genres: ["neoclassical", "solo-piano"], moods: ["elegant", "reflective"], instruments: "piano, string quartet" },
  ballad: { genres: ["pop", "soul"], moods: ["heartfelt", "tender", "emotional", "hopeful"], instruments: "piano, warm strings, soft acoustic guitar, gentle drums that never crowd the voice" },
  pop: { genres: ["pop"], moods: ["uplifting", "catchy", "bright"], instruments: "modern pop production, clean synths, punchy but smooth drums" },
  rnb: { genres: ["rnb", "neo-soul"], moods: ["smooth", "warm", "intimate"], instruments: "Rhodes keys, warm bass, laid-back groove, lush harmonies" },
  acoustic: { genres: ["indie-pop"], moods: ["intimate", "honest", "warm"], instruments: "fingerpicked acoustic guitar, light percussion, soft harmonies" },
  jazz: { genres: ["neo-soul"], moods: ["relaxed", "elegant", "late-night"], instruments: "jazz piano, upright bass, brushed drums, muted trumpet or saxophone" },
  gospel: { genres: ["gospel", "soul"], moods: ["uplifting", "faithful", "powerful"], instruments: "Hammond organ, piano, choir, handclaps" },
  rock: { genres: ["rock", "alt-rock"], moods: ["driving", "passionate"], instruments: "electric guitars, bass, live drums" },
  electronic: { genres: ["deep-house", "synth-pop"], moods: ["hypnotic", "warm", "flowing"], instruments: "deep basslines, analog synths, steady four-on-the-floor" },
  dance: { genres: ["dance-pop", "house"], moods: ["euphoric", "energetic"], instruments: "big synth hooks, punchy kick, bright leads" },
  hiphop: { genres: ["boom-bap", "alt-hiphop"], moods: ["confident", "reflective"], instruments: "head-nodding drums, sampled keys, deep bass" },
  lofi: { genres: ["lofi-hiphop"], moods: ["chill", "cozy", "nostalgic"], instruments: "mellow keys, soft drums, warm bass" },
  latin: { genres: ["latin-pop", "bachata"], moods: ["romantic", "warm", "rhythmic"], instruments: "Spanish guitar, latin percussion, warm bass" },
  cinematic: { genres: ["cinematic", "orchestral"], moods: ["epic", "moving", "grand"], instruments: "full orchestra, strings, horns, timpani, choir" },
};

/** the studio tuning the music engine receives for an Aether song */
export function aetherStudio(t: AetherTune): {
  genres: string[];
  moods: string[];
  instruments: string;
  vocalMode: string;
  lyricsMode: string;
  promptOnly?: boolean;
} {
  if (t.genre === "other")
    return {
      genres: [],
      moods: [],
      instruments: "",
      vocalMode: t.lyrics ? labelOf(AE_VOCALS, t.vocal) : "instrumental",
      lyricsMode: t.lyrics ? "generate" : "none",
      promptOnly: true,
    };
  const e = AE_ENGINE[t.genre] ?? AE_ENGINE.relaxing;
  return {
    genres: e.genres,
    moods: e.moods,
    instruments: e.instruments,
    vocalMode: t.lyrics ? labelOf(AE_VOCALS, t.vocal) : "instrumental",
    lyricsMode: t.lyrics ? "generate" : "none",
  };
}

/** songs in one ask: 1, 3 or 6 */
export function aetherCount(t: AetherTune): number {
  return t.count === "6" ? 6 : t.count === "3" ? 3 : 1;
}

export function aetherCivilization(t: AetherTune): string | null {
  return t.civ === "none" ? null : labelOf(AE_CIVS, t.civ);
}

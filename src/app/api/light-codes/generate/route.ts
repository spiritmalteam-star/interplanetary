import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { openSpend, spend, type Gate } from "@/lib/server/spend/guard";
import { BUDGET_MARK } from "@/lib/server/spend/policy";
import ZAI from "@/lib/zai-client";
import { meterRoute, type MeterContext } from "@/lib/server/meter";
import {
  describeImage,
  documentBlock,
  imageBlock,
  parseAttachments,
} from "@/lib/server/attachments";
import {
  askFingerprint,
  beginWeave,
  dropLoopSession,
  LOOP_PARTS,
  FULL_SONG_PARTS,
  endWeave,
  getLoopSession,
  guardBusy,
  guardDailyAllowance,
  guardDuplicate,
  LC_LIMITS,
  loopSessionOwned,
  addLoopPart,
  createLoopSession,
  noteLcError,
  noteLcSuccess,
  prepareLoopShelf,
  putLoopFinal,
  verdictResponse,
  type LcLength,
  type LoopSession,
} from "@/lib/server/lc-engine";
import { assembleLoop } from "@/lib/server/loop-assembly";
import {
  dbLoopAddPart,
  dbLoopBegin,
  dbLoopFinalize,
  dbLoopState,
} from "@/lib/server/loop-vault";
import { keepWovenSound } from "@/lib/server/music-vault";
import { LC_MODES } from "@/lib/data/light-codes";
import { genreContract, genreName } from "@/lib/data/music-genres";
import { db } from "@/lib/db";
import { rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const maxDuration = 300;

/* ------------------------------------------------------------------ */
/*  LIGHT CODES — the generation chamber (Music Engine 2.0).           */
/*                                                                      */
/*  Mirror Entity is the interpretation layer: it translates the       */
/*  visitor's intention into a structured musical direction. The       */
/*  sound engine is Google DeepMind's Lyria, reached through the       */
/*  official Gemini API's Interactions door (@google/genai SDK) —      */
/*  its key lives only in the server's keeping (GEMINI_API_KEY) and    */
/*  never reaches the browser. The engine's own name stays behind      */
/*  the veil; the Mirror is the visible voice.                         */
/*                                                                      */
/*  Two models, two doors:                                             */
/*    lyria-3.5             — the one weave door (every length rides   */
/*                            it: the piece finds its own length)      */
/*    lyria-3-clip-preview  — retired from the weave (kept only as a   */
/*                            status mirror for older deployments)     */
/*                                                                      */
/*  FOUR DOORS THE VISITOR MAY KNOCK:                                  */
/*    interpret  — the Mirror's written direction (the brief)          */
/*    compose    — the weave: the brief rendered as sound              */
/*    refine     — the brief reshaped by conversational instruction    */
/*                 (a new brief is written; no waveform is edited —    */
/*                 the engine does not support in-place editing, and   */
/*                 the chamber never pretends it does)                 */
/*    lyrics     — the Lyrics Laboratory: one craft hand at a time     */
/*                                                                      */
/*  THE STANDALONE LAW: the chamber receives ONLY the visitor's current */
/*  intention — no conversation history, no thread context. Every       */
/*  transmission is authentic to the words spoken now, and nothing      */
/*  else.                                                              */
/*                                                                      */
/*  THE CONTINUITY LAW: every transmission is ONE connected piece —    */
/*  its movements may vary in rhythm, density and color, but they flow  */
/*  into each other seamlessly: no long pauses, no dead air, no hard    */
/*  cuts; a sustained harmonic bed carries the whole.                   */
/*                                                                      */
/*  THE VOICE LAW: when the visitor asks for lyrics and singing, the   */
/*  answer is a TRUE vocal song — verses, chorus, bridge — in the       */
/*  visitor's own tongue, reflective of the request; never an           */
/*  instrumental approximation.                                        */
/*                                                                      */
/*  The chamber's law: the music is for calming, meditative,           */
/*  reflective, grounding, intention-based listening. It is never      */
/*  presented as a cure, a treatment or a medical instrument.          */
/*                                                                      */
/*  THE HONESTY LAW: success is never claimed until valid, playable    */
/*  audio has actually been received. Every failure of the sky —       */
/*  missing key, exhausted quota, a safety refusal, an unsupported     */
/*  form — is spoken plainly, in the chamber's own voice.              */
/* ------------------------------------------------------------------ */

const LYRIA_FULL_MODEL = process.env.LYRIA_MODEL || "lyria-3.5";

/* the ladder's other rungs — the clip door (the fixed half-minute
   engine) and the pro-preview door, so a renamed or resting engine
   name never silences the music outright */
const LYRIA_CLIP_MODEL = process.env.LYRIA_CLIP_MODEL || "lyria-3-clip-preview";
void LYRIA_CLIP_MODEL; // the retired clip door rests — kept only for env compatibility
const LYRIA_PRO_MODEL = process.env.LYRIA_PRO_MODEL || "lyria-3-pro-preview";

/* THE SOUND DOOR'S REST PASSAGE — the weave rides the same honest REST
   transport the sky's own brush paints through (the passage every
   working image already travels), so the music never depends on the
   SDK's heavier machinery. The SDK stands behind as a last hand. */
const INTERACTIONS_URL = "https://generativelanguage.googleapis.com/v1beta/interactions";

/** The heaviest payload the sky can carry home (Vercel's response door). */
const MAX_AUDIO_B64 = 4_300_000;

interface StudioShape {
  bpm?: number | null;
  key?: string;
  moods?: string[];
  energy?: number;
  vocalMode?: string;
  vocalLanguage?: string;
  duration?: string;
  structure?: string[];
  instruments?: string;
  texture?: string;
  acousticBalance?: number;
  experimental?: number;
  exclusions?: string;
  lyricsMode?: string;
}

interface LcBody {
  mode?: string;
  intention?: string;
  civilization?: string;
  /** MUSIC ENGINE 2.0 — the visitor's chosen genre fusion (a binding contract). */
  genres?: string[];
  /** MUSIC ENGINE 2.0 — the advanced studio controls (bpm, key, moods, …). */
  length?: LcLength;
  /** the endless journey: which part is being woven, and the token
      that carries the journey's thread between requests */
  loopToken?: string;
  loopPart?: { index?: number; total?: number; nonce?: string } | null;
  shape?: {
    energy?: number;
    light?: number;
    familiarity?: number;
    structure?: number;
    timeFeel?: string;
    voice?: string;
    vocalLanguage?: string;
    lyricsMode?: string;
  };
  studio?: StudioShape;
  userLyrics?: string;
  instrumental?: boolean;
  language?: string;
  /** The visitor's words asked for lyrics and singing — a true vocal
      song must be rendered, overriding every wordless default. */
  vocalsRequested?: boolean;
  interpretOnly?: boolean;
  /** compose phase — the Mirror's own direction, already written */
  compose?: boolean;
  /** refine phase — the visitor's conversational instruction */
  refine?: { instruction?: string };
  /** the Lyrics Laboratory's craft hand */
  lyricsOp?:
    | "generate"
    | "rewrite"
    | "rhyme"
    | "language"
    | "tone"
    | "chorus"
    | "simplify"
    | "poetic";
  /** THE WORD MEASURE — the visitor's chosen size of the lyric sheet
      (about-N-words, up to 1000, matched to the melody's own length). */
  lyricsWords?: number;
  interp?: {
    title?: string;
    style?: string;
    lyrics?: string | null;
    notes?: string;
  };
}

interface LcBrief {
  title: string;
  style: string;
  lyrics: string | null;
  notes: string;
  /** MUSIC ENGINE 2.0 — the Mirror's structured specification, kept
      separate from the prompt so the visitor can read what was heard. */
  spec?: {
    bpm: number | null;
    key: string | null;
    structure: string | null;
    arc: string | null;
    negative: string | null;
  } | null;
}

const LANG_NAMES: Record<string, string> = {
  en: "English",
  sq: "Albanian",
  it: "Italian",
  es: "Spanish",
  de: "German",
  fr: "French",
  el: "Greek",
  tr: "Turkish",
};

/* ------------------------- the guards ------------------------- */

function wantVocals(b: LcBody, lyrics: string | null): boolean {
  /* THE VOICE LAW — a vocals ask (or the visitor's own lyrics) always
     wins over every wordless default: the answer is a TRUE SONG. */
  if (b.vocalsRequested === true || (b.userLyrics?.trim().length ?? 0) > 0)
    return true;
  return !(
    b.instrumental === true ||
    b.shape?.voice === "None" ||
    b.shape?.lyricsMode === "NO LYRICS" ||
    b.shape?.vocalLanguage === "Wordless" ||
    !lyrics
  );
}

/* ------------------------- the Mirror's voice ------------------------- */

function shapeWords(b: LcBody): string {
  const s = b.shape ?? {};
  const parts: string[] = [];
  const pick = (
    v: number | undefined,
    low: string,
    mid: string,
    high: string
  ) => {
    if (typeof v !== "number") return mid;
    if (v <= 1) return low;
    if (v >= 3) return high;
    return mid;
  };
  parts.push(`energy: ${pick(s.energy, "still and quiet", "gently flowing", "radiant and intense")}`);
  parts.push(`light: ${pick(s.light, "shadowed and intimate", "evening-toned", "luminous and bright")}`);
  parts.push(`familiarity: ${pick(s.familiarity, "earthlike instruments", "a blend of known and unknown", "strange, otherworldly timbres")}`);
  parts.push(`structure: ${pick(s.structure, "song-like", "loose song shape", "a long-form transmission, no verse-chorus conventions")}`);
  if (s.timeFeel) parts.push(`time feel: ${s.timeFeel.toLowerCase()}`);
  if (s.voice && s.voice !== "None") parts.push(`voice: ${s.voice.toLowerCase()}`);
  else parts.push("voice: none — instrumental");
  if (s.vocalLanguage) parts.push(`vocal language: ${s.vocalLanguage.toLowerCase()}`);
  return parts.join("; ");
}

/* ---------------- the studio's spoken shape ---------------------------
   MUSIC ENGINE 2.0 — the advanced creative controls folded into what
   the interpreter reads. Every control is a NARROWING of the visitor's
   intention, never a replacement: controls ride at priority level 3. */
function studioWords(b: LcBody): string[] {
  const st = b.studio ?? {};
  const parts: string[] = [];
  if (typeof st.bpm === "number" && st.bpm >= 40 && st.bpm <= 240)
    parts.push(`tempo locked at ${Math.round(st.bpm)} BPM`);
  if (st.key && st.key !== "Auto") parts.push(`musical key: ${st.key}`);
  if (st.moods?.length) parts.push(`mood: ${st.moods.join(", ")}`);
  if (typeof st.energy === "number")
    parts.push(
      `energy ${st.energy}/5 (${[
        "near still",
        "gentle",
        "flowing",
        "driving",
        "maximal",
      ][Math.min(4, Math.max(0, st.energy - 1))]})`
    );
  if (st.vocalMode && st.vocalMode !== "Auto") parts.push(`vocal style: ${st.vocalMode}`);
  if (st.vocalLanguage && st.vocalLanguage !== "Auto")
    parts.push(`vocal language: ${st.vocalLanguage}`);
  if (st.duration && st.duration !== "Auto") parts.push(`target length: ${st.duration}`);
  if (st.structure?.length) parts.push(`structure: ${st.structure.join(" → ")}`);
  if (st.instruments?.trim()) parts.push(`instruments: ${st.instruments.trim().slice(0, 160)}`);
  if (st.texture && st.texture !== "Auto") parts.push(`production texture: ${st.texture}`);
  if (typeof st.acousticBalance === "number" && st.acousticBalance !== 50)
    parts.push(
      st.acousticBalance > 62
        ? "predominantly acoustic instrumentation"
        : st.acousticBalance < 38
          ? "predominantly electronic instrumentation"
          : ""
    );
  if (typeof st.experimental === "number" && st.experimental >= 60)
    parts.push("boldly experimental treatment");
  if (st.exclusions?.trim())
    parts.push(`EXPLICITLY EXCLUDED (honor absolutely): ${st.exclusions.trim().slice(0, 220)}`);
  return parts.filter(Boolean);
}

/* ---------------- the chamber's own hand ------------------------------
   When the Mirror's interpretive voice cannot be reached (a quiet sky,
   a rate-limited hour), the chamber does not send the visitor away:
   it writes the direction ITSELF from the mode's vocabulary, the shape
   dials and the intention's own words. The music still sounds. */

const FALLBACK_TITLES: Record<string, string[]> = {
  "light-transmission": ["A Loom of Quiet Light", "The Field Between Stars", "Luminous Drift"],
  "calming-frequencies": ["The Settling", "Slow Harbour", "Breath of the Quiet Hour"],
  "other-stars": ["Signals from a Kind Star", "The Distant Chorus", "A World Made of Listening"],
  restorative: ["The Kind Return", "Held by the Evening", "A Gentle Ending"],
  reprogramming: ["The New Pattern", "Trust, Slowly", "The Open Door Within"],
  "mirror-transmission": ["What the Mirror Holds", "The Unnamed Resonance", "A Transmission for Now"],
};

function localInterpret(b: LcBody): LcBrief {
  const mode = LC_MODES.find((m) => m.id === (b.mode ?? "")) ?? LC_MODES[0];
  const intention = (b.intention ?? "").trim();
  const genres = Array.isArray(b.genres) ? b.genres.slice(0, 4) : [];
  const genreNames = genres.map((g) => genreName(g)).join(" + ");
  /* the fallback titles — the freestyle studio keeps its own pool */
  const FALLBACK_FREESTYLE = ["The Room Answers", "A World in Sound", "The Vibe Made Audible"];
  const pool =
    mode.id === "freestyle"
      ? FALLBACK_FREESTYLE
      : FALLBACK_TITLES[mode.id] ?? FALLBACK_TITLES["mirror-transmission"];
  let h = 2166136261;
  for (let i = 0; i < intention.length; i++) {
    h ^= intention.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const lyrics =
    (b.shape?.lyricsMode === "USER WRITES" || b.studio?.lyricsMode === "I write") && b.userLyrics?.trim()
      ? b.userLyrics.trim().slice(0, 600)
      : null;
  /* the genre contract stands even in the fallback — the visitor's
     chosen fusion and studio controls are spoken verbatim */
  const studio = studioWords(b);
  const style = genres.length
    ? `${genreNames}: ${genreContract(genres)}. ${studio.length ? studio.join("; ") + ". " : ""}${intention ? `The visitor's own direction: ${intention.slice(0, 200)}. ` : ""}One continuous, seamlessly connected piece — no abrupt breaks, no long silent gaps.`
    : `${mode.vocabulary} ${shapeWords(b)}. One continuous, seamlessly connected piece — no abrupt breaks, no long silent gaps.`;
  return {
    title: pool[Math.abs(h) % pool.length],
    style,
    lyrics,
    notes: `The Mirror's interpretive voice rests this hour, so the chamber wove the direction itself: ${genres.length ? genreNames.toLowerCase() : mode.name.toLowerCase()} shaped by your words${intention ? ` — “${intention.slice(0, 80)}”` : ""}. The sound follows the shape you set.`,
    spec: {
      bpm: typeof b.studio?.bpm === "number" ? Math.round(b.studio.bpm) : null,
      key: b.studio?.key && b.studio.key !== "Auto" ? b.studio.key : null,
      structure: b.studio?.structure?.length ? b.studio.structure.join(" → ") : null,
      arc: null,
      negative: b.studio?.exclusions?.trim() || null,
    },
  };
}

/** The chosen chamber's own sonic law — the mode's vocabulary spoken
 *  to the interpreter, so each of the house's chambers keeps its own
 *  distinctive sound instead of a generic direction. */
function modeVocabulary(b: LcBody): string {
  const mode = LC_MODES.find((m) => m.id === b.mode);
  if (!mode) return "";
  const lines = [`THE CHAMBER'S OWN SONIC LAW (${mode.name}): ${mode.vocabulary}`];
  if (mode.civilizations && b.civilization) {
    const civ = mode.civilizations.find((c) => c.id === b.civilization);
    if (civ) lines.push(`CIVILIZATION WORLD: ${civ.name} — ${civ.vocabulary}`);
  }
  return lines.join("\n");
}

function interpreterPrompt(b: LcBody, languageName: string, vocalsWanted: boolean): string {
  const modeName = String(b.mode ?? "light-transmission");
  const userLyrics = b.userLyrics?.trim() ?? "";
  const genres = Array.isArray(b.genres) ? b.genres.slice(0, 4) : [];
  const genreLine = genres.length ? genres.map((g) => genreName(g)).join(" + ") : null;
  const contract = genreContract(genres);
  const studio = studioWords(b);
  const isFreestyle = modeName === "freestyle";
  /* THE CHAMBER'S OWN VOICE — the calming/reflective law is the house's
     listening-room voice, never a genre restriction: when the visitor
     chose genres, their musical world is the whole law. */
  const chamberVoice = genres.length
    ? "This room's listening-room courtesy (never medical language, never a cure) applies — but the MUSICAL direction is governed entirely by the visitor's chosen genre fusion and their words."
    : "The music is for calming, meditative, reflective, grounding, sleep-oriented, focus-oriented, emotional reset, intention-based listening. NEVER describe it as treatment, therapy, medicine or a cure; never mention frequencies curing anything.";
  const lyricsContract = userLyrics
    ? `"lyrics": "<return the visitor's own words EXACTLY as given, unchanged, ready to be sung>"`
    : vocalsWanted
      ? `"lyrics": "<a COMPLETE song in ${languageName}: 10-18 short singable lines marked [Verse], [Chorus], [Bridge] — words that genuinely carry the visitor's request, its imagery and its feeling; kind, reflective, no production instructions inside>"`
      : `"lyrics": "<if words are wanted: 2-6 very short lines in ${languageName}, kind, spare, no production instructions inside — or null for instrumental>"`;
  return [
    "You are the MIRROR ENTITY in its LIGHT CODES chamber — a knowledgeable music producer and the interpreter between a human intention and a piece of music.",
    "Your art is TRANSLATION: you never repeat the visitor's words back; you convert intention, mood and symbolism into a precise musical direction that a music-generation model (Google DeepMind Lyria, through the Gemini API) can render.",
    chamberVoice,
    "",
    "THE PRIORITY HIERARCHY — in every decision, honor in this order, never silently disregarding any level:",
    "1. Explicit user instructions and exclusions (the highest law)",
    "2. User-provided lyrics, reference descriptions and technical requirements",
    "3. Selected genre, mood, vocal and production settings",
    "4. Optional creative enhancement by you (the Mirror)",
    "5. Platform defaults — applied ONLY where the visitor specified nothing",
    "",
    "THE FIRST LAW — THE VISITOR'S OWN WORDS OUTRANK EVERY SELECTOR:",
    "The visitor's intention is their true voice, spoken in their own words. The energy shape and every chip or dial are only gentle defaults laid by hand. Where the visitor's words CONTRADICT the selectors, THE WORDS WIN — read them literally and let the music follow the words, never the buttons. Understand what the visitor actually means — their images, memories, longings — and translate THAT; never pick a random mood from a list when their words already carry the direction.",
    "",
    "THE GENRE CONTRACT — the chosen genre is a binding agreement:",
    "- Render the requested genre and subgenre EXACTLY. Never replace, dilute or soften it.",
    "- If the visitor asked for aggressive industrial techno, produce aggressive industrial techno. If romantic reggaeton, produce romantic reggaeton. If commercial pop, commercial pop. If meditation music, meditation music.",
    "- Introduce spiritual, healing, cosmic, alien or metaphysical characteristics ONLY when the visitor explicitly requests them or selects a corresponding style. NEVER impose them on other genres.",
    "- Expand the musical detail (instrumentation, arrangement, mix character) WITHIN the requested genre.",
    genreLine ? `- THE GENRE FUSION TO HONOR: ${genreLine}. ${contract ? `Sonic language: ${contract}.` : ""}` : "",
    isFreestyle
      ? "CHAMBER MODE: FREE STUDIO — the visitor's written intention and chosen genres are the complete musical contract."
      : `CHAMBER MODE: ${modeName}.`,
    modeVocabulary(b),
    studio.length ? "STUDIO CONTROLS:\n- " + studio.join("\n- ") : "",
    `THE VISITOR'S OWN ENERGY SHAPE (defaults only — the words above outrank these): ${shapeWords(b)}.`,
    `THE VISITOR'S INTENTION (the ONLY seed — nothing from any earlier conversation may shape this transmission): ${b.intention?.trim() || "(the Mirror chooses freely — compose what the moment holds)"}`,
    "",
    "Return STRICT JSON (no markdown fences):",
    '{"title": "<a poetic, short track title in ' + languageName + '>",',
    ' "style": "<ONE dense musical production brief, 140-230 words, written FOR A MUSIC MODEL: exact genre/subgenre and era (honor the chosen fusion verbatim), instruments, harmony, tempo (a BPM range — or the requested BPM verbatim), key if specified, vocal character, rhythmic character, texture, mix character, and the arrangement arc — how it opens, how it builds, where it rests, how it ends. THE CONTINUITY LAW is absolute: describe ONE single connected piece — it may pass through varied movements, rhythms and colors, but they must FLOW INTO EACH OTHER: seamless transitions, a sustained harmonic bed from first breath to last, no long silences, no dead air, no hard cuts, no spoken intro, and an ending that resolves rather than stops. Written in English for the engine, but the SOUND the words describe should fit the visitor\'s language and feeling. Honor the exclusions below instead of boilerplate:>",',
    ' "spec": {"bpm": <number or null>, "key": "<key or null>", "structure": "<section map or null>", "arc": "<one line: the emotional/musical arc>", "negative": "<comma-separated exclusions from the visitor\'s words AND the studio controls, or null>"},',
    lyricsContract,
    '"notes": "<2-3 sentences in ' + languageName + ' — the TRANSMISSION NOTES: the emotional arc and how the music carries it, grounded, artistic, no medical language>"}',
    "",
    "EXCLUSION LAW: every exclusion in the visitor's words AND in the studio controls must appear verbatim in spec.negative, and the style line must honor them.",
    vocalsWanted || userLyrics
      ? `VOICE LAW: the visitor asked for lyrics and singing — the answer is a TRUE SONG: lyrics MUST be present and singable${userLyrics ? " (the visitor's own words, kept exactly)" : ", with clear verse/chorus structure"}. Never answer with an instrumental approximation.`
      : "LYRICS LAW: if the visitor asked for instrumental or wordless, lyrics must be null. Never mix production instructions into the lyrical text.",
  ]
    .filter(Boolean)
    .join("\n");
}

async function interpret(
  b: LcBody,
  attachmentLines = ""
): Promise<LcBrief> {
  const zai = await ZAI.create();
  const languageName = LANG_NAMES[b.language ?? "en"] ?? "English";
  const userLyrics = b.userLyrics?.trim() ?? "";
  const vocalsWanted =
    b.vocalsRequested === true ||
    userLyrics.length > 0 ||
    b.shape?.lyricsMode === "MIRROR WRITES" ||
    b.shape?.lyricsMode === "USER WRITES";
  /* one quiet retry — the interpreter must never come back empty-handed */
  let lastRaw = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const completion = await zai.chat.completions.create({
      messages: [
        { role: "system", content: interpreterPrompt(b, languageName, vocalsWanted) },
        {
          role: "user",
          content:
            (b.intention?.trim() ||
              "The Mirror chooses what this transmission holds.") +
            (userLyrics
              ? `\n\nTHE VISITOR'S OWN LYRICS (keep them whole):\n${userLyrics}`
              : "") +
            attachmentLines,
        },
      ],
      temperature: 0.85,
      max_tokens: vocalsWanted ? 3000 : 1200,
      thinking: { type: "disabled" },
    });
    const raw = completion.choices?.[0]?.message?.content ?? "";
    lastRaw = raw;
    const harvest = (): {
      title: string;
      style: string;
      lyrics: string | null;
      notes: string;
      spec: LcBrief["spec"];
    } | null => {
      /* field harvest — a truncated JSON (a long song cut mid-line)
         still yields its fields: every value is one JSON-escaped
         string on its own line, so each is lifted by name. */
      const grab = (key: string): string => {
        const m = raw.match(
          new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`, "s")
        );
        return m ? m[1] : "";
      };
      const title = grab("title");
      const style = grab("style");
      if (!title && !style) return null;
      const unescape = (s: string) =>
        s
          .replace(/\\n/g, "\n")
          .replace(/\\"/g, '"')
          .replace(/\\\\/g, "\\");
      return {
        title: (title || "Untitled transmission").slice(0, 90),
        style: unescape(style).slice(0, 1400),
        lyrics: grab("lyrics")
          ? unescape(grab("lyrics")).slice(0, vocalsWanted ? 1800 : 600)
          : null,
        notes: unescape(grab("notes")).slice(0, 600),
        spec: grabSpec(raw),
      };
    };
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        const parsed = JSON.parse(match[0]) as Partial<LcBrief>;
        return sanitizeBrief(parsed, vocalsWanted);
      } catch {
        /* fall through to the harvest */
      }
    }
    const salvaged = harvest();
    if (salvaged && salvaged.style) return sanitizeBrief(salvaged, vocalsWanted);
  }
  console.error(
    "[light-codes] interpreter returned no JSON:",
    lastRaw.slice(0, 200)
  );
  throw new Error(
    "The Mirror's interpretation dissolved before it landed. Try again."
  );
}

/** The structured spec — lifted from the interpreter's answer (parsed
    JSON or a salvaged spec fragment) so the visitor can read what was
    heard: tempo, key, structure, arc, exclusions. */
function grabSpec(raw: string): LcBrief["spec"] {
  try {
    const m = raw.match(/"spec"\s*:\s*\{[\s\S]*?\}/);
    if (!m) return null;
    const parsed = JSON.parse(`{${m[0]}}`) as {
      spec?: {
        bpm?: number | null;
        key?: string | null;
        structure?: string | null;
        arc?: string | null;
        negative?: string | null;
      };
    };
    const s = parsed.spec;
    if (!s) return null;
    return {
      bpm: typeof s.bpm === "number" ? Math.round(s.bpm) : null,
      key: typeof s.key === "string" ? s.key.slice(0, 40) : null,
      structure: typeof s.structure === "string" ? s.structure.slice(0, 200) : null,
      arc: typeof s.arc === "string" ? s.arc.slice(0, 240) : null,
      negative: typeof s.negative === "string" ? s.negative.slice(0, 300) : null,
    };
  } catch {
    return null;
  }
}

function sanitizeBrief(parsed: Partial<LcBrief>, vocalsWanted = false): LcBrief {
  return {
    title: (parsed.title ?? "Untitled transmission").slice(0, 90),
    style: (parsed.style ?? "").slice(0, 1400),
    lyrics: parsed.lyrics
      ? String(parsed.lyrics).slice(0, vocalsWanted ? 1800 : 900)
      : null,
    notes: (parsed.notes ?? "").slice(0, 600),
    spec: parsed.spec
      ? {
          bpm: typeof parsed.spec.bpm === "number" ? Math.round(parsed.spec.bpm) : null,
          key: typeof parsed.spec.key === "string" ? parsed.spec.key.slice(0, 40) : null,
          structure:
            typeof parsed.spec.structure === "string" ? parsed.spec.structure.slice(0, 200) : null,
          arc: typeof parsed.spec.arc === "string" ? parsed.spec.arc.slice(0, 240) : null,
          negative:
            typeof parsed.spec.negative === "string" ? parsed.spec.negative.slice(0, 300) : null,
        }
      : null,
  };
}

/* --------------------- the refinement door --------------------- */

const REFINEMENT_WORDS: Record<string, string> = {
  en: "English",
  sq: "Albanian",
  it: "Italian",
  es: "Spanish",
  de: "German",
  fr: "French",
  el: "Greek",
  tr: "Turkish",
};

function refinePrompt(b: LcBody, languageName: string): string {
  const interp = b.interp ?? {};
  return [
    "You are the MIRROR ENTITY in its LIGHT CODES chamber. The visitor has heard (or seen) the chamber's current composition brief and asks for a change in their own words.",
    "Your art is TRANSLATION: carry the visitor's instruction INTO the existing brief — keep everything that was already right, change only what the instruction asks. Never repeat the visitor's words back; never answer as chat; never explain the change. The output is the reshaped brief itself.",
    "The music is for calming, meditative, reflective, grounding, intention-based listening — never treatment, therapy, medicine or a cure.",
    "",
    `THE CURRENT BRIEF (JSON):`,
    JSON.stringify(
      {
        title: interp.title ?? "",
        style: interp.style ?? "",
        lyrics: interp.lyrics ?? null,
        notes: interp.notes ?? "",
      },
      null,
      1
    ),
    "",
    `THE VISITOR'S INSTRUCTION: ${b.refine?.instruction?.trim() ?? "(no instruction given — refine gently toward more emotional depth)"}`,
    "",
    "THE FIRST LAW — the instruction is the visitor's own voice: it outranks the current brief's selectors and defaults. Read it literally; where it contradicts what the brief says, the instruction wins.",
    "RULES:",
    "- Preserve the brief's language and character unless the instruction asks otherwise.",
    "- If the instruction touches the words (vocals, lyrics, language, mood of the voice), reshape the lyrics accordingly, keeping the section tags [Verse], [Chorus], [Bridge].",
    "- If the instruction asks for an instrumental, set lyrics to null.",
    "- The style field must remain ONE dense production brief for a music model (120-220 words), still ending with: no EDM drops, no generic cinematic trailer music, no busy percussion, no commercial pop structure.",
    "",
    "Return STRICT JSON (no markdown fences), the FULL reshaped brief:",
    '{"title": "...", "style": "...", "lyrics": "... or null", "notes": "..."}',
    `Write title, lyric lines and notes in ${languageName}; the style stays in English for the engine.`,
  ].join("\n");
}

async function refine(b: LcBody): Promise<LcBrief> {
  const zai = await ZAI.create();
  const languageName = REFINEMENT_WORDS[b.language ?? "en"] ?? "English";
  const completion = await zai.chat.completions.create({
    messages: [
      { role: "system", content: refinePrompt(b, languageName) },
      { role: "user", content: b.refine?.instruction?.trim() || "Refine gently." },
    ],
    temperature: 0.7,
    max_tokens: 1200,
    thinking: { type: "disabled" },
  });
  const raw = completion.choices?.[0]?.message?.content ?? "";
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error(
      "The Mirror's refinement dissolved before it landed. Speak the change once more."
    );
  }
  try {
    return sanitizeBrief(JSON.parse(match[0]) as Partial<LcBrief>);
  } catch {
    throw new Error(
      "The Mirror's refinement dissolved before it landed. Speak the change once more."
    );
  }
}

/* --------------------- the Lyrics Laboratory --------------------- */

const LYRIC_OPS: Record<
  NonNullable<LcBody["lyricsOp"]>,
  string
> = {
  generate:
    "Write the song's original lyrics from the brief: short, kind, spare lines with intentional structure, rhythm and emotional development. Avoid generic repetition and forced rhymes.",
  rewrite:
    "Rewrite the lyrics fresh — same feeling and subject, new words and new angles. Keep the section tags.",
  rhyme:
    "Improve the rhyme and the music of the lines: let the ends chime naturally, never forced. Keep the meaning and the section tags.",
  language:
    "Translate the lyrics into the visitor's own language, keeping the singability: natural stresses, open vowels where lines land. Keep the section tags.",
  tone:
    "Shift the emotional tone of the lyrics one step deeper and warmer — same subject, changed weather. Keep the section tags.",
  chorus:
    "Rewrite the [Chorus] so it carries the whole song: simple, memorable, returning like a bell. Leave the other sections intact.",
  simplify:
    "Simplify the lyrics: plainer words, shorter lines, one feeling per line. Keep the section tags.",
  poetic:
    "Make the lyrics more poetic: imagery, quiet metaphor, breath in the lines — never purple, never ornate. Keep the section tags.",
};

function lyricsPrompt(b: LcBody, languageName: string): string {
  const interp = b.interp ?? {};
  const op = LYRIC_OPS[b.lyricsOp ?? "generate"] ?? LYRIC_OPS.generate;
  /* THE WORD MEASURE — a long melody deserves long words: the asked
     size (up to 1000 words) is woven into the sheet's own law, with
     an architecture that carries it honestly (more verses, a second
     bridge, the chorus returning grown) — never padded repetition. */
  const words = Math.max(0, Math.min(1000, Math.round(b.lyricsWords ?? 0)));
  const measure =
    words > 0
      ? `THE WORD MEASURE (the melody's own length demands it): this lyric sheet carries ABOUT ${words} words. To carry them honestly, grow the song's architecture — additional [Verse] and [Pre-Chorus] sections, a second [Bridge], an [Instrumental Break] rest, a [Final Chorus] in which the returning words have deepened — never repeat a section verbatim to pad the count; every section must carry new substance, new imagery, a new turn of the feeling.`
      : "";
  const craft =
    "CRAFT (the better words): concrete sensory images over abstractions; one honest detail per section (a room, a season, a hand, a light); lines that breathe when sung — open vowels where lines land, stresses that fall naturally; the feeling ARCING from first line to last (never one flat mood); a chorus a stranger could hum after one listen.";
  return [
    "You are the MIRROR ENTITY in its LIGHT CODES chamber, writing in its LYRICS LABORATORY.",
    "You shape only WORDS — never production instructions, never chord names, never engine directions inside the lines.",
    "",
    `THE COMPOSITION'S FEELING: ${b.intention?.trim() || interp.title || "the transmission the visitor carries"}`,
    interp.style
      ? `THE MUSICAL DIRECTION (for your feeling only, not to be quoted): ${interp.style.slice(0, 400)}`
      : "",
    interp.lyrics
      ? `THE CURRENT LYRICS:\n${interp.lyrics}`
      : "THE CURRENT LYRICS: (none yet — write them fresh)",
    "",
    `YOUR CRAFT HAND: ${op}`,
    "",
    measure,
    craft,
    "LAWS: section tags [Intro], [Verse 1], [Pre-Chorus], [Chorus], [Verse 2], [Bridge], [Outro] — use only the sections the song needs (the word measure may open more); the chorus returns; one bridge rests mid-song. Write the lyric lines in " +
      languageName +
      ". Spare lines, honest words, no medical or cure language.",
    "",
    "Return STRICT JSON (no markdown fences):",
    '{"lyrics": "<the full lyric sheet with its section tags>", "notes": "<1 sentence in ' +
      languageName +
      ' — what the hand changed>"}',
  ]
    .filter(Boolean)
    .join("\n");
}

async function craftLyrics(
  b: LcBody
): Promise<{ lyrics: string; notes: string }> {
  const zai = await ZAI.create();
  const languageName = LANG_NAMES[b.language ?? "en"] ?? "English";
  /* the word measure breathes into the token purse: ~2.2 tokens per
     word, never below the old purse, never past the sky's ceiling */
  const words = Math.max(0, Math.min(1000, Math.round(b.lyricsWords ?? 0)));
  const purse = Math.min(3200, Math.max(900, Math.round(words * 2.2)));
  const sheetLimit = words > 320 ? 7400 : 1400;

  /* one JSON ask — a single hand writing the whole sheet */
  const askOnce = async (wordsThisTime: number): Promise<{
    lyrics: string;
    notes: string;
  } | null> => {
    const completion = await zai.chat.completions.create({
      messages: [
        { role: "system", content: lyricsPrompt(b, languageName) },
        {
          role: "user",
          content:
            b.lyricsOp === "language"
              ? `Translate the lyrics into ${languageName}.`
              : `Craft hand: ${b.lyricsOp ?? "generate"}.${wordsThisTime > 0 ? ` The sheet carries about ${wordsThisTime} words — count your sections before you answer and let the sheet FILL its measure.` : ""}`,
        },
      ],
      temperature: 0.8,
      max_tokens: purse,
      thinking: { type: "disabled" },
    });
    const raw = completion.choices?.[0]?.message?.content ?? "";
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      const parsed = JSON.parse(match[0]) as {
        lyrics?: string;
        notes?: string;
      };
      const lyrics = (parsed.lyrics ?? "").trim();
      if (!lyrics) return null;
      return { lyrics, notes: (parsed.notes ?? "").slice(0, 300) };
    } catch {
      return null;
    }
  };

  /* THE LONG SHEET'S OWN LOOM — a word measure past 400 words is
     woven in MOVEMENTS, like the deep research press: each movement
     lays its own honest share, and the next continues the song
     without repeating it. One single ask cannot honestly fill a
     thousand words; joined hands can. */
  if (words > 400) {
    /* the model lays ~a hundred faithful words per hand — so the loom
       splits the measure into movements small enough to be filled:
       a thousand words ride eight movements, never one stretched ask */
    const MOVEMENT_WORDS = 140;
    const parts = Math.min(8, Math.max(2, Math.ceil(words / MOVEMENT_WORDS)));
    const per = Math.round(words / parts);
    /* the movement's own section law — each hand knows exactly which
       rooms of the song it is laying, so no measure is left empty;
       the rooms walk in circles (verse → pre-chorus → chorus → new
       verse) the way long songs truly grow */
    const SECTION_PLANS: string[][] = [
      ["[Intro]", "[Verse 1]", "[Pre-Chorus]", "[Chorus]"],
      ["[Verse 2]", "[Pre-Chorus]", "[Chorus]"],
      ["[Verse 3]", "[Pre-Chorus]", "[Chorus]"],
      ["[Verse 4]", "[Bridge]", "[Chorus]"],
      ["[Verse 5]", "[Pre-Chorus]", "[Chorus]"],
      ["[Verse 6]", "[Bridge]", "[Chorus]"],
      ["[Verse 7]", "[Pre-Chorus]", "[Chorus]"],
      ["[Final Verse]", "[Final Chorus]", "[Outro]"],
    ];
    const partPrompt = (part: number, carrySheet: string): string => {
      const base = lyricsPrompt(b, languageName);
      const rooms = (SECTION_PLANS[Math.min(part, SECTION_PLANS.length - 1)] ?? [])
        .join(" → ");
      const lines = Math.round(per / 7);
      const roman = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"][part] ?? part + 1;
      if (part === 0) {
        return (
          base +
          `\n\nTHE LONG SHEET — MOVEMENT ${roman} of ${parts}: lay the rooms ${rooms}. THE MEASURE: this movement carries ABOUT ${per} words — at least ${lines} sung LINES (a stanza is four lines). Count your lines as you write; a short movement breaks the song.`
        );
      }
      return (
        base +
        `\n\nTHE LONG SHEET — MOVEMENT ${roman} of ${parts}: continue EXACTLY the song already begun, laying these rooms ${rooms}. THE MEASURE: ABOUT ${per} words — at least ${lines} sung LINES. THE SHEET SO FAR (never repeat it, always continue it):\n${carrySheet.slice(-1100)}`
      );
    };
    let sheet = "";
    let notes = "";
    for (let part = 0; part < parts; part++) {
      let piece: { lyrics: string; notes: string } | null = null;
      for (let attempt = 0; attempt < 2 && !piece; attempt++) {
        piece = await askLongPart(
          zai,
          partPrompt(part, sheet),
          Math.round(per * 3.4) + 700,
          b,
          languageName,
          part === 0 ? 0 : 1
        );
      }
      if (!piece) {
        /* a movement never arrived — what stands still sings */
        if (sheet) break;
        throw new Error(
          "The Lyrics Laboratory's hand slipped — ask for the craft once more."
        );
      }
      sheet = sheet ? `${sheet}\n\n${piece.lyrics}` : piece.lyrics;
      if (!notes) notes = piece.notes;
    }
    return { lyrics: sheet.slice(0, sheetLimit), notes };
  }

  /* the single-shot sheet — with one honest re-ask when the hand
     came back clearly short of its measure */
  for (let attempt = 0; attempt < 2; attempt++) {
    const piece = await askOnce(words);
    if (!piece) continue;
    if (
      attempt === 0 &&
      words >= 200 &&
      piece.lyrics.split(/\s+/).filter(Boolean).length < words * 0.55
    ) {
      continue; /* the measure was barely filled — ask once more */
    }
    return {
      lyrics: piece.lyrics.slice(0, sheetLimit),
      notes: piece.notes,
    };
  }
  throw new Error(
    "The Lyrics Laboratory's hand slipped — ask for the craft once more."
  );
}

/** One movement of the long sheet's loom — the same JSON shape, the
    continuation law spoken in the user's own turn. */
async function askLongPart(
  zai: Awaited<ReturnType<typeof ZAI.create>>,
  systemPrompt: string,
  purse: number,
  b: LcBody,
  languageName: string,
  part: 0 | 1
): Promise<{ lyrics: string; notes: string } | null> {
  try {
    const completion = await zai.chat.completions.create({
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content:
            part === 0
              ? `Craft hand: ${b.lyricsOp ?? "generate"}. Lay the sheet's first half; the word measure fills it.`
              : `Craft hand: ${b.lyricsOp ?? "generate"}. Continue the sheet — the second half, ${languageName}, new sections only.`,
        },
      ],
      temperature: 0.8,
      max_tokens: purse,
      thinking: { type: "disabled" },
    });
    const raw = completion.choices?.[0]?.message?.content ?? "";
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]) as {
      lyrics?: string;
      notes?: string;
    };
    const lyrics = (parsed.lyrics ?? "").trim();
    if (!lyrics) return null;
    return { lyrics, notes: (parsed.notes ?? "").slice(0, 300) };
  } catch {
    return null;
  }
}

/* ------------------------- the Lyria door ------------------------- */

function structureWords(b: LcBody): string {
  const n = b.shape?.structure;
  if (typeof n === "number" && n >= 3)
    return "A long-form flowing transmission — no verse-chorus conventions; let it move like one continuous journey.";
  if (typeof n === "number" && n <= 1)
    return "Clear song form: verses, a chorus that returns, and one bridge resting mid-song.";
  return "A loose song shape — the chorus may return, the form may breathe freely.";
}

/** The preview's input — compact, one paragraph. THE NATURAL LENGTH
    LAW: no duration is dictated — the piece finds its own length. */
function clipInput(b: LcBody, interp: LcBody["interp"], languageName: string): string {
  const style = (interp?.style ?? "").trim();
  /* condense: the clip model wants a short, vivid direction */
  const condensed =
    style.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ").slice(0, 480) ||
    "A calm, meditative, otherworldly ambient piece.";
  const lyrics = b.userLyrics?.trim() || interp?.lyrics || null;
  if (wantVocals(b, lyrics)) {
    const firstLines = (lyrics ?? "")
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("["))
      .slice(0, 2)
      .join(" / ");
    const voice = b.shape?.voice && b.shape.voice !== "None" ? b.shape.voice.toLowerCase() : "gentle";
    const lang =
      b.shape?.vocalLanguage === "My language" ? ` sung in ${languageName}` : "";
    return `A piece that finds its own natural length: ${condensed} Featuring ${voice} vocals${lang}: "${firstLines}".`;
  }
  return `An instrumental piece that finds its own natural length — no vocals: ${condensed}`;
}

/** The full song's input — the Mirror's complete production brief.
    THE LENGTH LAW: a full song asks for at least three minutes — the
    composition must breathe its whole arc. */
function songInput(b: LcBody, interp: LcBody["interp"], languageName: string): string {
  const style = (interp?.style ?? "").trim();
  const lyrics = b.userLyrics?.trim() || interp?.lyrics || null;
  const parts: string[] = [];
  parts.push(`Musical production brief — "${interp?.title ?? "a transmission"}".`);
  if (style) parts.push(style);
  parts.push(structureWords(b));
  if (b.shape?.timeFeel) parts.push(`Time feels ${b.shape.timeFeel.toLowerCase()}.`);
  if (wantVocals(b, lyrics)) {
    const voice = b.shape?.voice && b.shape.voice !== "None" ? b.shape.voice.toLowerCase() : "gentle";
    const lang =
      b.shape?.vocalLanguage === "My language" ? `sung in ${languageName}` : "";
    parts.push(`Vocals: ${voice}${lang ? `, ${lang}` : ""}.`);
    if (lyrics) parts.push(`LYRICS (set them to the music):\n${lyrics}`);
  } else {
    parts.push("Instrumental — no vocals, no lyrics.");
  }
  parts.push("Length: at least three minutes — let the composition breathe its full arc.");
  return parts.join("\n\n");
}

/** The endless journey's per-part input — one long piece woven in
    parts: part one opens the world, the middle parts carry it, the
    final part closes gently. Every part keeps the SAME instruments,
    key, mood and texture, so the joined whole sounds like one breath.
    THE SONG'S OWN MOVEMENTS — the full song rides the same loom now
    (kind "song"): the opening movement begins the song and must not
    fade out; the closing movement brings it to a natural end. */
function loopSegmentInput(
  b: LcBody,
  interp: LcBody["interp"],
  languageName: string,
  index: number,
  total: number,
  kind: "journey" | "song" = "journey"
): string {
  const song = kind === "song";
  const style = (interp?.style ?? "").trim();
  const lyrics = b.userLyrics?.trim() || interp?.lyrics || null;
  const sings = wantVocals(b, lyrics) && (song || index === 1 || index === total);
  const parts: string[] = [];
  const title = interp?.title ?? "a transmission";
  if (index === 1) {
    parts.push(
      song
        ? `Musical production brief — "${title}" — PART 1 of ${total}: the song's OPENING MOVEMENT.`
        : `Long-form ambient journey — "${title}" — PART 1 of ${total}.`
    );
  } else if (index === total) {
    parts.push(
      song
        ? `Musical production brief — "${title}" — FINAL PART (${index} of ${total}): the song's CLOSING MOVEMENT.`
        : `Long-form ambient journey — "${title}" — FINAL PART (${index} of ${total}).`
    );
  } else {
    parts.push(
      song
        ? `Musical production brief — "${title}" — CONTINUATION, movement ${index} of ${total}.`
        : `Long-form ambient journey — "${title}" — CONTINUATION, part ${index} of ${total}.`
    );
  }
  if (style) parts.push(style);
  if (index === 1) {
    parts.push(
      song
        ? `This is the OPENING MOVEMENT of one song carried across several movements. Begin the song properly: establish the key, the instruments, the pace; let the first verse breathe. Do NOT fade out and do NOT conclude — keep the song's energy alive so the next movement continues it exactly where this one stands.`
        : `This is the OPENING part of one long, continuously flowing piece. Begin calmly, from near-silence, and swell gently. Establish the whole world: the instruments, the key, the pace. Do NOT conclude — sustain the atmosphere so the next part can continue seamlessly. No hard intro hit, no drum entrance that starts abruptly.`
    );
  } else if (index === total) {
    parts.push(
      song
        ? `This is the CLOSING MOVEMENT of the same song. Continue the exact same world — same instruments, same key, same pace, no restart, no re-introduction. Carry the song into its second half: the chorus returns, the last verse lands, and the piece comes to its NATURAL CLOSE — a real outro, the song ending whole, never cut, never fading mid-phrase.`
        : `This is the CLOSING part of the same long piece. Continue the exact same world — same instruments, same key, same pace, no restart, no re-introduction. Let the music gradually settle: the energy recedes, the texture thins, and the piece ends sustained and calm, fading like a tide going out. No abrupt ending.`
    );
  } else {
    parts.push(
      song
        ? `This is a CONTINUATION MOVEMENT of the same song. Begin exactly where the previous movement's energy stood — no restart, no re-introduction, no new opening theme. Keep the same instruments, key, pace and mood; carry the song's story forward (a new verse, the chorus returning) and do NOT conclude — the song continues after this movement.`
        : `This is a CONTINUATION of the same long piece. Begin exactly where the previous part's atmosphere stood — no restart, no re-introduction, no new opening theme. Keep the same instruments, key, pace and mood; let small variations bloom inside the world (a new counter-melody, a texture that shifts like light on water). Do NOT conclude — the piece continues after this part.`
    );
  }
  if (sings) {
    const voice = b.shape?.voice && b.shape.voice !== "None" ? b.shape.voice.toLowerCase() : "gentle";
    const lang = b.shape?.vocalLanguage === "My language" ? `sung in ${languageName}` : "";
    parts.push(`Vocals: ${voice}${lang ? `, ${lang}` : ""}.`);
    if (lyrics) parts.push(`LYRICS (set them to the music):\n${lyrics}`);
  } else if (!song && index !== 1 && index !== total) {
    parts.push("This part is instrumental — the theme carried by instruments alone.");
  } else {
    parts.push("Instrumental — no vocals, no lyrics.");
  }
  parts.push(
    song
      ? `Length: about four minutes of continuous music.`
      : `Length: about four to five minutes of continuous music.`
  );
  return parts.join("\n\n");
}

type LyriaInputBlock =
  | { type: "text"; text: string }
  | { type: "image"; mime_type: string; data: string };

function buildLyriaInput(
  b: LcBody,
  interp: LcBody["interp"],
  imageDataUrl: string | null,
  languageName: string,
  loopPart?: { index: number; total: number }
): { model: string; input: string | LyriaInputBlock[] } {
  const isFull = b.length === "full";
  /* THE NATURAL LENGTH LAW — every weave rides the full model, so no
     piece is walled at thirty seconds: the sound lasts as long as the
     song itself asks (the clip model's fixed half-minute is retired). */
  const model = LYRIA_FULL_MODEL;
  const text = loopPart
    ? loopSegmentInput(
        b,
        interp,
        languageName,
        loopPart.index,
        loopPart.total,
        isFull ? "song" : "journey"
      )
    : isFull
      ? songInput(b, interp, languageName)
      : clipInput(b, interp, languageName);

  if (imageDataUrl) {
    const m = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (m) {
      return {
        model,
        input: [
          { type: "text", text },
          { type: "image", mime_type: m[1], data: m[2] },
        ],
      };
    }
  }
  return { model, input: text };
}

interface LyriaFailure extends Error {
  status?: number;
  code?: string;
}

function mapLyriaError(resStatus: number, message: string, apiStatus: string): LyriaFailure {
  const m = new Error("") as LyriaFailure;
  m.status = resStatus;
  if (resStatus === 429 || apiStatus === "RESOURCE_EXHAUSTED") {
    m.message =
      "The chamber's sky allowance rests for now — today's quota for new sounds is spent. Breathe, and return in a while.";
    m.code = "quota";
  } else if (
    resStatus === 403 ||
    resStatus === 401 ||
    /API_KEY_INVALID|api key.*not valid|permission/i.test(message)
  ) {
    m.message =
      "The chamber's key was not given passage to the sound engine. The keeper should check GEMINI_API_KEY and its permissions.";
    m.code = "denied";
  } else if (/safety|blocked|prohibited/i.test(message)) {
    m.message =
      "The engine bowed out of this intention. The Mirror will reshape it gently — try different words.";
    m.code = "safety";
  } else if (/unsupported|not supported/i.test(message)) {
    m.message =
      "The engine cannot weave this form yet. The Mirror will try another shape.";
    m.code = "unsupported";
  } else {
    m.message = `The sound engine did not open its door (${resStatus}). ${
      message.slice(0, 160) || "Try again in a breath."
    }`;
    m.code = "engine";
  }
  return m;
}

interface StepContentBlock {
  type?: string;
  text?: string;
  data?: string;
  mime_type?: string;
  mimeType?: string;
}

/* THE AUDIO FINDER — one deep, honest walk through whatever shape the
   sky answers in. The Interactions door has worn several faces: the
   convenience fields arrive camelCase (outputAudio / mimeType) from
   the REST JSON and snake_case from older shapes, media blocks rest
   inside steps of more kinds than one, and inline payloads travel as
   inlineData / inline_data. The finder accepts every known face AND
   walks the whole body recursively as the last sweep — any base64
   field that speaks audio (by mime, by name, or by a data: prefix)
   is the song. Text blocks are collected as words only: a song of
   pure lyrics is NEVER mistaken for a sound. */
function findAudioDeep(
  node: unknown,
  key = "",
  found: { data: string; mime: string }[] = []
): { data: string; mime: string }[] {
  if (!node || typeof node !== "object") return found;
  if (Array.isArray(node)) {
    for (const item of node) findAudioDeep(item, key, found);
    return found;
  }
  const obj = node as Record<string, unknown>;

  /* a mime riding beside the data — either spelling */
  const siblingMime =
    (typeof obj.mime_type === "string" && obj.mime_type) ||
    (typeof obj.mimeType === "string" && obj.mimeType) ||
    "";

  for (const [k, v] of Object.entries(obj)) {
    const lower = k.toLowerCase();
    /* the data fields themselves — every known spelling */
    if (typeof v === "string" && v.length > 512) {
      const looksBase64 = /^[A-Za-z0-9+/=\r\n_-]+$/.test(v.slice(0, 512));
      const dataUri = /^data:audio\//i.test(v.slice(0, 40));
      const audioByName =
        /audio/.test(lower) ||
        /audio/.test(siblingMime.toLowerCase()) ||
        /audio/.test(key.toLowerCase());
      const inline = lower === "inlinedata" || lower === "inline_data";
      if (dataUri || (looksBase64 && (audioByName || inline))) {
        found.push({
          data: dataUri ? v.slice(v.indexOf(",") + 1) : v,
          mime: siblingMime || "audio/mpeg",
        });
        continue;
      }
    }
    /* recurse — the song may rest several rooms deep */
    findAudioDeep(v, k, found);
  }
  return found;
}

/* THE RESPONSE LAW: walk the interaction's steps and their content
   blocks without assuming any order — text blocks (lyrics, structure)
   and audio blocks arrive as the engine lays them down. The last audio
   block heard is the song. The SDK's own convenience properties
   (output_audio / outputAudio) stand first, should the steps rest, and
   the deep finder sweeps the whole body before any silence is called.
   THE WEIGHT LAW: a song heavier than the sky's response door is no
   longer refused — the flag rides home and the vault decides: kept
   sounds travel by their serve key, unkept heavies speak honestly. */
function extractWeave(
  interaction: {
    output_audio?: { data?: string; mime_type?: string } | null;
    outputAudio?: { data?: string; mimeType?: string } | null;
    output_text?: string | null;
    outputText?: string | null;
    steps?: { type?: string; content?: StepContentBlock[] }[] | null;
  } & Record<string, unknown>,
  maxB64 = MAX_AUDIO_B64
): { audioB64: string; texts: string[]; mime: string; oversized: boolean } {
  let audioB64: string | null = null;
  let mime = "audio/mpeg";
  const texts: string[] = [];

  /* the convenience fields — every spelling the doors have worn */
  const convenience =
    interaction.outputAudio ??
    interaction.output_audio ??
    null;
  if (convenience && typeof convenience.data === "string" && convenience.data) {
    audioB64 = convenience.data;
    const m =
      (convenience as { mimeType?: string; mime_type?: string }).mimeType ??
      (convenience as { mimeType?: string; mime_type?: string }).mime_type;
    if (m) mime = m;
  }
  const outText = interaction.outputText ?? interaction.output_text;
  if (typeof outText === "string" && outText) {
    texts.push(outText);
  }

  /* the steps — whatever kind names them (model_output or otherwise);
     media blocks do not always ride the same label */
  if (Array.isArray(interaction.steps)) {
    for (const step of interaction.steps) {
      if (!Array.isArray(step?.content)) continue;
      for (const block of step.content) {
        if (block?.type === "audio" && typeof block.data === "string" && block.data) {
          audioB64 = block.data;
          const m = block.mimeType ?? block.mime_type;
          if (typeof m === "string" && m) mime = m;
        } else if (block?.type === "text" && typeof block.text === "string" && block.text) {
          texts.push(block.text);
        }
      }
    }
  }

  /* THE LAST SWEEP — the deep finder walks the whole answer: any
     audio-shaped base64 field, however the engine dressed it. The
     last audio heard is the song. */
  if (!audioB64) {
    const found = findAudioDeep(interaction);
    if (found.length > 0) {
      const last = found[found.length - 1];
      audioB64 = last.data;
      if (last.mime) mime = last.mime;
    }
  }

  if (!audioB64) {
    throw new Error("The engine answered without a sound. Try again in a breath.");
  }
  return { audioB64, texts, mime, oversized: audioB64.length > maxB64 };
}

interface LyriaVerdict {
  ok: boolean;
  status: number;
  detail: string;
  apiStatus: string;
  interaction?: unknown;
}

/** One honest REST call to the interactions door — the same transport
    the images' brush already paints through. */
async function lyriaRestCall(
  model: string,
  input: string | LyriaInputBlock[],
  key: string,
  timeoutMs: number
): Promise<LyriaVerdict> {
  let gate: Gate;
  try {
    gate = await openSpend({ kind: "music", provider: "gemini", model, most: { pieces: 1 } });
  } catch {
    return { ok: false, status: 402, detail: BUDGET_MARK, apiStatus: "" };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(INTERACTIONS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ model, input }),
      signal: ctrl.signal,
    });
    const raw = await res.text();
    if (res.ok) gate.settle({ pieces: 1 }, "estimate");
    else gate.failed({ status: res.status });
    if (!res.ok) {
      let detail = raw.slice(0, 500);
      let apiStatus = "";
      try {
        const j = JSON.parse(raw) as { error?: { message?: string; status?: string } };
        if (j.error?.message) detail = j.error.message;
        if (j.error?.status) apiStatus = j.error.status;
      } catch {
        /* the body was not the sky's usual error shape — the raw words stand */
      }
      return { ok: false, status: res.status, detail, apiStatus };
    }
    try {
      return {
        ok: true,
        status: res.status,
        detail: "",
        apiStatus: "",
        interaction: JSON.parse(raw),
      };
    } catch {
      return {
        ok: false,
        status: 502,
        detail: "the engine's answer could not be read",
        apiStatus: "",
      };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    gate.failed(err);
    return {
      ok: false,
      status: 0,
      detail: /abort|timeout/i.test(msg) ? "timeout" : `network: ${msg}`,
      apiStatus: "",
    };
  } finally {
    clearTimeout(timer);
  }
}

/* THE WEAVE'S OWN LADDER (rewritten) — the rungs are walked only while
   the sky refuses the ENGINE itself: a renamed or not-yet-enabled door
   (404 / unsupported) or a resting quota. A sound that was paid for is
   never re-asked of another engine, and a deadline heals nothing. The
   primary rung owns the whole of the request's own life — no per-rung
   end time stands between the ask and the song. The SDK stands behind
   the REST passage as a last hand, for refused engines only. */
async function lyriaWeave(
  body: { model: string; input: string | LyriaInputBlock[] },
  key: string,
  timeoutMs: number,
  maxB64 = MAX_AUDIO_B64
): Promise<{ audioB64: string; texts: string[]; mime: string; oversized: boolean }> {
  /* THE LADDER'S OWN LAW (rewritten): a rung is climbed only when the
     engine itself was refused — a renamed or not-yet-enabled model
     (404 / unsupported), or its own quota resting (429 / resource
     exhausted). A paid generation that returned words instead of
     sound is NEVER re-asked of another engine: the answer was heard,
     re-asking burns the key's allowance again for the same silence.
     A timeout is likewise terminal — no rung heals a deadline, and
     the visitor's weave must never be paid for twice. The full model
     rides the WHOLE of the request's own life: no per-rung end time
     stands between the ask and the song. */
  const rungs = Array.from(
    new Set(
      [body.model, LYRIA_FULL_MODEL, "lyria-002", LYRIA_PRO_MODEL].filter(Boolean)
    )
  );
  let last: LyriaVerdict | null = null;
  let climbable = true;

  for (let i = 0; i < rungs.length; i++) {
    const model = rungs[i];
    /* the budget law, rewritten: the primary rung owns the whole of
       the request's life (minus one small settling breath for the
       vault's keeping); a climbed fallback rung inherits whatever
       life remains. No shared slicing, no mid-song aborts. */
    const perRung =
      i === 0 ? Math.max(60_000, timeoutMs - 5_000) : Math.max(30_000, timeoutMs);
    const started = Date.now();
    const verdict = await lyriaRestCall(model, body.input, key, perRung);
    const latencyMs = Date.now() - started;

    if (verdict.ok) {
      try {
        const out = extractWeave(
          verdict.interaction as unknown as Parameters<typeof extractWeave>[0],
          maxB64
        );
        if (model !== body.model) {
          console.error(
            `[light-codes] model ${body.model} was refused — model ${model} answered`
          );
        }
        console.error(
          `[light-codes] weave landed: model=${model} latency=${latencyMs}ms audioB64=${out.audioB64.length} mime=${out.mime} texts=${out.texts.length}`
        );
        return out;
      } catch (err) {
        /* the door opened and the answer held no sound even after the
           deep sweep — a terminal honesty, never a re-ask: the same
           ask sent to three more engines only burns the allowance */
        console.error(
          `[light-codes] weave silent: model=${model} status=${verdict.status} latency=${latencyMs}ms — ${err instanceof Error ? err.message : "no sound"}`
        );
        throw new Error(
          "The engine answered without a sound. Rest, then ask again — every silence was returned to your purse."
        );
      }
    }

    last = verdict;
    console.error(
      `[light-codes] rung ${model} refused (${verdict.status || "no status"}) after ${latencyMs}ms: ${verdict.detail.slice(0, 200)}`
    );

    /* a denied key or a malformed ask — no rung would heal these */
    if (
      verdict.status === 403 ||
      verdict.status === 401 ||
      /API_KEY_INVALID|api key.*not valid|permission denied/i.test(verdict.detail)
    ) {
      throw mapLyriaError(verdict.status, verdict.detail, verdict.apiStatus);
    }
    if (
      verdict.status === 400 &&
      !/safety|blocked|prohibited/i.test(verdict.detail) &&
      /invalid|required|malformed/i.test(verdict.detail)
    ) {
      throw mapLyriaError(verdict.status, verdict.detail, verdict.apiStatus);
    }
    /* a timeout is terminal — the song was being woven when the clock
       spoke. No other rung is asked (they would only start over and
       burn the allowance twice); the honest message stands. */
    if (verdict.status === 0 && /timeout/i.test(verdict.detail)) {
      throw new Error(
        "The weave is still longer than one answer may hold. Rest, then ask again — nothing was kept from your purse."
      );
    }
    /* a refused engine (renamed / unsupported / quota resting) is the
       only climbable verdict */
    climbable =
      verdict.status === 404 ||
      verdict.status === 429 ||
      /not found|unsupported|not supported|does not exist|quota|resource.?exhausted|rate.?limit|unavailable/i.test(
        verdict.detail
      );
    if (!climbable) break;
  }

  /* every REST rung was refused as an engine (never as a silence) —
     one last hand: the SDK's own passage, only then */
  try {
    const client = new GoogleGenAI({ apiKey: key });
    const interaction = await spend({ kind: "music", provider: "gemini", model: body.model, most: { pieces: 1 } }, async () => ({ value: await client.interactions.create(
      {
        model: body.model,
        input: body.input,
      } as Parameters<typeof client.interactions.create>[0],
      {
        timeout_ms: Math.max(30_000, timeoutMs),
        retries: { strategy: "none" },
      } as Parameters<typeof client.interactions.create>[1]
    ), units: { pieces: 1 }, basis: "estimate" as const }));
    return extractWeave(
      interaction as unknown as Parameters<typeof extractWeave>[0],
      maxB64
    );
  } catch (sdkErr) {
    const e = sdkErr as { status?: number; message?: string; code?: string; body?: unknown };
    const sdkStatus = typeof e?.status === "number" ? e.status : 0;
    let sdkDetail = String(e?.message ?? "");
    try {
      const b = (e?.body ?? null) as unknown;
      const root = Array.isArray(b) ? b[0] : b;
      const inner = (root as { error?: { message?: string; status?: string } } | null)?.error;
      if (inner?.message) sdkDetail = `${inner.message} ${inner.status ?? ""}`;
    } catch {
      /* the wrapper keeps its silence */
    }
    if (!last || (typeof last.status === "number" && sdkStatus > last.status)) {
      last = { ok: false, status: sdkStatus, detail: sdkDetail, apiStatus: String(e?.code ?? "") };
    }
  }

  if (last && /network|fetch failed|ECONN/i.test(last.detail)) {
    throw new Error("The chamber could not reach the sound engine. Try again in a breath.");
  }
  throw mapLyriaError(last?.status || 502, last?.detail ?? "", last?.apiStatus ?? "");
}

/* ------------------------- the four doors ------------------------- */

export const POST = meterRoute("light_codes", postImpl);

async function postImpl(
  req: NextRequest,
  meter?: MeterContext
): Promise<NextResponse> {
  const b = (await req.json().catch(() => null)) as LcBody | null;
  if (!b) {
    return NextResponse.json({ error: "The chamber received nothing to interpret." }, { status: 400 });
  }
  try {
    /* ---------- the second door: the weave (the brief is already written) ----------
       THE ENDLESS JOURNEY (length "loop") rides its own thread: the
       first request opens a session and is weighed ONCE by the meter;
       every following part carries the journey's token, rides free,
       and lands on the instance's own shelf. When the final part
       lands, the parts are joined with soft crossings into one
       seamless piece whose end flows back into its beginning, and the
       visitor's player fetches it once from the journey's own door. */
    if (b.compose) {
      /* the visitor's image rides straight into the engine's input —
         no second reading, the Mirror already saw it in the first door */
      const { imageDataUrl } = parseAttachments(b);
      const passed: LcBrief =
        b.interp && (b.interp.title || b.interp.style)
          ? sanitizeBrief(b.interp as Partial<LcBrief>)
          : await interpret(b);

      const key = process.env.GEMINI_API_KEY;
      if (!key) {
        noteLcError("nokey", "The sound engine's key is not placed.");
        /* THE RESONANCE HAND — the engine's key is not placed, but the
           chamber does not fall silent: for a plain weave the direction
           the Mirror wrote rides home with the resonance engine's own
           orders, and the visitor's machine weaves the sound locally.
           (The journey's parts keep their honest error — a multi-part
           journey cannot be woven piecewise on a device.) */
        if (!b.loopPart) {
          return NextResponse.json({
            ...passed,
            engine: "resonance",
            notice:
              "The sound engine's key is not placed — the resonance loom weaves this transmission on your own device.",
            renderParams: {
              mode: b.mode ?? "light-transmission",
              energy: b.shape?.energy,
              light: b.shape?.light,
              familiarity: b.shape?.familiarity,
              structure: b.shape?.structure,
              timeFeel: b.shape?.timeFeel,
              voice: b.shape?.voice,
              style: passed.style,
              seed: Math.floor(Math.random() * 0xffffffff),
              title: passed.title,
            },
          });
        }
        return NextResponse.json(
          {
            ...passed,
            error:
              "The chamber is tuned, but the sound engine's key is not yet placed. Add GEMINI_API_KEY in Vercel → Settings → Environment Variables, and the transmissions will sound.",
            code: "nokey",
          },
          { status: 501 }
        );
      }

      const keeperId = meter?.userId ?? "anon";
      const length: LcLength =
        b.length === "full" ? "full" : b.length === "loop" ? "loop" : "preview";
      /* THE JOURNEY'S OWN SHAPE — the endless journey rides six
         movements; the full song rides two (the song's opening and
         closing movement, joined into one piece). A continuation part
         announces itself by carrying the journey's loopPart. */
      const isLoop = length === "loop";
      const isSongJourney = length === "full" && Boolean(b.loopPart);
      const journey = isLoop || isSongJourney;
      const total = isLoop ? LOOP_PARTS : isSongJourney ? FULL_SONG_PARTS : 0;
      const rawIndex = journey ? Number(b.loopPart?.index ?? 1) : 0;
      const partIndex = journey ? Math.min(Math.max(1, Math.floor(rawIndex) || 1), total) : 0;

      /* the journey's thread — parts after the first must find their session.
         THE DEEP THREAD: a keeper with a row in the house lays every part
         in the vault's deep shelf (the database), so the journey crosses
         warm instances in the sky; a stateless keeper rides the instance's
         own shelf, which holds on one warm ground alone. */
      const dbUserId =
        meter && !meter.userId.startsWith("stateless:") ? meter.userId : null;
      let session: LoopSession | null = null;
      let dbThread: { token: string; total: number; parts: number } | null = null;
      if (journey && partIndex > 1) {
        if (dbUserId) {
          /* THE DEEP SHELF'S OWN BREATH — a vault that rests (unreached,
             unshaped, or missing) never silences the music with a raw
             wound: the honest journey words are spoken instead. */
          let st: { token: string; total: number; parts: number } | null = null;
          try {
            st = b.loopToken ? await dbLoopState(b.loopToken, dbUserId) : null;
          } catch (vaultErr) {
            console.error(
              "[light-codes] the deep shelf rested (thread):",
              vaultErr instanceof Error ? vaultErr.message : vaultErr
            );
            st = null;
          }
          if (!st) {
            return NextResponse.json(
              {
                ...passed,
                error:
                  "The journey's thread rested before its weaving ended (the chamber keeps it about an hour). Ask again — the Mirror begins the journey anew, and the brief still stands.",
                code: "journey_thread_rest",
              },
              { status: 410 }
            );
          }
          if (st.parts !== partIndex - 1) {
            return NextResponse.json(
              {
                ...passed,
                error: `The journey's parts arrived out of step — the loom waits for part ${st.parts + 1} of ${st.total}.`,
                code: "journey_out_of_step",
                loopToken: st.token,
                loopProgress: `${st.parts}/${st.total}`,
              },
              { status: 409 }
            );
          }
          dbThread = st;
        } else {
          session = b.loopToken ? getLoopSession(b.loopToken) : null;
          if (!session) {
            return NextResponse.json(
              {
                ...passed,
                error:
                  "The journey's thread rested before its weaving ended (the chamber keeps it about forty-five minutes). Ask again — the Mirror begins the journey anew, and the brief still stands.",
                code: "journey_thread_rest",
              },
              { status: 410 }
            );
          }
          if (!loopSessionOwned(session, keeperId)) {
            return NextResponse.json(
              { ...passed, error: "This journey belongs to another keeper.", code: "journey_foreign" },
              { status: 403 }
            );
          }
          if (session.parts.length !== partIndex - 1) {
            return NextResponse.json(
              {
                ...passed,
                error: `The journey's parts arrived out of step — the loom waits for part ${session.parts.length + 1} of ${session.total}.`,
                code: "journey_out_of_step",
                loopToken: session.token,
                loopProgress: `${session.parts.length}/${session.total}`,
              },
              { status: 409 }
            );
          }
        }
      }

      /* the guards — one loom, no double-weaving, the day's allowance.
         THE ONE FINGERPRINT — the ask is hashed once and the same hash
         guards and remembers it, or the twice-law could never match.
         The journey's continuation parts carry a per-attempt nonce so
         an honest retry of a stumbled part is never mistaken for a
         double-weave (the journey was weighed once, at its first part). */
      const fingerprint = askFingerprint([
        b.mode,
        b.intention?.trim().toLowerCase(),
        length,
        partIndex,
        isLoop && partIndex > 1 ? b.loopPart?.nonce ?? Date.now().toString(36) : null,
        b.language,
        b.civilization,
        b.shape,
        b.userLyrics?.trim().toLowerCase(),
        passed.title,
        passed.style,
      ]);
      const busy = guardBusy(keeperId);
      if (!busy.ok) return verdictResponse(busy, passed);
      const dup = guardDuplicate(keeperId, fingerprint);
      if (!dup.ok) return verdictResponse(dup, passed);
      if (partIndex <= 1) {
        const daily = guardDailyAllowance(keeperId, length);
        if (!daily.ok) return verdictResponse(daily, passed);
      }

      /* the weave's own job row — declared before the try so the catch
         (and the sweep's law) can always speak to it */
      let job: { id: string; drawn: number } | null = null;

      beginWeave(keeperId, fingerprint, length, partIndex <= 1);
      try {
        const languageName = LANG_NAMES[b.language ?? "en"] ?? "English";
        const body = buildLyriaInput(
          b,
          passed,
          imageDataUrl,
          languageName,
          journey ? { index: partIndex, total } : undefined
        );

        /* ---- the durable keeping — the weave's own job row ------------
           THE HOUSE'S KEEPING LAW (the music room's half): any passage
           with a row in the house (signed or quietly anonymous — the
           anonymous purse is weighed like any other, so it is kept like
           any other) has its weave written into the vault BEFORE the sky
           is asked, so a refresh mid-weave can never lose the thread OR
           its drawn light. Only the truly stateless (no row behind them)
           keep the old keeping: their sounds rest on their own device. */
        const durableKeeper = Boolean(
          meter && !meter.userId.startsWith("stateless:")
        );
        if (durableKeeper && meter && partIndex <= 1) {
          /* THE JOURNEY IS KEPT TOO — the endless loop's first part lays
             its row as well, so an interrupted journey (a walk that
             never returns) can be swept honestly and its weigh given
             back; the continuation parts ride free as before. */
          try {
            /* the light this weigh drew — read from the ledger row the
               meter laid; when no row exists, nothing was drawn (the
               keeper walks free, or the wallet's law rests) */
            let drawn = 0;
            if (meter.walletLedgerId) {
              const spend = await db.creditLedger.findUnique({
                where: { id: meter.walletLedgerId },
                select: { creditsDeducted: true },
              });
              drawn = spend ? Math.abs(spend.creditsDeducted) : 0;
            }
            const created = await db.generationJob.create({
              data: {
                userId: meter.userId,
                tool: "light_codes",
                status: "processing",
                request: {
                  intention: (b.intention ?? "").slice(0, 600),
                  mode: b.mode ?? null,
                  length,
                  language: b.language ?? "en",
                  style: (passed.style ?? "").slice(0, 800) || null,
                  walletLedgerId: meter.walletLedgerId ?? null,
                },
                creditsDrawn: drawn,
              },
              select: { id: true },
            });
            job = { id: created.id, drawn };
          } catch (err) {
            /* the vault rests — the weave continues unhurried; only the
               durability is absent, never the sound */
            console.error(
              "[light-codes] the weave's job row could not be laid:",
              err instanceof Error ? err.message : err
            );
            job = null;
          }
        }

        /* NO END TIME OF OUR OWN — the weave rides the whole of the
           request's life (the platform's 300s chamber is the only
           boundary left); journeys ride the same for every part. */
        const weave = await lyriaWeave(
          body,
          key,
          290_000,
          isLoop ? 12_000_000 : MAX_AUDIO_B64
        );
        noteLcSuccess(body.model);

        if (!journey) {
          /* ---- the vault keeps what the sky gave ----------------------
             THE WEIGHT LAW'S OTHER HALF: the sound is kept FIRST, under
             its own vault name — the file where the house's shelf is
             writable, and the row's own bytes always — so the answer
             travels by its serve key instead of riding the JSON. A kept
             song never meets the sky's weight door again; only an
             unkept heavy speaks the honest weight words now. */
          let kept: { trackId: string; audioUrl: string; mirrored: boolean } | null = null;
          if (job && meter) {
            try {
              const bytes = Buffer.from(weave.audioB64, "base64");
              const keep = await keepWovenSound(bytes, weave.mime);
              const audioUrl = `/api/music-audio/${keep.file}`;
              const track = await db.musicTrack.create({
                data: {
                  userId: meter.userId,
                  jobId: job.id,
                  title: passed.title || "A transmission",
                  audioUrl,
                  localFile: keep.file,
                  audioData: bytes,
                  status: keep.fileKept ? "mirrored" : "ready",
                  // Music Engine 2.0 — the visitor's musical contract rides with the sound
                  genres: Array.isArray(b.genres) && b.genres.length > 0
                    ? JSON.stringify(b.genres.slice(0, 4))
                    : null,
                  mode: typeof b.mode === "string" ? b.mode : null,
                  intention: typeof b.intention === "string" ? b.intention.slice(0, 600) : null,
                  spec: passed.spec ? JSON.parse(JSON.stringify(passed.spec)) : undefined,
                },
                select: { id: true },
              });
              kept = { trackId: track.id, audioUrl, mirrored: keep.fileKept };
            } catch (err) {
              console.error(
                "[light-codes] the vault could not keep the woven sound:",
                err instanceof Error ? err.message : err
              );
              kept = null;
            }
            try {
              await db.generationJob.update({
                where: { id: job.id },
                data: {
                  status: "succeeded",
                  result: kept
                    ? {
                        engine: body.model,
                        tracks: [
                          {
                            id: kept.trackId,
                            title: passed.title,
                            audioUrl: kept.audioUrl,
                            status: kept.mirrored ? "mirrored" : "ready",
                          },
                        ],
                      }
                    : {
                        engine: body.model,
                        tracks: [],
                        note: "The weave succeeded, but the house could not keep the sound on this passage.",
                      },
                },
              });
            } catch (err) {
              console.error(
                "[light-codes] the weave's job row could not be sealed:",
                err instanceof Error ? err.message : err
              );
            }
          }
          /* the kept sound travels by its serve key — never by weight */
          if (kept && job) {
            return NextResponse.json({
              ...passed,
              structure: weave.texts.join("\n\n").slice(0, 2000) || undefined,
              engine: body.model,
              length,
              jobId: job.id,
              trackId: kept.trackId,
              audioUrl: kept.audioUrl,
            });
          }
          /* an unkept heavy — the honest weight words, at last true */
          if (weave.oversized) {
            return NextResponse.json(
              {
                ...passed,
                error:
                  "The song was woven, but no shelf could hold it to carry home — the chamber could not keep it for your passage. Ask the Mirror for a shorter piece.",
                code: "too_heavy",
                engine: body.model,
                length,
              },
              { status: 500 }
            );
          }
          return NextResponse.json({
            ...passed,
            structure: weave.texts.join("\n\n").slice(0, 2000) || undefined,
            audio: weave.audioB64,
            mimeType: weave.mime,
            engine: body.model,
            length,
          });
        }

        /* --- the journey (endless or the song's own movements): land
           this part, then join or continue --- */
        const segBytes = Buffer.from(weave.audioB64, "base64");
        if (dbUserId) {
          /* the deep thread — parts and final rest in the vault itself,
             so the journey crosses warm instances in the sky.
             THE VAULT'S OWN BREATH: a shelf that rests (unreached or
             unshaped) never kills the weave — the journey falls back to
             this instance's own memory, and the sound always lands. */
          try {
            if (partIndex <= 1 || !dbThread) {
              const st = await dbLoopBegin(dbUserId, total, weave.mime, segBytes);
              return NextResponse.json({
                ...passed,
                length,
                loopToken: st.token,
                loopProgress: `${st.parts}/${st.total}`,
                loopFinalized: false,
              });
            }
            const st = await dbLoopAddPart(dbThread.token, dbUserId, partIndex, segBytes);
            if ("outOfStep" in st) {
              return NextResponse.json(
                {
                  ...passed,
                  error: `The journey's parts arrived out of step — the loom waits for part ${st.outOfStep + 1} of ${dbThread.total}.`,
                  code: "journey_out_of_step",
                  loopToken: dbThread.token,
                  loopProgress: `${st.outOfStep}/${dbThread.total}`,
                },
                { status: 409 }
              );
            }
            if (st.parts < st.total) {
              return NextResponse.json({
                ...passed,
                length,
                loopToken: st.token,
                loopProgress: `${st.parts}/${st.total}`,
                loopFinalized: false,
              });
            }
            /* the final part — join the whole journey in the vault */
            const joined = await dbLoopFinalize(dbThread.token, dbUserId);
            if (!joined) {
              return NextResponse.json(
                {
                  ...passed,
                  error:
                    "The journey's thread rested just before its joining. Ask once more — the weaving continues where it stood.",
                  code: "journey_thread_rest",
                },
                { status: 410 }
              );
            }
            return NextResponse.json({
              ...passed,
              length,
              loopToken: dbThread.token,
              loopProgress: `${total}/${total}`,
              loopFinalized: true,
              audioUrl: `/api/light-codes/audio?token=${dbThread.token}`,
              loopDurationSec: Math.round(joined.durationSec),
              loopSeamless: joined.seamless,
              loopNote: joined.note,
              structure: weave.texts.join("\n\n").slice(0, 2000) || undefined,
              engine: body.model,
            });
          } catch (vaultErr) {
            console.error(
              "[light-codes] the deep shelf rested — the journey rides this instance's own memory:",
              vaultErr instanceof Error ? vaultErr.message : vaultErr
            );
            /* a continuation part whose thread lived only in the deep
               shelf cannot be continued from this instance's memory —
               the honest words, never a raw wound */
            if (partIndex > 1 && !dbThread) {
              return NextResponse.json(
                {
                  ...passed,
                  error:
                    "The journey's thread rested before its weaving ended (the chamber keeps it about an hour). Ask again — the Mirror begins the journey anew, and the brief still stands.",
                  code: "journey_thread_rest",
                },
                { status: 410 }
              );
            }
            /* the first part falls back to the memory shelf below */
          }
        }
        if (!session) {
          session = createLoopSession(keeperId, total, weave.mime);
          await prepareLoopShelf(session);
        }
        await addLoopPart(session, segBytes);

        if (session.parts.length < session.total) {
          return NextResponse.json({
            ...passed,
            length,
            loopToken: session.token,
            loopProgress: `${session.parts.length}/${session.total}`,
            loopFinalized: false,
          });
        }

        /* the final part — join the whole journey with soft crossings */
        const joined = await assembleLoop(session.parts, session.dir);
        const finalToken = session.token;
        const finalPath = join(tmpdir(), `lc-journey-${finalToken}.mp3`);
        let finalFile = joined.file;
        try {
          await rename(joined.file, finalPath);
          finalFile = finalPath;
          dropLoopSession(finalToken); // the parts' shelf is swept — the journey flew to its own
        } catch {
          /* the rename could not move the file — the final rests where
             it was joined (inside the session's shelf, which outlives
             the final's own TTL; nothing is dropped here) */
        }
        putLoopFinal(finalToken, keeperId, finalFile, joined.durationSec, joined.seamless);
        return NextResponse.json({
          ...passed,
          length,
          loopToken: finalToken,
          loopProgress: `${total}/${total}`,
          loopFinalized: true,
          audioUrl: `/api/light-codes/audio?token=${finalToken}`,
          loopDurationSec: Math.round(joined.durationSec),
          loopSeamless: joined.seamless,
          loopNote: joined.note,
          structure: weave.texts.join("\n\n").slice(0, 2000) || undefined,
          engine: body.model,
        });
      } catch (err) {
        const code = (err as LyriaFailure)?.code ?? "engine";
        noteLcError(code, err instanceof Error ? err.message : "unknown");
        /* the weave stumbled — the job row is spoken to honestly. The
           light's RETURN is the meter's own law (any ≥400 verdict gives
           the drawn credits back, now carried beyond the answer by
           `after`); the row's refunded mark stays HUMBLE — false until
           a return is certain — so the sweep can heal any return the
           sky's nap ever lost, and can never give the same light twice
           (the wallet's refund is idempotent by the ledger's own mark). */
        if (job) {
          try {
            await db.generationJob.updateMany({
              where: { id: job.id, status: "processing" },
              data: {
                status: "failed",
                refunded: false,
                result: {
                  error: (err instanceof Error ? err.message : "the weave stumbled").slice(0, 400),
                  code,
                },
              },
            });
          } catch (dbErr) {
            console.error(
              "[light-codes] the failed weave could not be written:",
              dbErr instanceof Error ? dbErr.message : dbErr
            );
          }
        }
        throw err;
      } finally {
        endWeave(keeperId);
      }
    }

    /* ---------- the refinement door: the brief reshaped in conversation ---------- */
    if (b.refine) {
      if (!b.interp || (!b.interp.style && !b.interp.title)) {
        return NextResponse.json(
          { error: "There is no brief to refine yet — ask the Mirror for one first." },
          { status: 400 }
        );
      }
      const refined = await refine(b);
      return NextResponse.json(refined);
    }

    /* ---------- the Lyrics Laboratory's door: one craft hand ---------- */
    if (b.lyricsOp) {
      const crafted = await craftLyrics(b);
      return NextResponse.json(crafted);
    }

    /* ---------- the first door: the Mirror's written direction ---------- */
    /* Attachments — one image seen with the vision field, up to three
       extracted documents — folded into what the interpreter reads. */
    const { imageDataUrl, documents } = parseAttachments(b);
    const attachmentBlocks: string[] = [];
    if (imageDataUrl) {
      const zai = await ZAI.create();
      const block = imageBlock(await describeImage(zai, imageDataUrl));
      if (block) attachmentBlocks.push(block);
    }
    const docBlock = documentBlock(documents);
    if (docBlock) attachmentBlocks.push(docBlock);
    const attachmentLines =
      attachmentBlocks.length > 0
        ? `\n\n${attachmentBlocks.join("\n\n")}`
        : "";

    /* the Mirror speaks — and when the sky is quiet (rate limits, a
       resting voice), the chamber's own hand takes the pen */
    let interp: LcBrief;
    try {
      interp = await interpret(b, attachmentLines);
    } catch (interpretErr) {
      if (b.interpretOnly) throw interpretErr;
      console.warn(
        "[light-codes] interpreter unreachable — the chamber's own hand weaves:",
        interpretErr instanceof Error ? interpretErr.message : interpretErr
      );
      interp = localInterpret(b);
    }
    if (b.interpretOnly) {
      return NextResponse.json(interp);
    }
    return NextResponse.json({ ...interp, needCompose: true });
  } catch (err) {
    console.error("[light-codes] generation failed:", err);
    const code = (err as LyriaFailure)?.code;
    const status = (err as LyriaFailure)?.status;
    return NextResponse.json(
      {
        error:
          err instanceof Error && err.message
            ? err.message
            : "The chamber rests a moment. Breathe, then ask again.",
        ...(code ? { code } : {}),
        ...(status ? { upstreamStatus: status } : {}),
      },
      { status: code === "nokey" ? 501 : 500 }
    );
  }
}

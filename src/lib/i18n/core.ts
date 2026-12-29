/* ------------------------------------------------------------------ */
/*  MIRROR ENTITY DIGITAL CHAMBER — universal translation layer             */
/*  Keys are the English source strings themselves. A missing entry    */
/*  gracefully falls back to English, so the app never breaks.         */
/* ------------------------------------------------------------------ */

export type LanguageCode =
  | "en"
  | "sq"
  | "ar"
  | "zh"
  | "fr"
  | "hi"
  | "pt"
  | "ru"
  | "es"
  | "it"
  | "el"
  | "de"
  | "nl"
  | "tr";

export interface LanguageMeta {
  code: LanguageCode;
  native: string;
  english: string;
}

/** The laboratory's full registry of tongues — every dict that exists.
    The picker (PICKER_LANGUAGES) shows the nine the keeper chose;
    the older tongues stay valid here so a saved setting never breaks. */
export const LANGUAGES: LanguageMeta[] = [
  { code: "en", native: "English", english: "English" },
  { code: "sq", native: "Shqip", english: "Albanian" },
  { code: "ar", native: "العربية", english: "Arabic" },
  { code: "zh", native: "中文", english: "Chinese" },
  { code: "fr", native: "Français", english: "French" },
  { code: "hi", native: "हिन्दी", english: "Hindi" },
  { code: "pt", native: "Português", english: "Portuguese" },
  { code: "ru", native: "Русский", english: "Russian" },
  { code: "es", native: "Español", english: "Spanish" },
  { code: "it", native: "Italiano", english: "Italian" },
  { code: "el", native: "Ελληνικά", english: "Greek" },
  { code: "de", native: "Deutsch", english: "German" },
  { code: "nl", native: "Nederlands", english: "Dutch" },
  { code: "tr", native: "Türkçe", english: "Turkish" },
];

/* THE VOICES OF THE BUTTON — Albanian first (the keeper's own tongue
   leads), then the world's tongues in alphabetical order. German and
   Dutch stand in the open picker at the keeper's word. English is the
   default; this exact order is the law of every language button in
   the house. */
export const PICKER_LANGUAGES: LanguageMeta[] = [
  { code: "sq", native: "Shqip", english: "Albanian" },
  { code: "ar", native: "العربية", english: "Arabic" },
  { code: "zh", native: "中文", english: "Chinese" },
  { code: "de", native: "Deutsch", english: "German" },
  { code: "nl", native: "Nederlands", english: "Dutch" },
  { code: "en", native: "English", english: "English" },
  { code: "fr", native: "Français", english: "French" },
  { code: "hi", native: "हिन्दी", english: "Hindi" },
  { code: "pt", native: "Português", english: "Portuguese" },
  { code: "ru", native: "Русский", english: "Russian" },
  { code: "es", native: "Español", english: "Spanish" },
];

export const LANGUAGE_NAMES: Record<LanguageCode, string> = {
  en: "English",
  sq: "Albanian",
  ar: "Arabic",
  zh: "Chinese",
  fr: "French",
  hi: "Hindi",
  pt: "Portuguese",
  ru: "Russian",
  es: "Spanish",
  it: "Italian",
  el: "Greek",
  de: "German",
  nl: "Dutch",
  tr: "Turkish",
};

export function isLanguageCode(v: unknown): v is LanguageCode {
  return typeof v === "string" && LANGUAGES.some((l) => l.code === v);
}

/** BCP-47 locale per archive language, for numbers and dates. */
export const LOCALES: Record<LanguageCode, string> = {
  en: "en-US",
  sq: "sq-AL",
  ar: "ar-SA",
  zh: "zh-CN",
  fr: "fr-FR",
  hi: "hi-IN",
  pt: "pt-BR",
  ru: "ru-RU",
  es: "es-ES",
  it: "it-IT",
  el: "el-GR",
  de: "de-DE",
  nl: "nl-NL",
  tr: "tr-TR",
};

/** Locale-aware archive number (e.g. 1200 → "1,200" / "1.200" / "1 200"). */
export function formatArchiveNumber(n: number, language: LanguageCode): string {
  return n.toLocaleString(LOCALES[language] ?? "en-US");
}

/* THE LAZY VOICES — the seven dictionaries are no longer carried in
   the first breath of the app: each tongue travels only when it is
   spoken (one dynamic import per language, deduped), and until it
   arrives every key falls back to its English source (the law the
   translation layer was born with). The app's first paint sheds
   megabytes of parsed words, and the whole house breathes lighter —
   the lag was the luggage. */
type Dict = Record<string, string>;

const DICTS: Partial<Record<Exclude<LanguageCode, "en">, Dict>> = {};
const DICTS_PENDING = new Set<Exclude<LanguageCode, "en">>();

let dictVersion = 0;
const dictListeners = new Set<() => void>();

/** React's subscription — translators wake when a tongue arrives. */
export function subscribeDicts(onChange: () => void): () => void {
  dictListeners.add(onChange);
  return () => dictListeners.delete(onChange);
}

/** Snapshot for useSyncExternalStore — the version alone. */
export function getDictVersion(): number {
  return dictVersion;
}

/** Load one tongue on demand (idempotent, safe to call anywhere). */
export async function ensureDict(language: LanguageCode): Promise<void> {
  if (language === "en") return;
  const lang = language as Exclude<LanguageCode, "en">;
  if (DICTS[lang] || DICTS_PENDING.has(lang)) return;
  DICTS_PENDING.add(lang);
  try {
    const mod =
      lang === "sq" ? await import("./dicts/sq")
      : lang === "ar" ? await import("./dicts/ar")
      : lang === "zh" ? await import("./dicts/zh")
      : lang === "fr" ? await import("./dicts/fr")
      : lang === "hi" ? await import("./dicts/hi")
      : lang === "pt" ? await import("./dicts/pt")
      : lang === "ru" ? await import("./dicts/ru")
      : lang === "es" ? await import("./dicts/es")
      : lang === "it" ? await import("./dicts/it")
      : lang === "el" ? await import("./dicts/el")
      : lang === "de" ? await import("./dicts/de")
      : lang === "nl" ? await import("./dicts/nl")
      : await import("./dicts/tr");
    DICTS[lang] = (mod as unknown as { [k: string]: Dict })[lang];
    dictVersion += 1;
    for (const wake of dictListeners) wake();
  } catch {
    /* the tongue stayed home — the English source keeps speaking */
  } finally {
    DICTS_PENDING.delete(lang);
  }
}

/* MISSING-KEY DETECTION — in development every key a dictionary does
   not yet carry is named once (and only once) in the console, so gaps
   are found while working and never in front of a visitor. In
   production a missing key silently falls back to the English source. */
const warnedMissing = new Set<string>();
function warnMissing(language: LanguageCode, key: string) {
  if (process.env.NODE_ENV === "production") return;
  const tag = `${language}::${key}`;
  if (warnedMissing.has(tag)) return;
  warnedMissing.add(tag);
  console.warn(
    `[i18n] missing key in "${language}": ${JSON.stringify(key)} — English shown`
  );
}

/** Pure translation — usable outside React (API helpers, tests). */
export function translate(
  language: LanguageCode,
  key: string,
  params?: Record<string, string | number>
): string {
  let out: string = key;
  if (language !== "en") {
    const found = DICTS[language as Exclude<LanguageCode, "en">]?.[key];
    if (found) out = found;
    else warnMissing(language, key);
  }
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      out = out.replaceAll(`{${k}}`, String(v));
    }
  }
  return out;
}


/* ------------------------------------------------------------------ */
/*  Transcript voices — one male presence, one kind lady, registers.   */
/*  Every voice of the Laboratory's transmissions is THE SAME MAN:     */
/*  the synthesis engine is "xiaochen" (a measured, low, male voice —  */
/*  measured at ~123 Hz), and each register below differs only in      */
/*  pace and use. The ONE exception is "reader" — the kind lady who    */
/*  reads the Dream Books aloud (engine "tongtong", warm and gentle).  */
/* ------------------------------------------------------------------ */

export type VoiceId =
  | "aurora"
  | "sage"
  | "regent"
  | "harbor"
  | "nova"
  | "pixie"
  | "lumen"
  | "reader"
  | "grandmother"
  | "grandfather";

/** The one male engine every transmission register speaks through. */
const MALE_ENGINE = "xiaochen";

/** The kind lady reader of the books — warm, gentle, patient. */
export const FEMALE_ENGINE = "tongtong";

export interface VoiceMeta {
  id: VoiceId;
  name: string;
  /** how the voice sounds, shown under its name */
  character: string;
  /** the house engine's own voice (Z.ai) */
  engine: string;
  /** the matched voice when the OpenAI engine speaks (live calls) */
  openai: string;
  /** the matched voice when the Google engine speaks (the Mirror chamber) */
  google: string;
  /** a short delivery note every engine receives */
  style: string;
}

/* EIGHT REAL VOICES (founder, 2026-12-13) — before this, every register was the same engine voice and choosing one changed nothing.
   Each voice now has its own matched voice in every engine that may speak it. */
export const VOICES: VoiceMeta[] = [
  { id: "aurora", name: "Aurora", character: "Deep and warm · the signature narrator", engine: MALE_ENGINE, openai: "onyx", google: "Charon", style: "deep, warm and unhurried, a wise documentary narrator" },
  { id: "sage", name: "Sage", character: "Calm, steady, reassuring", engine: "chuichui", openai: "sage", google: "Orus", style: "calm, steady and reassuring" },
  { id: "regent", name: "Regent", character: "Classic storyteller", engine: "douji", openai: "fable", google: "Gacrux", style: "a classic, mature storyteller" },
  { id: "harbor", name: "Harbor", character: "Natural and flowing", engine: "jam", openai: "echo", google: "Algieba", style: "natural, smooth and flowing" },
  { id: "nova", name: "Nova", character: "Expressive and cinematic", engine: "luodo", openai: "nova", google: "Sadachbia", style: "expressive and cinematic, full of life" },
  { id: "pixie", name: "Pixie", character: "Bright and light", engine: "kazi", openai: "shimmer", google: "Autonoe", style: "bright, light and luminous" },
  { id: "lumen", name: "Lumen", character: "Clear and precise", engine: "tongtong", openai: "alloy", google: "Iapetus", style: "clear, precise and even" },
  { id: "reader", name: "Reader", character: "Gentle · the reader of the books", engine: FEMALE_ENGINE, openai: "coral", google: "Sulafat", style: "gentle, kind and warm, reading aloud" },
  /* THE OLD STORYTELLERS (founder, 2026-12-29) — for the Book's narrator only */
  { id: "grandmother", name: "Grandmother", character: "An old lady telling a story by the fire", engine: FEMALE_ENGINE, openai: "coral", google: "Vindemiatrix", style: "a very old, loving grandmother, a little frail and breathy, warm and slow" },
  { id: "grandfather", name: "Grandfather", character: "An old man remembering a story", engine: "douji", openai: "fable", google: "Algenib", style: "a very old, wise grandfather, deep and slightly gravelly, warm and slow" },
];

/** the voices that read books and are not offered as the Mirror's own */
export const BOOK_VOICES: readonly VoiceId[] = ["reader", "grandmother", "grandfather"];

export function voiceMeta(id: VoiceId): VoiceMeta {
  return VOICES.find((v) => v.id === id) ?? VOICES[0];
}

export const DEFAULT_VOICE: VoiceId = "aurora";

export function isVoiceId(v: unknown): v is VoiceId {
  return typeof v === "string" && VOICES.some((v2) => v2.id === v);
}

export function voiceEngine(id: VoiceId): string {
  return VOICES.find((v) => v.id === id)?.engine ?? MALE_ENGINE;
}

/* Narration pace — documentary by default. */
export const PACES = [
  { value: 0.85, key: "Measured — slow, contemplative" },
  { value: 0.95, key: "Documentary — the signature pace" },
  { value: 1.1, key: "Natural — relaxed conversation" },
] as const;

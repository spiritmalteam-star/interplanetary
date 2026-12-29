/* ------------------------------------------------------------------ */
/*  THE LANGUAGE THE VISITOR SPEAKS (founder, 2026-12-23).             */
/*                                                                     */
/*  The mechanism voice products use: the speech is transcribed by a   */
/*  multilingual recognizer, and the language is identified from the   */
/*  words themselves — first by script (Arabic, Greek, Devanagari,     */
/*  Cyrillic, Han), then, for the Latin-script languages, by their     */
/*  letters (ë ç ß ñ ã ş ğ ı …) and their most common little words.    */
/*  It decides only when the evidence is clear, so one borrowed word   */
/*  never flips the house. Pure and on the device: nothing is sent.    */
/* ------------------------------------------------------------------ */

export type SpokenLang = "en" | "sq" | "ar" | "zh" | "fr" | "hi" | "pt" | "ru" | "es" | "it" | "el" | "de" | "nl" | "tr";

/* the most frequent short words of each language (lower case, accents as written) */
const WORDS: Record<Exclude<SpokenLang, "ar" | "zh" | "hi" | "ru" | "el">, string[]> = {
  en: ["the", "and", "is", "are", "you", "what", "how", "i", "my", "me", "to", "of", "in", "it", "that", "this", "with", "for", "can", "do", "please", "tell", "about", "want", "would", "have", "be", "was", "not", "your"],
  sq: ["është", "eshte", "dhe", "që", "qe", "unë", "une", "çfarë", "cfare", "si", "jam", "je", "më", "me", "të", "te", "nuk", "për", "per", "një", "nje", "kjo", "ky", "ti", "ju", "mund", "dua", "faleminderit", "mirë", "mire", "pse", "ku", "kur", "ishte", "janë", "jane", "tani", "shumë", "shume", "ne", "na", "pasqyra", "përshëndetje"],
  de: ["der", "die", "das", "und", "ist", "ich", "du", "nicht", "ein", "eine", "wie", "was", "mit", "zu", "auf", "für", "mir", "mich", "bitte", "kannst", "bin", "sie", "wir", "es", "auch", "aber", "warum", "heute", "mein", "meine", "von", "den", "dem", "im", "bedeutet", "letzter", "nacht"],
  nl: ["de", "het", "een", "en", "is", "ik", "je", "niet", "wat", "hoe", "van", "met", "voor", "op", "dat", "mij", "ben", "zijn", "kun", "kunt", "alsjeblieft", "waarom", "ook", "maar", "jij", "wij"],
  fr: ["le", "la", "les", "et", "est", "je", "tu", "vous", "ne", "pas", "un", "une", "que", "qui", "quoi", "comment", "pour", "avec", "dans", "mon", "ma", "moi", "suis", "c'est", "s'il", "pourquoi", "aussi", "mais", "nous", "du", "des", "ce", "veux", "veut", "dire", "nuit", "est-ce", "qu'est-ce"],
  es: ["el", "la", "los", "las", "y", "es", "yo", "tú", "tu", "no", "un", "una", "que", "qué", "como", "cómo", "para", "con", "en", "mi", "me", "soy", "estoy", "por", "favor", "puedes", "quiero", "porque", "pero", "también", "del", "significa", "anoche", "sueño", "canción"],
  pt: ["o", "a", "os", "as", "e", "é", "eu", "você", "voce", "não", "nao", "um", "uma", "que", "como", "para", "com", "em", "meu", "minha", "sou", "estou", "por", "favor", "pode", "quero", "porque", "mas", "também", "obrigado", "obrigada", "meu", "sonho", "ontem", "canção"],
  it: ["il", "lo", "la", "gli", "le", "e", "è", "io", "tu", "non", "un", "una", "che", "come", "cosa", "per", "con", "mio", "mia", "sono", "puoi", "voglio", "perché", "perche", "ma", "anche", "grazie", "ciao"],
  tr: ["ve", "bir", "bu", "ne", "nasıl", "ben", "sen", "değil", "degil", "için", "icin", "ile", "mi", "mı", "mu", "mü", "var", "yok", "çok", "cok", "lütfen", "lutfen", "neden", "ama", "da", "de", "benim", "teşekkürler", "merhaba", "dün", "gece", "geceki", "rüya", "rüyam", "anlama", "geliyor", "istiyorum", "için"],
};

/* letters that belong to one language far more than to the others */
const LETTERS: [RegExp, SpokenLang, number][] = [
  [/ë/g, "sq", 2],
  [/ç/g, "sq", 0.5],
  [/ß/g, "de", 2],
  [/ä/g, "de", 0.8],
  [/[öü]/g, "de", 0.4],
  [/[öü]/g, "tr", 0.4],
  [/ñ/g, "es", 2],
  [/[¿¡]/g, "es", 2],
  [/[ãõ]/g, "pt", 2],
  [/[şğı]/g, "tr", 2],
  [/[àèìòù]/g, "it", 0.6],
  [/[êâîôûœè]/g, "fr", 0.8],
  [/ij/g, "nl", 0.6],
];

const SCRIPTS: [RegExp, SpokenLang][] = [
  [/[\u0600-\u06FF]/g, "ar"],
  [/[\u0370-\u03FF]/g, "el"],
  [/[\u0900-\u097F]/g, "hi"],
  [/[\u0400-\u04FF]/g, "ru"],
  [/[\u4E00-\u9FFF]/g, "zh"],
];

export interface LangGuess { lang: SpokenLang; confidence: number }

/** the language of a spoken sentence, or null when the evidence is not clear enough to act on */
export function detectSpokenLanguage(text: string): LangGuess | null {
  const t = (text ?? "").toLowerCase().normalize("NFC");
  const letters = t.replace(/[^\p{L}]/gu, "");
  if (letters.length < 6) return null;
  /* 1. a script decides on its own when it carries most of the letters */
  for (const [re, lang] of SCRIPTS) {
    const n = (t.match(re) ?? []).length;
    if (n / letters.length > 0.5) return { lang, confidence: Math.min(1, n / letters.length) };
  }
  /* 2. Latin script: the little words and the telling letters */
  const tokens = t.split(/[^\p{L}']+/u).filter(Boolean);
  if (tokens.length < 3) return null;
  const score: Partial<Record<SpokenLang, number>> = {};
  for (const [lang, list] of Object.entries(WORDS) as [SpokenLang, string[]][]) {
    const set = new Set(list);
    for (const w of tokens) if (set.has(w)) score[lang] = (score[lang] ?? 0) + 1;
  }
  for (const [re, lang, weight] of LETTERS) {
    const n = (t.match(re) ?? []).length;
    if (n) score[lang] = (score[lang] ?? 0) + n * weight;
  }
  const ranked = (Object.entries(score) as [SpokenLang, number][]).sort((a, b) => b[1] - a[1]);
  if (ranked.length === 0) return null;
  const [top, second] = ranked;
  const best = top[1];
  const next = second?.[1] ?? 0;
  /* clear evidence only: at least two signals, well ahead of the runner-up, and a fair share of the sentence */
  if (best < 2 || best < next * 1.8 + 0.5 || best / tokens.length < 0.2) return null;
  return { lang: top[0], confidence: Math.min(1, (best - next) / Math.max(2, tokens.length)) };
}

/** the language a call opens in: the one the visitor last spoke in this visit, else the page's */
export const callOpensIn = (heard: SpokenLang | null, page: string): string => heard ?? page;

/** does the visitor now speak another language than the call's? */
export function shouldSwitch(current: string, guess: LangGuess | null): guess is LangGuess {
  return !!guess && guess.lang !== current.slice(0, 2);
}

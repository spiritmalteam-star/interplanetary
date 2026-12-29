import type { VoiceId } from "../i18n/core.ts";

/* THE HOUSE'S OWN VOICES — who speaks, and in which language. Pure: no network. The voices live in services/voice/app.py. */

export type Persona = "mirror" | "healx" | "hyperx" | "akashic";
export interface VoiceAsk { text: string; language: string; voice: string; pace: number; deep: number }

/** English: two names mean a blend of both. `deep` under 1 is a lower voice at the same pace. */
interface Role { voice: string; woman: boolean; deep?: number }

const PERSONAS: Record<Persona, Role> = {
  mirror: { voice: "af_heart", woman: true }, // a kind, warm woman
  healx: { voice: "af_heart,af_nicole", woman: true }, // softer still
  hyperx: { voice: "am_michael", woman: false }, // the researcher
  akashic: { voice: "bm_george,bm_lewis", woman: false, deep: 0.9 }, // the old guardian
};
const CHOSEN: Record<VoiceId, Role> = {
  aurora: { voice: "am_fenrir,am_onyx", woman: false, deep: 0.95 },
  sage: { voice: "bm_lewis", woman: false },
  regent: { voice: "bm_george", woman: false },
  harbor: { voice: "am_puck", woman: false },
  nova: { voice: "af_bella", woman: true },
  pixie: { voice: "af_sarah", woman: true },
  lumen: { voice: "bf_emma", woman: true },
  reader: { voice: "af_heart", woman: true },
};
/** the other tongues have fewer voices: a woman and a man (French has only a woman, Albanian only a man) */
const TONGUES: Record<string, [woman: string, man: string]> = {
  es: ["ef_dora", "em_alex"],
  fr: ["ff_siwis", "ff_siwis"],
  hi: ["hf_alpha", "hm_omega"],
  it: ["if_sara", "im_nicola"],
  pt: ["pf_dora", "pm_alex"],
  zh: ["zf_xiaoxiao", "zm_yunxi"],
  sq: ["edon", "edon"],
};
export const houseSpeaks = (language: string | null): boolean => language === "en" || (!!language && language in TONGUES);
/** every voice asked for (a test compares it with the machine's own list) */
export const houseCast = (): string[] =>
  [...new Set([...Object.values(PERSONAS), ...Object.values(CHOSEN)].flatMap((r) => r.voice.split(",")).concat(Object.values(TONGUES).flat()))].filter((v) => v !== "edon");

const SCRIPTS: [RegExp, string][] = [
  [/[\u3040-\u30ff]/gu, "ja"],
  [/[\uac00-\ud7af]/gu, "ko"],
  [/\p{Script=Han}/gu, "zh"],
  [/\p{Script=Devanagari}/gu, "hi"],
  [/\p{Script=Arabic}/gu, "ar"],
  [/\p{Script=Cyrillic}/gu, "ru"],
  [/\p{Script=Greek}/gu, "el"],
];
const WORDS: Record<string, string> = {
  en: "the and of to in is you that it for with as are this be your not from have what when i we",
  sq: "dhe është një për të në që nuk me se ti ka si kjo ky jam unë ku tënd tënde yt jote por nga çdo kur më",
  es: "el los las y que en un una es no por con para se lo tu como más pero está del al",
  fr: "le les et des est un une que dans pour pas vous tu ce qui sur avec ne au du je plus ton",
  pt: "o os as e que em um uma é não por com para se do da no na mais você seu sua ao são",
  it: "il gli e che di un una è non per con si del della nel più sono tuo tua ma come ti le",
  de: "der die das und ist nicht ein eine zu den mit du von es dich dein auf für im sich",
  nl: "de het een en van is niet je dat in op te voor met zijn jouw maar ook als wat",
  tr: "ve bir bu için ile da de ne sen çok daha gibi değil var senin ben olarak",
};
const LISTS = Object.entries(WORDS).map(([k, v]) => [k, new Set(v.split(" "))] as const);

/** the language the words are written in; null when it cannot be told */
export function spokenLanguage(text: string): string | null {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  if (!letters) return null;
  for (const [script, code] of SCRIPTS) if ((text.match(script)?.length ?? 0) > letters * 0.3) return code;
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const score = LISTS.map(([k, set]) => [k, words.filter((w) => set.has(w)).length] as const).sort((a, b) => b[1] - a[1]);
  if (score[0][1] > score[1][1]) return score[0][0];
  /* a few words with no telling one among them: plain letters are read as English */
  return score[0][1] === 0 && words.length <= 6 && /^[\x00-\x7f’‘“”—–…]*$/.test(text) ? "en" : null;
}

/** the words alone: marks of writing are not read aloud */
export const spokenWords = (text: string): string =>
  text.replace(/```[\s\S]*?```/g, " ").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*_#`~|<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 2400);

/** what the machine is asked; null when it does not speak this language */
export function voiceAsk(text: string, pace: number, persona?: Persona, chosen?: VoiceId): VoiceAsk | null {
  const words = spokenWords(text);
  const language = spokenLanguage(words);
  if (!language || !houseSpeaks(language)) return null;
  const role = persona && persona !== "mirror" ? PERSONAS[persona] : chosen ? CHOSEN[chosen] : persona ? PERSONAS[persona] : CHOSEN.aurora;
  const voice = language === "en" ? role.voice : TONGUES[language][role.woman ? 0 : 1];
  return { text: words, language, voice, pace, deep: language === "sq" ? 1 : role.deep ?? 1 };
}

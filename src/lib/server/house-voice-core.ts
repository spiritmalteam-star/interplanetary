import type { VoiceId } from "../i18n/core.ts";
import { storyParts, type StoryPart } from "./story-reading.ts";

/* THE HOUSE'S OWN VOICES — who speaks, and in which language. Pure: no network. The voices live in services/voice/app.py. */

export type Persona = "mirror" | "healx" | "hyperx" | "akashic";
export interface VoiceAsk { text: string; language: string; voice: string; pace: number; deep: number; age?: number; parts?: StoryPart[] }

/** English: two names mean a blend of both. `deep` under 1 is a lower voice at the same pace; `age` (0 to 1) is an old voice's tremble. */
interface Role { voice: string; woman: boolean; deep?: number; age?: number }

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
  grandmother: { voice: "bf_emma,af_nicole", woman: true, deep: 0.93, age: 0.7 },
  grandfather: { voice: "bm_lewis,am_onyx", woman: false, deep: 0.87, age: 0.6 },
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
  en: "the and of to in is you that it for with as are this be your not from have what when i we my me a an on at but there was were will can they he she his her our into",
  sq: "dhe është një për të në që nuk me se ti ka si kjo ky jam unë ku tënd tënde yt jote por nga çdo kur më e i do ta një ai ajo janë brenda vetëm mund pa edhe",
  es: "el la los las y que en un una es no por con para se lo tu tus como más pero está del al de mi su sus eres ya hay cuando yo ti esta este sin sobre muy",
  fr: "le la les et des est un une que dans pour pas vous tu es ce qui sur avec ne au du je plus ton ta tes de en toi moi mon ma se il elle nous mais comme où cette sans son sa ses déjà",
  pt: "o a os as e que em um uma é não por com para se do da no na mais você seu sua ao são de eu ele ela mas como isso está já quando sem dos das te tu",
  it: "il la gli le e che di un una è non per con si del della nel più sono tuo tua ma come ti lo i a da in al sei già quando io mi questo questa senza",
  de: "der die das und ist nicht ein eine zu den mit du von es dich dein deine auf für im sich in ich wir aber wie was wenn sie er dem schon nur auch",
  nl: "de het een en van is niet je dat in op te voor met zijn jouw maar ook als wat ik wij hij ze er al naar om aan bij nog dit deze",
  tr: "ve bir bu için ile da de ne sen çok daha gibi değil var senin ben olarak o ama her kadar sana bana",
};
const LISTS = Object.entries(WORDS).map(([k, v]) => [k, new Set(v.split(" "))] as const);
/** a word that lives in one language alone says more than one that three of them share */
const weight = (w: string): number => (LISTS.filter(([, set]) => set.has(w)).length === 1 ? 3 : 1);
const LETTERS: [RegExp, string][] = [
  [/[ñ¿¡]/gu, "es"], [/[ãõ]/gu, "pt"], [/[ß]/gu, "de"], [/[ğşı]/gu, "tr"], [/[œêèû]|(?<!\p{L})[cdjlmnstq][’'](?=[aeiouhéèêà])/gu, "fr"], [/ë/gu, "sq"],
];

/** the language the words are written in; null when it cannot be told. `guess` false: a few plain words are not taken for English */
export function spokenLanguage(text: string, guess = true): string | null {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  if (!letters) return null;
  for (const [script, code] of SCRIPTS) if ((text.match(script)?.length ?? 0) > letters * 0.3) return code;
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const marks = (k: string) => LETTERS.reduce((n, [r, code]) => n + (code === k ? Math.min(6, 2 * (text.toLowerCase().match(r)?.length ?? 0)) : 0), 0);
  const score = LISTS.map(([k, set]) => [k, words.reduce((n, w) => n + (set.has(w) ? weight(w) : 0), marks(k))] as const).sort((a, b) => b[1] - a[1]);
  if (score[0][1] > score[1][1]) return score[0][0];
  /* a few words with no telling one among them: plain letters are read as English */
  return guess && score[0][1] === 0 && words.length <= 6 && /^[\x00-\x7f’‘“”—–…]*$/.test(text) ? "en" : null;
}

/** the words alone: marks of writing are not read aloud */
export const spokenWords = (text: string): string =>
  text.replace(/```[\s\S]*?```/g, " ").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*_#`~|<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 2400);

/** what the machine is asked; null when it does not speak this language. `spokenIn`: the call's own language, for words too few to tell */
export function voiceAsk(text: string, pace: number, persona?: Persona, chosen?: VoiceId, spokenIn?: string, story = false): VoiceAsk | null {
  const words = spokenWords(text);
  const language = spokenLanguage(words, !spokenIn) ?? (/\p{L}/u.test(words) ? spokenIn ?? null : null);
  if (!language || !houseSpeaks(language)) return null;
  const role = persona && persona !== "mirror" ? PERSONAS[persona] : chosen ? CHOSEN[chosen] : persona ? PERSONAS[persona] : CHOSEN.aurora;
  const voice = language === "en" ? role.voice : TONGUES[language][role.woman ? 0 : 1];
  /* Edon is a young man already: only the grandfather lowers him */
  const deep = language === "sq" ? (role.age && !role.woman ? role.deep ?? 1 : 1) : role.deep ?? 1;
  return { text: words, language, voice, pace: role.age ? pace * 0.95 : pace, deep, ...(role.age ? { age: role.age } : {}), ...(story ? { parts: storyParts(text, spokenWords) } : {}) };
}

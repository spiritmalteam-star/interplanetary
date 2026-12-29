/* THE HOUSE'S OWN SONG MAKER — pure rules (founder, 2026-12-29: replace Lyria with the free model on Modal). No network here.
   The maker reads short descriptions, not a producer's letter, and it sings only the languages it was taught; the rest stays with Lyria. */

const SINGS = new Set("ar az bg bn ca cs da de el en es fa fi fr he hi hr ht hu id is it ja ko la lt ms ne nl no pa pl pt ro ru sa sk sr sv sw ta te th tl tr uk ur vi yue zh".split(" "));
const NAMES: Record<string, string> = {
  english: "en", albanian: "sq", italian: "it", spanish: "es", german: "de", french: "fr", greek: "el", turkish: "tr",
  portuguese: "pt", arabic: "ar", hindi: "hi", japanese: "ja", korean: "ko",
};

/** the cards the maker may open at once, and the seconds one stays awake for the next song (the same numbers as services/songs/app.py) */
export const MAKER_CARDS = 3;
export const MAKER_AWAKE_S = 60;

/** THE LINE (founder, 2026-12-29: "as many songs as we need"): songs beyond this many wait, uncharged, until a card is near, instead
    of running out of time behind the others. Two more than the cards, because each song first has its words written. */
export const MAKER_LINE = MAKER_CARDS + 2;

/** how many of the waiting songs may begin now */
export const mayBegin = (waiting: number, making: number, ours: boolean): number =>
  Math.min(waiting, ours ? Math.max(0, MAKER_LINE - making) : 2);

export interface SongAsk { caption: string; lyrics: string; /** an instrumental's scenes, as tags */ scenes: string; language: string; duration: number; bpm: number | null; key: string }

/** HOW A SONG BEGINS (founder, 2026-12-29): the words of a song used to start at "Verse 1" with nothing said about its first seconds,
    and the maker filled them with plain chords. Lyrics that already bring their own opening are left as they are. */
export function withOpening(lyrics: string, opening: string): string {
  if (!lyrics.trim() || /^\s*\[(?:intro|opening|instrumental|hook)/i.test(lyrics)) return lyrics;
  return `[Intro - ${opening || "signature hook"}]\n\n${lyrics}`;
}
/** an instrumental's story when the Mirror has not written one */
const PLAIN_SCENES = ["[Main Theme]", "[Variation - new colour]", "[Build]", "[Climax]", "[Breakdown - solo lead]", "[Final Theme]", "[Outro]"];

/** the language a song is sung in: the one chosen in the studio, else the visitor's own */
export function singingLanguage(chosen: string | null | undefined, visitor: string | null | undefined): string {
  const named = NAMES[(chosen ?? "").trim().toLowerCase()];
  return named ?? ((visitor ?? "en").toLowerCase().split("-")[0] || "en");
}

/** words that are plainly Albanian, whatever language was named: pasted lyrics carry no language of their own */
export const looksAlbanian = (words: string): boolean =>
  (words.toLowerCase().match(/(?<!\p{L})(?:dhe|është|një|për|të|në|unë|nuk|jam|zemra|ime|jeta|dashuri[aë]?)(?!\p{L})/gu) ?? []).length >= 4;

/** whether the maker was taught this language's name. Albanian was not — but it still sings Albanian words well when it is told
    nothing about the language (the founder heard the sample on 29 Dec), so an unknown name is never a reason to refuse a song. */
export const makerSings = (language: string): boolean => SINGS.has(language);

/** the name the maker is given for the singing: its own, or nothing at all, and then it follows the words themselves */
export const singingName = (language: string, words: string): string =>
  makerSings(language) && !looksAlbanian(words) ? language : "unknown";

/** the studio's language as it is written inside the stored direction */
export const languageInStyle = (style: string): string | null => /(?:vocal language: |sung in )([A-Za-z]+)/i.exec(style)?.[1] ?? null;

/** THE PLAIN CAPTION — used only when the Mirror rests (music/caption.ts writes the real one). The long direction written for
    Lyria, brought down to the musical words this maker reads (under 512 characters). Things to leave out are not passed on:
    naming a sound to such a model invites it. Neither is the visitor's story — this maker reads sound, not meaning. */
export function captionFrom(style: string, turn = ""): string {
  const s = style
    .replace(/Production: a pristine[\s\S]*$/, "")
    .replace(/^PROMPT ONLY — [^.]*\. Description: /, "")
    .replace(/Take the genre, era[\s\S]*?unless the description asks for it\. /, "")
    .replace(/Structure the song the way its genre is normally structured\. /, "")
    .replace(/Use the visitor's words only as the theme[^.]*\. /, "")
    .replace(/One continuous, seamlessly connected piece[^.]*\. /, "")
    .replace(/GENRE — follow it strictly: /, "")
    .replace(/The piece must be unmistakably[^.]*\. /, "")
    .replace(/EXPLICITLY EXCLUDED \(honor absolutely\): [^.;]*[.;]? ?/, "")
    .replace(/(?:Theme from the visitor|Description): [^.]*\.\s*/g, "")
    .replace(/(?:length|tempo|key of|vocal language:|structure:) [^;.]*[;.] ?/g, "")
    .replace(/Sung with original lyrics(?: — vocals: ([^:]+))?: /, (_, v?: string) => (v ? `${v} vocals, ` : ""))
    .replace(/Instrumental — no vocals\./, "instrumental")
    .replace(/\s+/g, " ")
    .trim();
  const tail = `${turn ? ` ${turn}.` : ""} Opens on a distinctive, playful hook. Clean polished studio mix.`;
  const room = 500 - tail.length;
  return `${s.length > room ? s.slice(0, room).replace(/\s+\S*$/, "") : s}${tail}`.trim();
}

/** THE SONG NEEDS ITS ROOM (founder, 2026-12-29): what the visitor chose; otherwise the time the words themselves ask for —
    a verse, a chorus and a bridge crammed into two minutes is what makes a song sound hurried and dull. */
export function secondsFrom(style: string, lyrics = ""): number {
  const chosen = /length (?:about )?(\d+)\+? minute/i.exec(style);
  if (chosen) return Math.min(300, Math.max(30, Number(chosen[1]) * 60));
  const sections = (lyrics.match(/^[ \t]*\[[^\]]+\]/gm) ?? []).length;
  if (sections >= 2) return Math.min(300, Math.max(120, 20 + sections * 26));
  return lyrics.trim() ? 180 : 150;
}

/** what is asked of the maker, or null when this song belongs to Lyria (words it cannot sing, or a sung song without words) */
export function askFrom(song: { style: string; lyrics: string | null; sung: boolean; language: string; turn?: string; caption?: string | null; opening?: string; scenes?: string[] }): SongAsk | null {
  const words = song.lyrics?.trim() ?? "";
  /* only one thing is still beyond it: singing with no words to sing. Everything else it makes, in any language (founder,
     2026-12-29 — before this, an Albanian song walked to Lyria and died there with Google's purse). */
  if (song.sung && !words) return null;
  const bpm = /tempo (\d{2,3}) BPM/i.exec(song.style);
  const key = /key of ([A-G][#b]? (?:major|minor))/.exec(song.style);
  return {
    caption: song.caption?.trim() || captionFrom(song.style, song.turn),
    lyrics: song.sung ? withOpening(words, song.opening ?? "") : "",
    scenes: song.sung ? "" : [`[Intro - ${song.opening || "signature hook"}]`, ...(song.scenes && song.scenes.length >= 3 ? song.scenes : PLAIN_SCENES)].join("\n\n"),
    language: song.sung ? singingName(song.language, words) : "unknown",
    duration: secondsFrom(song.style, song.sung ? words : ""),
    bpm: bpm ? Number(bpm[1]) : null,
    key: key?.[1] ?? "",
  };
}

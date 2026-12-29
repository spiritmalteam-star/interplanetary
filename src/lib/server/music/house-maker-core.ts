/* THE HOUSE'S OWN SONG MAKER — pure rules (founder, 2026-12-29: replace Lyria with the free model on Modal). No network here.
   The maker reads short descriptions, not a producer's letter, and it sings only the languages it was taught; the rest stays with Lyria. */

const SINGS = new Set("ar az bg bn ca cs da de el en es fa fi fr he hi hr ht hu id is it ja ko la lt ms ne nl no pa pl pt ro ru sa sk sr sv sw ta te th tl tr uk ur vi yue zh".split(" "));
const NAMES: Record<string, string> = {
  english: "en", albanian: "sq", italian: "it", spanish: "es", german: "de", french: "fr", greek: "el", turkish: "tr",
  portuguese: "pt", arabic: "ar", hindi: "hi", japanese: "ja", korean: "ko",
};

export interface SongAsk { caption: string; lyrics: string; language: string; duration: number; bpm: number | null; key: string }

/** the language a song is sung in: the one chosen in the studio, else the visitor's own */
export function singingLanguage(chosen: string | null | undefined, visitor: string | null | undefined): string {
  const named = NAMES[(chosen ?? "").trim().toLowerCase()];
  return named ?? ((visitor ?? "en").toLowerCase().split("-")[0] || "en");
}

/** words that are plainly Albanian, whatever language was named: pasted lyrics carry no language of their own */
export const looksAlbanian = (words: string): boolean =>
  (words.toLowerCase().match(/(?<!\p{L})(?:dhe|është|një|për|të|në|unë|nuk|jam|zemra|ime|jeta|dashuri[aë]?)(?!\p{L})/gu) ?? []).length >= 4;

/** Albanian (and any language outside its list) is not among the languages the maker was taught */
export const makerSings = (language: string): boolean => SINGS.has(language);

/** the studio's language as it is written inside the stored direction */
export const languageInStyle = (style: string): string | null => /(?:vocal language: |sung in )([A-Za-z]+)/i.exec(style)?.[1] ?? null;

/** the long direction written for Lyria, brought down to what this maker reads (under 512 characters). Things to leave out are not
    passed on: naming a sound to such a model invites it. */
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
    .replace(/(?:length|tempo|key of|vocal language:|structure:) [^;.]*[;.] ?/g, "")
    .replace(/Sung with original lyrics(?: — vocals: ([^:]+))?: /, (_, v?: string) => (v ? `${v} vocals, ` : ""))
    .replace(/Instrumental — no vocals\./, "instrumental")
    .replace(/\s+/g, " ")
    .trim();
  const tail = `${turn ? ` ${turn}.` : ""} Clean polished studio mix.`;
  const room = 500 - tail.length;
  return `${s.length > room ? s.slice(0, room).replace(/\s+\S*$/, "") : s}${tail}`.trim();
}

/** "length about 3 minutes" → 180; when nothing was chosen, two and a half minutes */
export function secondsFrom(style: string): number {
  const m = /length (?:about )?(\d+)\+? minute/i.exec(style);
  return m ? Math.min(300, Math.max(30, Number(m[1]) * 60)) : 150;
}

/** what is asked of the maker, or null when this song belongs to Lyria (words it cannot sing, or a sung song without words) */
export function askFrom(song: { style: string; lyrics: string | null; sung: boolean; language: string; turn?: string }): SongAsk | null {
  const words = song.lyrics?.trim() ?? "";
  if (song.sung && (!words || !makerSings(song.language) || looksAlbanian(words))) return null;
  const bpm = /tempo (\d{2,3}) BPM/i.exec(song.style);
  const key = /key of ([A-G][#b]? (?:major|minor))/.exec(song.style);
  return {
    caption: captionFrom(song.style, song.turn),
    lyrics: song.sung ? words : "",
    language: song.sung ? song.language : "unknown",
    duration: secondsFrom(song.style),
    bpm: bpm ? Number(bpm[1]) : null,
    key: key?.[1] ?? "",
  };
}

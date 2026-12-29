/* THE VOICE DOES NOT WAIT FOR THE LAST WORD (founder, 2026-12-19) — a pure helper, shared by the hall's voice line and its tests. */

/** ends of whole sentences in `s` (positions after the mark). "3. ", "Dr. " and "A. " end nothing. */
function sentenceEnds(s: string): number[] {
  const ends: number[] = [];
  for (const m of s.matchAll(/[.!?…]+["'”’»)*_]*(?=\s)|[。！？]+|\n\s*\n/g)) {
    const at = m.index ?? 0;
    if (m[0][0] === "." && /(?:^|[\s(])(?:\p{L}|\d{1,3}|Dr|Mr|Mrs|Ms|St|vs|etc)$/u.test(s.slice(0, at))) continue;
    ends.push(at + m[0].length);
  }
  return ends;
}

/** the next piece of a still-growing reply that is ready to be read aloud, or null to wait for more words.
    THE VOICE STARTS WITH THE WORDS (founder, 2026-12-29: "same time as chat reveal"): the first piece is the first whole sentence, so the
    voice is made while the rest is still being written; the later ones are longer runs of whole sentences, so it flows. */
export function nextVoicePiece(text: string, taken: number, done: boolean): { piece: string; upTo: number } | null {
  const rest = text.slice(taken);
  if (!rest.trim()) return null;
  const first = taken === 0;
  /* writing without spaces carries as much in far fewer signs */
  const dense = /[\u3040-\u30ff\u4e00-\u9fff]/.test(rest.slice(0, 80)) ? 0.4 : 1;
  const min = (first ? 24 : taken < 120 ? 60 : taken < 400 ? 160 : taken < 1000 ? 320 : 640) * dense;
  if (done && rest.trim().length <= (first ? 160 : 900) * dense) return { piece: rest.trim(), upTo: text.length };
  const ends = sentenceEnds(rest).filter((e) => rest.slice(0, e).trim().length >= min);
  /* the first sentence alone; afterwards as many whole sentences as are ready, up to a comfortable breath */
  let end = first ? ends[0] : ends.filter((e) => e <= 900).at(-1) ?? ends[0];
  /* a very long opening sentence is begun at a comma */
  if (first && (end === undefined || end > 220 * dense) && rest.length > 150 * dense) {
    const comma = [...rest.slice(0, 220).matchAll(/[,;:—](?=\s)|[，、；：]/g)].map((m) => (m.index ?? 0) + 1).filter((e) => e >= 60 * dense).at(0);
    end = comma ?? end;
  }
  if (end !== undefined) return { piece: rest.slice(0, end).trim(), upTo: taken + end };
  return done ? { piece: rest.trim(), upTo: text.length } : null;
}

export type Line = "veiled" | "requesting" | "listening" | "speaking-user" | "muted" | "reflecting" | "speaking" | "error";
type Rec = { start(): void; stop(): void; abort(): void; lang: string; continuous: boolean; interimResults: boolean; onresult: ((e: unknown) => void) | null; onerror: ((e: unknown) => void) | null; onend: (() => void) | null };
type RecCtor = new () => Rec;

const LANG: Record<string, string> = { en: "en-US", sq: "sq-AL", es: "es-ES", fr: "fr-FR", de: "de-DE", it: "it-IT", pt: "pt-PT", ru: "ru-RU", ja: "ja-JP", zh: "zh-CN", ko: "ko-KR", ar: "ar-SA", hi: "hi-IN", tr: "tr-TR" };

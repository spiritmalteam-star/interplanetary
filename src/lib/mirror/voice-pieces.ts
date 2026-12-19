/* THE VOICE DOES NOT WAIT FOR THE LAST WORD (founder, 2026-12-19) — a pure helper, shared by the hall's voice line and its tests. */

/** the next piece of a still-growing reply that is ready to be read aloud, or null to wait for more words.
    A piece ends at a paragraph break (the first one early, so the voice starts soon); a long paragraph is cut at its last
    sentence end; when the reply is finished, everything left is taken. */
export function nextVoicePiece(text: string, taken: number, done: boolean): { piece: string; upTo: number } | null {
  const rest = text.slice(taken);
  if (!rest.trim()) return null;
  if (done) return { piece: rest.trim(), upTo: text.length };
  const min = taken === 0 ? 80 : 320;
  const br = rest.lastIndexOf("\n\n");
  if (br >= min) return { piece: rest.slice(0, br).trim(), upTo: taken + br + 2 };
  if (rest.length >= 900) {
    const m = rest.slice(0, 1600).match(/^[\s\S]*[.!?。！？](?=\s)/);
    if (m && m[0].length >= min) return { piece: m[0].trim(), upTo: taken + m[0].length };
  }
  return null;
}

export type Line = "veiled" | "requesting" | "listening" | "speaking-user" | "muted" | "reflecting" | "speaking" | "error";
type Rec = { start(): void; stop(): void; abort(): void; lang: string; continuous: boolean; interimResults: boolean; onresult: ((e: unknown) => void) | null; onerror: ((e: unknown) => void) | null; onend: (() => void) | null };
type RecCtor = new () => Rec;

const LANG: Record<string, string> = { en: "en-US", sq: "sq-AL", es: "es-ES", fr: "fr-FR", de: "de-DE", it: "it-IT", pt: "pt-PT", ru: "ru-RU", ja: "ja-JP", zh: "zh-CN", ko: "ko-KR", ar: "ar-SA", hi: "hi-IN", tr: "tr-TR" };

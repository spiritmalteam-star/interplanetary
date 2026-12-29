/* Which of an arriving answer's words are still being unveiled (Channeling.tsx, StreamText). Pure, so it can be tested. */

export interface Arriving {
  text: string;
  /** where each of the newest arrivals begins; everything before the first one has settled */
  bursts: number[];
}

/** letters that may still be unveiling at once: about the last second of a quick answer */
export const LIVE_LETTERS = 320;

export function burstsAfter(before: Arriving | null, text: string): Arriving {
  if (!before) return { text, bursts: text.length <= LIVE_LETTERS ? [0] : [] };
  if (text === before.text) return before;
  /* the words were rewritten, not continued: show them plainly */
  if (!text.startsWith(before.text)) return { text, bursts: [] };
  const from = before.text.length;
  /* a whole page landing at once is not dealt out word by word */
  const next = text.length - from > LIVE_LETTERS ? [] : [...before.bursts, from];
  return { text, bursts: next.filter((b) => text.length - b <= LIVE_LETTERS) };
}

/** the words with the space that follows each, nothing lost */
export const wordsOf = (s: string): string[] => s.match(/\s*\S+\s*/g) ?? (s ? [s] : []);

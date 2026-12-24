/**
 * THE NOTES ARE NEVER SPOKEN (founder, 2026-12-16 and again 2026-12-24: the narrator read its own directions aloud).
 * Google's 3.8 voices speak EVERYTHING in `text`, word for word, so nothing but the listener's words may ever stand there: no
 * profile, no notes, no "say this warmly". The delivery travels in its own field (speechMetadata.style). The older voices do not
 * know that field, so they receive the words alone.
 */
export function googleTtsPart(model: string, style: string, text: string): { text: string; speechMetadata?: { style: string } } {
  /* <tags> and |pipes| are commands to the 3.8 voices, not words */
  const words = text.replace(/[<>|]/g, " ").replace(/[^\S\n]+/g, " ").trim();
  return /gemini-3\.8/.test(model) && style ? { text: words, speechMetadata: { style } } : { text: words };
}

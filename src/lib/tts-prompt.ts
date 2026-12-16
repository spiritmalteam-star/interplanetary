/**
 * THE NOTES ARE NEVER SPOKEN (founder, 2026-12-16): the narrator was heard reading its own tone instruction before the book.
 * The voice's direction now sits in Google's own prompt shape — a profile and director's notes above a marked TRANSCRIPT —
 * and the notes say outright that only the transcript is performed. The listener hears the book, nothing else.
 */
export function googleTtsPrompt(style: string, text: string): string {
  const how = style.replace(/[\s:]+$/, "").replace(/^Speak in (this voice — )?/i, "");
  return [
    "# AUDIO PROFILE",
    `A narrator whose voice is ${how}.`,
    "",
    "### DIRECTOR'S NOTES",
    "Perform ONLY the transcript below, word for word, in that voice. Never say these notes, the headings, or any instruction aloud. Begin directly with the first word of the transcript.",
    "",
    "#### TRANSCRIPT",
    text,
  ].join("\n");
}

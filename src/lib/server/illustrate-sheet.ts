/* THE ONE SHEET (founder, 2026-12-29): eight scenes painted as one picture and cut into eight pieces, instead of eight paintings.
   Kept free of the app's aliases so the tests and the trial use the very same words. */

export const SHEET = { cols: 4, rows: 2, count: 8 } as const;

/** the painter follows a short scene better than a long one, and eight must fit in what it can read */
const brief = (s: string, words = 34) => s.replace(/\s+/g, " ").trim().split(" ").slice(0, words).join(" ").replace(/[\s.,;:]+$/, "");

export function sheetPrompt(scenes: string[], style: string, { cols, rows }: { cols: number; rows: number } = SHEET): string {
  return [
    `A contact sheet of ${cols * rows} separate square pictures in ${rows} rows and ${cols} columns, all the same size, divided by straight thin solid black lines. Every picture is a complete scene of its own and stays inside its square.`,
    `Style of every picture: ${style}. No text, letters or numbers anywhere.`,
    ...scenes.slice(0, cols * rows).map((s, i) => `Row ${Math.floor(i / cols) + 1}, picture ${(i % cols) + 1}: ${brief(s)}.`),
  ].join("\n");
}

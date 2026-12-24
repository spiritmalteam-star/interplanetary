/* THE STUDIO'S MINI-BOOK (founder, 2026-12-24) — a short book the founders weave through the Studio to turn into an audiobook film.
   The Book itself writes it (/api/dream-book, the same loom and laws); only the measure differs: 15–20 minutes of reading instead
   of a hundred pages. It is kept in a private ProcessJob row (kind "studio-book") and never reaches a shelf, a library or a hall.
   Pure and alias-free, so the tests run it as it is. */

export const STUDIO_BOOK_KIND = "studio-book";
/** words the Reader speaks in a minute at the book's pace */
export const READER_WPM = 145;
/** the "timeless" and "young" page of the loom (book-layout storyWordsPerPage) */
export const PAGE_WORDS = 170;

export interface MiniPage {
  n: number;
  chapter?: string;
  paragraphs: string[];
}
export interface MiniBook {
  title: string;
  subtitle: string;
  config: Record<string, unknown>;
  language: string;
  totalPages: number;
  pages: MiniPage[];
  threads: string;
  ledger: unknown;
  ended: boolean;
}

/** how many pages carry this many minutes (always even: the loom closes on a pair) */
export function pagesForMinutes(minutes: unknown): number {
  const m = Math.min(20, Math.max(3, Number(minutes) || 17));
  return Math.max(6, Math.round((m * READER_WPM) / PAGE_WORDS / 2) * 2);
}

/** the loom's next stride, or null when the book is whole */
export function nextStride(book: Pick<MiniBook, "pages" | "totalPages" | "ended">): { phase: "next" | "close"; pageNumber: number; span: number } | null {
  const done = book.pages.length;
  /* a book closed with a page missing is not whole: the last one is still to be written */
  if (book.ended && done >= book.totalPages) return null;
  const left = book.totalPages - done;
  if (left <= 2) return { phase: "close", pageNumber: done + 1, span: left === 1 ? 1 : 2 };
  /* two at a time: each pair gets the Mirror's whole attention and its second look (founder, 2026-12-24) */
  return { phase: "next", pageNumber: done + 1, span: done % 2 ? 1 : 2 };
}

/** the measure, spoken to the loom as the founder's own wish */
export function measureWish(pages: number, wishes: string): string {
  return [
    wishes.trim(),
    `This is a short book to be read aloud: exactly ${pages} pages, about ${PAGE_WORDS} words on each page, one complete story with a true ending on page ${pages}. Give every page one clear scene that can be seen.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** a page exactly as the narrator reads it */
export function spokenPage(p: MiniPage): string {
  return [p.chapter ? `${p.chapter.replace(/[\s.:]+$/, "")}.` : "", ...p.paragraphs].filter(Boolean).join("\n\n");
}

/** a text in pieces of at most `max` letters, cut only at sentence ends (a longer sentence stays whole up to a hard cut) */
export function readingPieces(text: string, max = 900): string[] {
  const out: string[] = [];
  let cur = "";
  for (const s of text.replace(/\s+/g, " ").trim().match(/[^.!?…]+[.!?…]*["'”’)\]]*\s*/gu) ?? []) {
    if (cur && (cur + s).trim().length > max) {
      out.push(cur.trim());
      cur = "";
    }
    cur += s;
    while (cur.length > max) {
      const at = cur.lastIndexOf(" ", max);
      const cut = at > max / 2 ? at : max;
      out.push(cur.slice(0, cut).trim());
      cur = cur.slice(cut);
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

const PAINT_STYLE: Record<string, string> = {
  photo: "cinematic photograph of a real, tangible world: natural light, true textures, shallow depth of field, rich film colour. Not a cartoon, not a 3D render",
  storybook: "storybook illustration, rich painterly detail, warm cinematic light",
};

/** one full-size scene of a book; the cast's own descriptions ride with every picture so the faces hold */
export function scenePrompt(a: { scene: string; style?: string; cast?: string[]; vertical?: boolean }): string {
  return [
    `Paint ONE single full-frame ${a.vertical ? "vertical" : "widescreen"} picture: ${a.scene}`,
    `Style: ${PAINT_STYLE[a.style ?? "photo"] ?? PAINT_STYLE.photo}.`,
    a.cast?.length ? `The figures of this story always look exactly like this (show only the ones the scene names):\n- ${a.cast.join("\n- ")}` : "",
    "No text anywhere: no letters, words, numbers, captions, signatures, watermarks or logos. No borders, no panels. No real or famous people, no known characters.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

/* ------------------------------------------------------------------ */
/*  HYPERX RESEARCH — the pure rules (unit-tested).                    */
/*  A research document of 5–20 A4 pages: about 410 words to a page,   */
/*  laid out as numbered sections planned first (an outline), then     */
/*  written in parallel. Visuals only when the visitor asks for them.  */
/* ------------------------------------------------------------------ */

export const MIN_PAGES = 5;
export const MAX_PAGES = 20;
export const WORDS_PER_PAGE = 410; // measured on the press's own A4 layout (10.8 pt serif)

export interface ResearchInput {
  topic: string;
  /** what the visitor already explored in HyperX (optional context, never required) */
  context: string;
  language: string;
  pages: number;
  visuals: boolean;
}

export interface OutlineSection { heading: string; focus: string }
export interface Outline { title: string; subtitle: string; abstract: string; sections: OutlineSection[] }

export const clampPages = (n: unknown) => Math.max(MIN_PAGES, Math.min(MAX_PAGES, Math.round(Number(n) || 10)));

/** how many sections, and how many words each, for a page count (cover, contents, figures and the closing notes take ~3 pages) */
export function planSections(pagesRaw: unknown): { pages: number; sections: number; wordsPerSection: number; figures: number } {
  const pages = clampPages(pagesRaw);
  const sections = Math.max(4, Math.min(14, Math.round(pages * 0.7)));
  const bodyWords = Math.max(1100, Math.round((pages - 3) * WORDS_PER_PAGE));
  const wordsPerSection = Math.round(bodyWords / sections);
  const figures = Math.max(2, Math.min(6, Math.round(pages / 4)));
  return { pages, sections, wordsPerSection, figures };
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max) : "");

/** read the outline the writer returned (strict JSON, possibly fenced); null when it is not usable */
export function parseOutline(raw: string, wanted: number): Outline | null {
  let t = (raw ?? "").trim();
  const fenced = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) t = fenced[1].trim();
  const a = t.indexOf("{");
  const b = t.lastIndexOf("}");
  if (a === -1 || b <= a) return null;
  let j: Record<string, unknown>;
  try {
    j = JSON.parse(t.slice(a, b + 1));
  } catch {
    return null;
  }
  const sections = (Array.isArray(j.sections) ? j.sections : [])
    .map((s) => ({ heading: str((s as Record<string, unknown>)?.heading, 120), focus: str((s as Record<string, unknown>)?.focus, 600) }))
    .filter((s) => s.heading && s.focus)
    .slice(0, wanted);
  const title = str(j.title, 140);
  if (!title || sections.length < Math.min(3, wanted)) return null;
  return { title, subtitle: str(j.subtitle, 200), abstract: str(j.abstract, 2400), sections };
}

/** a section's body: plain paragraphs; sub-headings written as "### …" lines are kept as sub-headings */
export function cleanBody(raw: string): string {
  let t = (raw ?? "").trim();
  const fenced = t.match(/^```(?:\w+)?\s*([\s\S]*?)```$/);
  if (fenced) t = fenced[1].trim();
  return t
    .replace(/\r/g, "")
    .replace(/^#{1,2}\s+.*$/m, "") // a repeated section title at the top is dropped (the document numbers its own)
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/(^|\s)\*(.+?)\*(?=\s|$)/g, "$1$2")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** a file name a person can keep: letters, digits, spaces, dots, underscores and hyphens only */
export function researchFilename(title: string): string {
  const base = (title || "HyperX Research").normalize("NFC").replace(/[^\p{L}\p{N} ._-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "HyperX Research";
  return `${base} - HyperX Research.pdf`;
}

/** the document's own small words, in the visitor's language where the house has them (English otherwise) */
export const RESEARCH_LABELS: Record<string, { kicker: string; contents: string; abstract: string; area: string; figure: string; method: string }> = {
  en: { kicker: "HYPERX RESEARCH", contents: "Contents", abstract: "Abstract", area: "Area of research", figure: "Figure", method: "How this research was made" },
  sq: { kicker: "KËRKIM HYPERX", contents: "Përmbajtja", abstract: "Përmbledhje", area: "Fusha e kërkimit", figure: "Figura", method: "Si u bë ky kërkim" },
  it: { kicker: "RICERCA HYPERX", contents: "Indice", abstract: "Sintesi", area: "Area di ricerca", figure: "Figura", method: "Come è stata realizzata questa ricerca" },
  de: { kicker: "HYPERX-FORSCHUNG", contents: "Inhalt", abstract: "Zusammenfassung", area: "Forschungsgebiet", figure: "Abbildung", method: "Wie diese Forschung entstand" },
  fr: { kicker: "RECHERCHE HYPERX", contents: "Sommaire", abstract: "Résumé", area: "Domaine de recherche", figure: "Figure", method: "Comment cette recherche a été réalisée" },
  es: { kicker: "INVESTIGACIÓN HYPERX", contents: "Índice", abstract: "Resumen", area: "Área de investigación", figure: "Figura", method: "Cómo se hizo esta investigación" },
};
export const labelsFor = (lang: string) => RESEARCH_LABELS[lang] ?? RESEARCH_LABELS.en;

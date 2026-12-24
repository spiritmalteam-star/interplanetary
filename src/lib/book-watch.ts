/* THE GUARDIAN IN THE VISITOR'S BOOK (founder, 2026-12-24) — the hall's Book writes in a conversation, two pages at a time. Its pages
   are gathered from that conversation alone, read by the Invisible Guardian in code (no model call, nothing kept), and what has become
   habit is told to the Mirror in one quiet note. Pure and alias-free. */
import { guardianNote, joinFindings, observe } from "./creation-guardian.ts";

const PAGE_LINE = /^[ \t]*[—–-]{1,2}\s*\p{L}+\s+\d+\s*[—–-]{1,2}[ \t]*$/gmu;

/** the pages already written in this conversation, oldest first (plain text, bounded) */
export function bookPagesFrom(history: unknown): string[] {
  if (!Array.isArray(history)) return [];
  const out: string[] = [];
  for (const h of history.slice(-40)) {
    const t = h as { role?: unknown; content?: unknown } | null;
    if (t?.role !== "assistant" || typeof t.content !== "string") continue;
    const text = t.content.slice(0, 20_000);
    if (text.search(PAGE_LINE) < 0) continue; // an answer about the book, not its pages
    out.push(...text.split(PAGE_LINE).map((p) => p.trim()).filter((p) => p.length > 80));
  }
  return out;
}

/** a book's own turn, handed back: the newest whole, an older one by its opening and its close */
export function bookTurn(text: string, newest: boolean): string {
  const max = newest ? 9000 : 2400;
  if (text.length <= max) return text;
  return newest ? `[…]\n${text.slice(-max)}` : `${text.slice(0, 700)}\n[…]\n${text.slice(-1700)}`;
}

/** the note that rides with the next pages; empty when nothing has become habit */
export function watchBook(pages: string[], message: string): string {
  if (pages.length < 2) return "";
  const note = guardianNote({ words: 0, loopRate: 0, novelty: 1, findings: joinFindings(observe({ pages, protectedTerms: [message.slice(0, 1200)] }).findings, []) });
  return note ? `\n\n${note}` : "";
}

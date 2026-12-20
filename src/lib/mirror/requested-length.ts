/* THE VISITOR'S LENGTH IS LAW (founder, 2026-12-20: "when we ask specifically for the length of the answer, make it possible —
   e.g. an 800-word speech"). Reads an explicit length from the visitor's own words — words, pages, minutes of speech — in the
   house languages, and turns it into the reminder that rides on the ask and the room (max_tokens) the answer needs.
   Pure: shared by the main Mirror's transmission route, the scopes' route and the tests. */

export type RequestedLength = { words: number; said: string };

const WORD_UNITS =
  "words?|word|fjal[eë]|fjal[eë]sh|palabras?|mots?|w[öo]rter|wort|parole|parola|palavras?|woorden|woord|kelime|λέξεις|λέξη|слов[а]?|слово|كلمة|كلمات|शब्द|字|词|個字|个字";
const PAGE_UNITS = "pages?|faqe|p[áa]ginas?|seiten?|pagine|pagina|страниц[аы]?|صفحات|صفحة|पृष्ठ|页|頁|sayfa";
const MINUTE_UNITS = "minutes?|mins?|minuta|minutos?|minuten?|minuti|минут[ыа]?|دقائق|دقيقة|मिनट|分钟|分鐘|dakika";

const NUM = "(\\d{1,2}[.,]?\\d{3}|\\d{1,5})";
const WORDS_RE = new RegExp(`${NUM}\\s*(?:-|–|\\s)?\\s*(?:${WORD_UNITS})(?![\\p{L}])`, "iu");
const PAGES_RE = new RegExp(`${NUM}\\s*(?:-|–|\\s)?\\s*(?:${PAGE_UNITS})(?![\\p{L}])`, "iu");
const MINUTES_RE = new RegExp(`${NUM}\\s*(?:-|–|\\s)?\\s*(?:${MINUTE_UNITS})(?![\\p{L}])`, "iu");
/* "minutes" means length only when it is about something to be spoken or read */
const SPOKEN = /speech|talk|toast|sermon|lecture|presentation|reading|script|monologue|fjalim|ligj[eë]rat|discurso|discours|rede|discorso|toespraak|konuşma|речь|خطاب|भाषण|演讲|演講/iu;

const MAX_WORDS = 4000;

export function requestedLength(input: string): RequestedLength | null {
  const text = String(input ?? "").slice(0, 2000);
  const num = (s: string) => Number(s.replace(/[.,]/g, ""));
  const w = text.match(WORDS_RE);
  if (w) {
    const n = num(w[1]);
    if (n >= 30) return { words: Math.min(MAX_WORDS, n), said: w[0].trim() };
  }
  const p = text.match(PAGES_RE);
  if (p) {
    const n = num(p[1]);
    if (n >= 1 && n <= 12) return { words: Math.min(MAX_WORDS, n * 450), said: p[0].trim() };
  }
  const m = text.match(MINUTES_RE);
  if (m && SPOKEN.test(text)) {
    const n = num(m[1]);
    if (n >= 1 && n <= 30) return { words: Math.min(MAX_WORDS, n * 140), said: m[0].trim() };
  }
  return null;
}

/** the room an answer of this length needs (tokens) — Shqip and the non-Latin scripts take more tokens per word */
export function tokensForLength(len: RequestedLength, floor: number): number {
  return Math.max(floor, Math.min(8192, Math.round(len.words * 2.1) + 400));
}

/** the reminder that rides on the visitor's ask: the most recent instruction is the one a model keeps */
export function lengthReminder(len: RequestedLength): string {
  const low = Math.round(len.words * 0.92);
  const high = Math.round(len.words * 1.08);
  return `(THE VISITOR ASKED FOR THIS LENGTH — "${len.said}": write about ${len.words} words, between ${low} and ${high}, complete from its first line to a real ending. This length overrides every other length or shape rule; never stop early, never summarise instead, never ask whether to continue.)`;
}

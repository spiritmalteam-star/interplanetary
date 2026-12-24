/* ------------------------------------------------------------------ */
/*  FOLD AND UNFOLD, AND THE INNER THREAD (founder, 2026-12-24:         */
/*  "a compression and decompression smart intelligence that links with */
/*  that of the Mirror, and an inner dimensional intelligence thread"). */
/*                                                                      */
/*  THE FOLD. A stride used to see only the two pages before it. Now    */
/*  the whole book rides along, folded: from every older page the one   */
/*  or two sentences that carry the most (the first sight of a thing,   */
/*  a name, a deed that later pages lean on), in the book's own words.  */
/*                                                                      */
/*  THE SEEDS. What the Mirror plants it writes into its own ledger;    */
/*  when the time comes the exact sentence that planted it is unfolded  */
/*  again, so the return can answer it. The close may only use what     */
/*  the reader has already met.                                         */
/*                                                                      */
/*  THE INNER THREAD. Beneath the plot runs a second story: what the    */
/*  hero wrongly believes, what they need, and the outer sign that      */
/*  moves with it. The Mirror decides it; it is lived, never named.     */
/*                                                                      */
/*  One author still: nothing here writes a word of the book.           */
/*  Pure, no I/O, no model call.                                        */
/* ------------------------------------------------------------------ */

export interface Seed {
  /** the thing, person, promise or oddity */
  thing: string;
  /** the page that planted it */
  page?: number;
  /** what it quietly promises */
  holds?: string;
  /** true once it has come back and mattered */
  returned?: boolean;
}

export interface InnerThread {
  /** something untrue the hero believes about themself or the world */
  belief?: string;
  /** what would set them free, and they do not know it */
  need?: string;
  /** the outer thing whose changes show the inner one */
  sign?: string;
  /** what each stride moved inside, oldest first */
  turns?: string[];
}

const clean = (v: unknown, max: number): string | undefined => (typeof v === "string" && v.trim() ? v.replace(/\s+/g, " ").trim().slice(0, max) : undefined);
const toks = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];
const root = (w: string) => (w.length > 4 ? w.replace(/(?:'s|es|s)$/, "") : w);
const keyOf = (s: string) => toks(s).filter((w) => !/^(the|an?|his|her|their|old|little|small)$/.test(w)).map(root).join(" ");

/* ------------------------------ seeds ------------------------------ */

/** "empty chair — p.2 — waiting — someone is missed" */
function seedLine(line: string): Record<string, unknown> {
  const [thing, ...rest] = line.split(/\s+[—–-]\s+/);
  const out: Record<string, unknown> = { thing };
  const holds: string[] = [];
  for (const r of rest) {
    const page = r.match(/^(?:p\.?|page)\s*(\d+)$/i);
    if (page) out.page = Number(page[1]);
    else if (/^returned\b/i.test(r)) out.returned = true;
    else if (!/^waiting\b/i.test(r)) holds.push(r);
  }
  if (holds.length) out.holds = holds.join(", ");
  return out;
}

/** plain lines from the Mirror, or the shape the room already keeps */
export function parseSeeds(raw: unknown): Seed[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: Seed[] = [];
  for (const item of raw.slice(0, 24)) {
    const r = typeof item === "string" ? seedLine(item) : item;
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const thing = clean(o.thing, 80);
    if (!thing) continue;
    const page = Math.floor(Number(o.page));
    const holds = clean(o.holds, 160);
    out.push({ thing, ...(page > 0 && page < 1000 ? { page } : {}), ...(holds ? { holds } : {}), ...(o.returned === true ? { returned: true } : {}) });
  }
  return out.length ? out : undefined;
}

/** a seed is never lost to a quieter reply, keeps the page that planted it, and once returned stays returned */
export function mergeSeeds(base?: Seed[], fresh?: Seed[]): Seed[] | undefined {
  if (!base?.length) return fresh;
  if (!fresh?.length) return base;
  const m = new Map(base.map((s) => [keyOf(s.thing), s]));
  for (const f of fresh) {
    const k = keyOf(f.thing);
    const b = m.get(k);
    m.set(k, b ? { ...f, ...b, ...(b.returned || f.returned ? { returned: true } : {}) } : f);
  }
  const all = [...m.values()];
  /* full: the ones already returned rest first */
  while (all.length > 16) {
    const i = all.findIndex((s) => s.returned);
    all.splice(i < 0 ? all.length - 1 : i, 1);
  }
  return all;
}

/* --------------------------- inner thread -------------------------- */

export function parseInner(raw: unknown): InnerThread | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  let o = raw as Record<string, unknown>;
  if (Array.isArray(raw)) {
    const said: Record<string, unknown> & { turns: string[] } = { turns: [] };
    for (const l of raw) {
      const m = typeof l === "string" ? l.match(/^\s*(belief|need|sign|turn)s?\s*[:—–-]\s*([\s\S]+)$/i) : null;
      if (!m) continue;
      const k = m[1].toLowerCase();
      if (k === "turn") said.turns.push(m[2]);
      else said[k] = m[2];
    }
    o = said;
  }
  const turns = Array.isArray(o.turns) ? o.turns.map((t) => clean(t, 160)).filter((t): t is string => !!t).slice(-10) : [];
  const out: InnerThread = {};
  const belief = clean(o.belief, 200), need = clean(o.need, 200), sign = clean(o.sign, 160);
  if (belief) out.belief = belief;
  if (need) out.need = need;
  if (sign) out.sign = sign;
  if (turns.length) out.turns = turns;
  return Object.keys(out).length ? out : undefined;
}

/** belief, need and sign are chosen once; the turns gather */
export function mergeInner(base?: InnerThread, fresh?: InnerThread): InnerThread | undefined {
  if (!base || !fresh) return base ?? fresh;
  const turns = [...new Set([...(base.turns ?? []), ...(fresh.turns ?? [])])].slice(-10);
  return { ...fresh, ...base, ...(turns.length ? { turns } : {}) };
}

export const INNER_LAW = "It is LIVED, never named: no line on the page explains it, no one says what they learned. It shows only in what someone does, avoids, hides or lets go of, and in what happens to the sign.";

export const FOLD_AT_BIRTH = `THE INNER THREAD AND THE SEEDS (yours alone, written into the ledger, never printed):
- "ledger.inner": beneath the plot runs a second story. The BELIEF: something untrue the hero holds about themself or the world, that makes them act as they do. The NEED: what would set them free, and they do not know it (it is never the same as what they want). The SIGN: one outer thing whose changes show the inner one. TURNS: one short line for what these pages moved inside. For the very young it is as simple as “thinks being small means being no use”. ${INNER_LAW}
- "ledger.seeds": three to five things these first pages plant on purpose (an object, a habit, a remark, an empty place), each with its page and what it quietly promises. Plant them lightly, inside an action, so the reader sees them and suspects nothing. Whatever will save, surprise or move the reader at the end is planted NOW or soon.`;

/** where the inner story should be: a nudge, not a formula */
export function innerStage(progress: number, closing = false): string {
  if (closing) return "the hero ACTS against the old belief, without a word about it, and that act is what settles the outer trouble; the sign shows it";
  if (progress < 0.3) return "the belief looks true and works: it makes the hero do what they do";
  if (progress < 0.55) return "the belief begins to cost: it is the reason the easy way fails";
  if (progress < 0.8) return "something happens that the belief cannot explain; the hero looks away, or fights it";
  return "the old belief and the need stand face to face in one choice";
}

/* ------------------------------ the fold --------------------------- */

const sentences = (page: string): string[] =>
  (page.replace(/\s+/g, " ").match(/[^.!?…]+[.!?…]+["'”’»)]*|[^.!?…]+$/gu) ?? []).map((s) => s.trim()).filter((s) => s.length >= 25);

const cut = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, s.lastIndexOf(" ", max) > max / 2 ? s.lastIndexOf(" ", max) : max)}…`);

/** The older pages, each in its one or two weightiest sentences, in the book's own words. Any language. The newest `recent` pages are
    left out: they ride along whole. */
export function foldPages(pages: readonly string[], o: { recent?: number; budget?: number; weigh?: readonly string[] } = {}): { page: number; lines: string[] }[] {
  const older = pages.slice(0, Math.max(0, pages.length - (o.recent ?? 2)));
  if (!older.length) return [];
  const budget = o.budget ?? 3600;
  const heavy = new Set((o.weigh ?? []).flatMap((w) => keyOf(w).split(" ")).filter((w) => w.length > 2));
  /* on how many pages a word lives, and where it was first seen */
  const on = new Map<string, number>();
  const first = new Map<string, number>();
  pages.forEach((p, i) => {
    for (const w of new Set(toks(p).map(root))) {
      if (w.length < 4) continue;
      on.set(w, (on.get(w) ?? 0) + 1);
      if (!first.has(w)) first.set(w, i);
    }
  });
  const common = Math.max(3, pages.length * 0.6);
  const scored = older.map((p, i) => {
    const list = sentences(p).map((s, at) => {
      let score = 0;
      for (const w of new Set(toks(s).map(root))) {
        const n = on.get(w) ?? 0;
        if (heavy.has(w)) score += first.get(w) === i ? 4 : 2;
        else if (n >= 2 && n < common) score += first.get(w) === i ? 1.6 : 0.8; // a thread later pages pick up
        else if (n === 1) score += 0.25;
      }
      return { s, at, score: score / Math.sqrt(Math.max(8, toks(s).length)) };
    });
    return list.sort((a, b) => b.score - a.score || a.at - b.at);
  });
  const take = scored.map(() => 0);
  let used = 0;
  /* every page keeps one sentence before any page keeps two; when even that is too much, the birth and the newest are kept and the middle thins */
  const every = scored.map((_, i) => i);
  const fair = [...every.filter((i) => i < 4), ...every.filter((i) => i >= 4).reverse()];
  for (let round = 0; round < 2; round++)
    for (const i of fair) {
      const s = scored[i][round];
      if (!s) continue;
      const cost = Math.min(s.s.length, 240) + 8;
      if (used + cost > budget) continue;
      used += cost;
      take[i] = round + 1;
    }
  return scored
    .map((list, i) => ({ page: i + 1, lines: list.slice(0, take[i]).sort((a, b) => a.at - b.at).map((x) => cut(x.s, 240)) }))
    .filter((f) => f.lines.length > 0);
}

/** the very sentence in which a thing first came onto the page */
export function unfold(thing: string, pages: readonly string[]): { page: number; line: string } | null {
  const want = keyOf(thing.split(/\s[—–-]\s|[:,(]/)[0]).split(" ").filter((w) => w.length > 2);
  if (!want.length) return null;
  for (const need of [want.length, Math.ceil(want.length / 2)])
    for (let i = 0; i < pages.length; i++)
      for (const s of sentences(pages[i])) {
        const has = new Set(toks(s).map(root));
        if (want.filter((w) => has.has(w)).length >= need) return { page: i + 1, line: cut(s, 240) };
      }
  return null;
}

export interface FoldAt {
  page: number;
  total: number;
  closing?: boolean;
}

/** Handed back with every stride: the book folded, what is still waiting, and the thread beneath. */
export function foldBlock(pages: readonly string[], ledger: { seeds?: Seed[]; inner?: InnerThread; objects?: string[]; characters?: string[] } | null | undefined, at: FoldAt): string {
  const out: string[] = [];
  const seeds = ledger?.seeds ?? [];
  const folded = foldPages(pages, { weigh: [...seeds.map((s) => s.thing), ...(ledger?.objects ?? []).map((x) => x.split(/\s[—–-]\s/)[0])] });
  if (folded.length)
    out.push(`- THE BOOK SO FAR, FOLDED (your own sentences from the older pages; remember by them, never repeat them):\n${folded.map((f) => `  p.${f.page}: ${f.lines.join(" / ")}`).join("\n")}`);
  const progress = at.closing ? 1 : at.total > 0 ? at.page / at.total : 0;
  const open = seeds.filter((s) => !s.returned);
  if (open.length) {
    const lines = open.slice(0, 8).map((s) => {
      const u = progress >= 0.4 ? unfold(s.thing, pages) : null;
      return `  • ${s.thing}${s.holds ? ` (${s.holds})` : ""}${u ? `; planted on p.${u.page}: “${u.line}”` : ""}`;
    });
    out.push(
      `- SEEDS STILL WAITING:\n${lines.join("\n")}\n  ${
        progress < 0.4
          ? "Let them rest in the reader's mind. If the end will need something that is not here yet, plant it on these pages, lightly."
          : at.closing
            ? "This is the harvest: the one or two that matter most come back now, changed, answering the sentence that planted them."
            : "Let one come back now and change what happens; mark it returned."
      }`
    );
  }
  if (progress >= 0.6 && pages.length)
    out.push("- NOTHING ARRIVES TO SAVE THE DAY: what solves, surprises or comforts from here on is something the reader has already met on an earlier page. No new object, person, power or past event is brought in to finish the story.");
  const inner = ledger?.inner;
  if (inner && (inner.belief || inner.need))
    out.push(
      [
        "- THE INNER THREAD (your own, never printed):",
        inner.belief ? `  BELIEVES: ${inner.belief}` : "",
        inner.need ? `  NEEDS, WITHOUT KNOWING IT: ${inner.need}` : "",
        inner.sign ? `  THE SIGN: ${inner.sign}` : "",
        inner.turns?.length ? `  MOVED SO FAR: ${inner.turns.slice(-5).join(" → ")}` : "",
        `  WHERE IT STANDS NOW: ${innerStage(progress, at.closing)}.`,
        `  ${INNER_LAW}`,
      ]
        .filter(Boolean)
        .join("\n")
    );
  return out.join("\n");
}

/** the visitors' Book keeps no ledger: its older pages are folded out of the conversation, and the inner thread is asked for in words */
export function foldNote(pages: readonly string[]): string {
  const folded = foldPages(pages, { budget: 3000 });
  if (!folded.length) return "";
  return `\n\nTHE BOOK SO FAR, FOLDED (your own sentences from the older pages; remember by them, never repeat them):\n${folded.map((f) => `p.${f.page}: ${f.lines.join(" / ")}`).join("\n")}\nWhat you planted there is yours to bring back, changed. When the end comes near, use only what the reader has already met.`;
}

/* ------------------------- the last look --------------------------- */

const LESSON = [
  /\beven the (?:most|least|smallest|littlest|tiniest|wildest|quietest|\w+est)\b[^.!?]*\b(?:finds?|can|has|have|needs?|knows?|becomes?|deserves?|learns?)\b/i,
  /\bsometimes,? (?:the|a|an|you|we|it|all|what)\b[^.!?]*\b(?:is|are|needs?|can|have|has|takes?|means?)\b/i,
  /\b(?:had )?(?:learned|learnt|realized|realised|understood) (?:now |then |at last |finally )?(?:that|how)\b/i,
  /\b(?:the )?(?:true|real) (?:treasure|magic|courage|strength|friendship|home) (?:is|was|had been|lies|lay)\b/i,
  /\bthe (?:lesson|moral)(?: of \w+(?: \w+)?)? (?:is|was) (?:that|this|simple|clear)\b/i,
  /\bthat is what (?:friends|love|home|family|courage) (?:is|are|does|do|means)\b/i,
];

/** a lesson said aloud in the last breath of a book (English only; other tongues are left to the law) */
export function spokenLesson(lastPage: string): string | null {
  for (const s of sentences(lastPage).slice(-7)) if (LESSON.some((re) => re.test(s))) return cut(s, 200);
  return null;
}

const NAMED = [
  /\b(?:now|at last|finally|suddenly|then) (?:he|she|they|[A-Z]\p{L}+) (?:saw|knew|understood|realized|realised) (?:that|how)\b/iu,
  /\b(?:he|she|they|[A-Z]\p{L}+) (?:now |finally |at last )(?:saw|knew|understood|realized|realised) (?:that|how)\b/iu,
  /\bfor \w+ years,? (?:he|she|they|[A-Z]\p{L}+) had (?:believed|thought) that\b/iu,
];

/** the change inside explained aloud on any page ("Now he saw that the rails did not ask for perfect feet"). English only. */
export function namedTruth(pages: readonly string[]): string | null {
  /* the turn first, then the old belief that sets it up */
  for (const re of NAMED) for (const p of pages) for (const s of sentences(p)) if (re.test(s)) return cut(s, 200);
  return null;
}

/** the words these books never carry, unless the visitor said them first */
export function forbiddenWords(pages: readonly string[], visitorWords: string): string[] {
  const said = visitorWords.toLowerCase();
  const found = new Set<string>();
  for (const m of pages.join("\n").toLowerCase().matchAll(/\b(mirror|akashic)\w*/g)) if (!said.includes(m[1])) found.add(m[0]);
  return [...found];
}

/** "a ink-stained" → "an ink-stained": a slip of the pen, never of the voice. English only. */
export const mendArticles = (s: string): string =>
  s.replace(/\b([Aa]) (?=(?:i[a-z]{2,}|a[a-z]{2,}|e(?!u|w)[a-z]{2,}|o(?!nes?\b|nce\b|ne-|ui)[a-z]{2,}|u(?:gly|mbrella|ncle|nder|npa|nea|nfa|nlo|nus|nto|pper|pset|pturned|rgent|tter)))/g, "$1n ").replace(/\b([Aa])n (?=(?:use[a-z]*|uni(?:t|v|q|f|c|o)[a-z]*|usual|one|once|eu[a-z]+)\b)/g, "$1 ");

/** stage marks the page must not show and the narrator must not read: "*clink*" → "clink" */
export const liftMarks = (s: string): string => s.replace(/\*{1,2}([^*\n]{1,80})\*{1,2}/g, "$1");

/** the compound dresses a book put on things ("ink-stained", "soot-colored"), so the next book finds its own */
export function dressesOf(pages: readonly string[]): string[] {
  const n = new Map<string, number>();
  for (const m of pages.join("\n").toLowerCase().matchAll(/\b[a-z]{3,}-[a-z]{2,}(?:ed|en|ing)\b/g)) n.set(m[0], (n.get(m[0]) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([w]) => w);
}

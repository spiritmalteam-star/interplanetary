/* ------------------------------------------------------------------ */
/*  THE JOURNEY MEMORY — one hierarchical memory for every creation.   */
/*                                                                     */
/*  Pure, no I/O, no model call; the same shape serves a book, a song, */
/*  an invention, an Akashic thread, a scientific exploration and a    */
/*  persistent conversation. It remembers the JOURNEY without carrying */
/*  the whole past into every request:                                 */
/*                                                                     */
/*    intention  — what the visitor asked for, in their own words      */
/*    state      — the creation's present shape, decisions made        */
/*    units      — chapters / movements / stages / sessions, each      */
/*                 folded to a summary when it closes                  */
/*    open       — unresolved events, promises, questions              */
/*    recent     — the immediate creative context, verbatim            */
/*    refrains   — repetition the author chose (never "fixed")         */
/*                                                                     */
/*  retrieve() hands the next request only what the moment needs, in a */
/*  fixed character budget; the full history stays wherever it already */
/*  lives (the pages, the tracks, the messages) — units keep refs to   */
/*  it. Nothing here writes for the creator or prescribes a formula.   */
/* ------------------------------------------------------------------ */

export type CreationKind = "book" | "music" | "invention" | "akashic" | "science" | "conversation";

/** What each kind calls its parts — labels only, never structure. */
export const UNIT_WORD: Record<CreationKind, { unit: string; open: string; state: string }> = {
  book: { unit: "chapter", open: "unresolved events", state: "the story so far" },
  music: { unit: "movement", open: "themes still to resolve", state: "the piece so far" },
  invention: { unit: "stage", open: "open problems", state: "the design so far" },
  akashic: { unit: "record", open: "questions still open", state: "the thread so far" },
  science: { unit: "inquiry", open: "unanswered questions", state: "the findings so far" },
  conversation: { unit: "topic", open: "things left unfinished", state: "where we are" },
};

export interface MemoryUnit {
  id: string;
  title: string;
  summary: string;
  /** where the full text lives (page numbers, track ids…) — access, not content */
  ref?: string;
  closedAt: number;
}
export interface OpenThread {
  id: string;
  text: string;
  openedInUnit: number; // index of the unit count when raised
  resolvedAt?: number;
}
export interface JourneyMemory {
  v: 1;
  kind: CreationKind;
  intention: string;
  state: string;
  decisions: string[];
  units: MemoryUnit[];
  /** older units folded into one line each beyond MAX_UNITS */
  folded: string[];
  open: OpenThread[];
  recent: string[];
  refrains: string[];
}

export const LIMITS = { intention: 600, state: 700, decision: 160, decisions: 14, title: 80, summary: 420, unitsKept: 24, folded: 60, foldedLine: 140, open: 18, openText: 160, recent: 3, recentChars: 900, refrain: 80, refrains: 20 };

const clip = (s: unknown, n: number) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

export function createMemory(kind: CreationKind, intention: string): JourneyMemory {
  return { v: 1, kind, intention: clip(intention, LIMITS.intention), state: "", decisions: [], units: [], folded: [], open: [], recent: [], refrains: [] };
}

/* ---- writes (all pure: return a new memory) ---- */

export function setState(m: JourneyMemory, state: string): JourneyMemory {
  return { ...m, state: clip(state, LIMITS.state) };
}
export function decide(m: JourneyMemory, decision: string): JourneyMemory {
  const d = clip(decision, LIMITS.decision);
  if (!d || m.decisions.includes(d)) return m;
  return { ...m, decisions: [...m.decisions, d].slice(-LIMITS.decisions) };
}
export function declareRefrain(m: JourneyMemory, phrase: string): JourneyMemory {
  const r = clip(phrase, LIMITS.refrain);
  if (!r || m.refrains.includes(r)) return m;
  return { ...m, refrains: [...m.refrains, r].slice(-LIMITS.refrains) };
}
export function raise(m: JourneyMemory, text: string, id?: string): JourneyMemory {
  const t = clip(text, LIMITS.openText);
  if (!t) return m;
  const tid = id ?? `t${m.units.length + m.folded.length}-${m.open.length}`;
  if (m.open.some((o) => o.id === tid)) return m;
  return { ...m, open: [...m.open, { id: tid, text: t, openedInUnit: m.units.length + m.folded.length }].slice(-LIMITS.open) };
}
export function resolve(m: JourneyMemory, id: string): JourneyMemory {
  const at = m.units.length + m.folded.length;
  return { ...m, open: m.open.map((o) => (o.id === id && o.resolvedAt === undefined ? { ...o, resolvedAt: at } : o)) };
}
/** The immediate context: the last few passages, verbatim, bounded. */
export function rememberRecent(m: JourneyMemory, passage: string): JourneyMemory {
  const p = clip(passage, LIMITS.recentChars);
  return p ? { ...m, recent: [...m.recent, p].slice(-LIMITS.recent) } : m;
}
/** A unit closes: it becomes a summary; the oldest fold into one-liners. */
export function closeUnit(m: JourneyMemory, unit: { id: string; title: string; summary: string; ref?: string }, now = 0): JourneyMemory {
  const u: MemoryUnit = { id: clip(unit.id, 40), title: clip(unit.title, LIMITS.title), summary: clip(unit.summary, LIMITS.summary), ref: unit.ref ? clip(unit.ref, 60) : undefined, closedAt: now };
  if (m.units.some((x) => x.id === u.id)) return { ...m, units: m.units.map((x) => (x.id === u.id ? u : x)) };
  let units = [...m.units, u];
  let folded = m.folded;
  while (units.length > LIMITS.unitsKept) {
    const o = units[0];
    folded = [...folded, clip(`${o.title}: ${o.summary}`, LIMITS.foldedLine)].slice(-LIMITS.folded);
    units = units.slice(1);
  }
  return { ...m, units, folded };
}

/* ---- relevance: lexical, deterministic, a few ms ---- */

const STOP = new Set("the a an and or but of to in on at for with from by as is was were be it its he she they them his her their this that these those not no into out up over under again more so then than i you we my our your what when where why how do does did can could would should".split(" "));
const toks = (s: string) => (s.toLowerCase().match(/[a-zÀ-ɏ]{3,}/g) ?? []).filter((w) => !STOP.has(w)).map((w) => w.replace(/(ing|ed|es|s|ly)$/, ""));
function overlap(q: Set<string>, text: string): number {
  if (!q.size) return 0;
  const t = new Set(toks(text));
  let hit = 0;
  for (const w of q) if (t.has(w)) hit++;
  return hit / Math.sqrt(q.size * Math.max(1, t.size));
}

export interface Retrieval {
  block: string;
  /** which parts were included — for the witness and for tests */
  included: { intention: boolean; state: boolean; units: string[]; open: string[]; foldedUsed: number; recent: number; decisions: number };
  chars: number;
}

/** What the next request needs — intention and the present always; the
    rest by relevance to `query`, until the budget is spent. Unresolved
    threads that have been waiting a long time are surfaced even when
    the query does not mention them (a promise the story still owes). */
export function retrieve(m: JourneyMemory, query: string, budget = 1800): Retrieval {
  const w = UNIT_WORD[m.kind];
  const q = new Set(toks(query));
  const lines: string[] = [];
  const inc: Retrieval["included"] = { intention: false, state: false, units: [], open: [], foldedUsed: 0, recent: 0, decisions: 0 };
  let used = 0;
  const room = () => budget - used;
  const push = (s: string) => { lines.push(s); used += s.length + 1; };

  if (m.intention) { push(`THE ORIGINAL INTENTION (the visitor's own, never to be lost): ${m.intention}`); inc.intention = true; }
  if (m.state && room() > 200) { push(`${w.state.toUpperCase()}: ${m.state}`); inc.state = true; }

  const total = m.units.length + m.folded.length;
  const open = m.open.filter((o) => o.resolvedAt === undefined);
  const openScored = open
    .map((o) => ({ o, s: overlap(q, o.text) + Math.min(0.5, (total - o.openedInUnit) * 0.06) }))
    .sort((a, b) => b.s - a.s);
  if (openScored.length && room() > 160) {
    const picked: string[] = [];
    for (const { o } of openScored) {
      if (picked.length >= 6 || room() < o.text.length + 40) break;
      picked.push(`  • ${o.text}`);
      inc.open.push(o.id);
    }
    if (picked.length) push(`${w.open.toUpperCase()} (the creation still owes these — answer them only when the story, the music or the inquiry truly asks):\n${picked.join("\n")}`);
  }

  if (m.decisions.length && room() > 180) {
    const ds = [...m.decisions].reverse().filter((d) => overlap(q, d) > 0 || true).slice(0, 5).reverse();
    push(`DECIDED (stays decided unless the visitor reopens it): ${ds.join(" | ")}`);
    inc.decisions = ds.length;
  }

  const unitScored = m.units
    .map((u, i) => ({ u, s: overlap(q, `${u.title} ${u.summary}`) * 2 + (i / Math.max(1, m.units.length)) * 0.25 }))
    .sort((a, b) => b.s - a.s);
  const chosen: MemoryUnit[] = [];
  for (const { u, s } of unitScored) {
    if (s <= 0.18 && chosen.length >= 1) break;
    const cost = u.title.length + u.summary.length + 8;
    if (room() < cost + 360) break; // leave room for the immediate context
    chosen.push(u);
    inc.units.push(u.id);
    if (chosen.length >= 6) break;
  }
  if (chosen.length) {
    chosen.sort((a, b) => m.units.indexOf(a) - m.units.indexOf(b));
    push(`THE JOURNEY (relevant ${w.unit}s, in their order):\n${chosen.map((u) => `  ${u.title}${u.ref ? ` [${u.ref}]` : ""} — ${u.summary}`).join("\n")}`);
  }
  if (m.folded.length && room() > 420 && (q.size === 0 || m.folded.some((f) => overlap(q, f) > 0.15))) {
    const f = m.folded.filter((x) => overlap(q, x) > 0.15).slice(-3);
    if (f.length) { push(`EARLIER, folded: ${f.join(" / ")}`); inc.foldedUsed = f.length; }
  }
  if (m.refrains.length && room() > 80) push(`CHOSEN REFRAINS (intentional repetition — keep or vary them as the work wishes): ${m.refrains.join(" | ")}`);

  if (m.recent.length && room() > 120) {
    const keep: string[] = [];
    for (const p of [...m.recent].reverse()) {
      if (room() - keep.join("").length < p.length + 60 && keep.length) break;
      keep.unshift(p.slice(0, Math.max(160, room() - 60)));
    }
    if (keep.length) { push(`JUST BEFORE (the immediate context, verbatim):\n"""${keep.join("\n")}"""`); inc.recent = keep.length; }
  }
  const block = lines.join("\n");
  return { block, included: inc, chars: block.length };
}

/** Wire-safe re-shaping of an untrusted memory (client → server). */
export function parseMemory(raw: unknown): JourneyMemory | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const kinds = Object.keys(UNIT_WORD) as CreationKind[];
  const kind = kinds.find((k) => k === o.kind);
  if (!kind) return null;
  const arr = (x: unknown) => (Array.isArray(x) ? x : []);
  let m = createMemory(kind, clip(o.intention, LIMITS.intention));
  m = setState(m, clip(o.state, LIMITS.state));
  for (const d of arr(o.decisions).slice(0, LIMITS.decisions)) m = decide(m, String(d));
  for (const r of arr(o.refrains).slice(0, LIMITS.refrains)) m = declareRefrain(m, String(r));
  for (const f of arr(o.folded).slice(0, LIMITS.folded)) m.folded.push(clip(f, LIMITS.foldedLine));
  for (const u of arr(o.units).slice(0, LIMITS.unitsKept)) {
    const x = (u ?? {}) as Record<string, unknown>;
    if (x.id) m = closeUnit(m, { id: String(x.id), title: String(x.title ?? ""), summary: String(x.summary ?? ""), ref: x.ref ? String(x.ref) : undefined }, Number(x.closedAt) || 0);
  }
  for (const t of arr(o.open).slice(0, LIMITS.open)) {
    const x = (t ?? {}) as Record<string, unknown>;
    m = raise(m, String(x.text ?? ""), x.id ? clip(x.id, 24) : undefined);
    if (x.resolvedAt !== undefined && x.id) m = resolve(m, clip(x.id, 24));
  }
  for (const p of arr(o.recent).slice(-LIMITS.recent)) m = rememberRecent(m, String(p));
  return m;
}

/** The guardian's protected words come from the journey itself. */
export function protectedFromMemory(m: JourneyMemory | null | undefined): string[] {
  if (!m) return [];
  return [m.intention, ...m.refrains, ...m.decisions];
}

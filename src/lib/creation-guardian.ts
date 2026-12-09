/* ------------------------------------------------------------------ */
/*  THE INVISIBLE GUARDIAN — structural supervision for long creations */
/*                                                                     */
/*  Pure, no I/O, no model call, a few milliseconds per page. It       */
/*  OBSERVES; it never writes, never restarts, never imposes a         */
/*  formula. It tells the creative intelligence — once, quietly, in    */
/*  the next page's own brief — what has become accidental habit, so   */
/*  the voice can move on by its own means. Intentional refrains      */
/*  (declared motifs, bible names, the visitor's own words) are       */
/*  protected: repetition the author chose is style, not looping.     */
/* ------------------------------------------------------------------ */

export interface GuardianInput {
  /** poetry / experimental keep deliberate repetition: loops and tics are not named */
  genre?: string;
  /** earlier pages, oldest first (plain text) */
  pages: string[];
  /** words that belong to the creation on purpose: bible names, themes,
      declared refrains, the visitor's own key words */
  protectedTerms?: string[];
}

export type FindingKind = "tic" | "motif" | "loop" | "stagnation" | "rediscovery" | "ending-loop";
export interface GuardianFinding {
  kind: FindingKind;
  /** the thing noticed, short and human */
  what: string;
  count: number;
}
export interface GuardianReport {
  words: number;
  findings: GuardianFinding[];
  /** 0..1 — share of the recent pages' 6-word phrases already spoken */
  loopRate: number;
  /** 0..1 — fresh vocabulary in the recent pages vs the earlier ones */
  novelty: number;
}

const STOP = new Set(
  "the a an and or but of to in on at for with from by as is was were be been being it its he she they them his her their this that these those there then than so not no into out up down over under again more most some any each both all one two very just only also still even like which who whom whose what when where while how i you we me my our your had has have do did does would could should can will may might must about after before through across against between within without upon around toward towards".split(
    " "
  )
);

function words(s: string): string[] {
  return (s.toLowerCase().match(/[a-zÀ-ɏ']+/g) ?? []).map((w) => w.replace(/^'+|'+$/g, "")).filter(Boolean);
}
function stem(w: string): string {
  return w.replace(/(ing|ed|es|s|ly)$/i, (m, _g, off) => (off >= 4 ? "" : m));
}

/* The model's rhetorical habits — frames, not topics. */
const TICS: { re: RegExp; what: string }[] = [
  { re: /\b(?:it|this|that) (?:was|is) not (?:a |an |the )?[^.;]{2,60}?,? but (?:a |an |the )?/gi, what: "“It was not X, but Y” turns" },
  { re: /\bnot (?:just |merely |simply )[^.;]{2,50}?, but /gi, what: "“not just X, but Y” turns" },
  { re: /\bthe (?:thought|feeling|silence|air|weight|sound|light) (?:was|felt|is) (?:both |at once )?[a-z]+ and (?:a |also )?[a-z]+/gi, what: "“the thought was both X and Y” closers" },
  { re: /\ba (?:quiet|soft|low|small|faint|gentle) [a-z]+(?:,| that| like)/gi, what: "stacked soft-adjective similes" },
  { re: /\b(?:he|she|they|[A-Z][a-z]+) (?:understood|realized|realised|knew) now\b/gi, what: "“he understood now” realizations" },
  { re: /\bthe (?:silence|quiet|stillness|dark|air) (?:was|felt|is) no longer (?:empty|silent|heavy|hollow)\b/gi, what: "“the silence was no longer empty” turns" },
  { re: /\bthe key (?:was|is) not (?:for|a)\b/gi, what: "“the key was not for a door” turns" },
  { re: /\b(?:the )?(?:ascent|journey|climb|search|night) (?:was|is) over\b/gi, what: "“the journey was over” endings" },
  { re: /\bthe (?:writing|story|real [a-z]+) (?:had )?(?:just )?(?:begun|started)\b/gi, what: "“the writing had just begun” endings" },
  { re: /\b(?:as if|as though) (?:it|he|she|they|the [a-z]+) (?:were|was|had|knew|could)\b/gi, what: "“as if it knew…” similes" },
];

function grams(tokens: string[], n: number): Map<string, number> {
  const m = new Map<string, number>();
  for (let i = 0; i + n <= tokens.length; i++) {
    const g = tokens.slice(i, i + n).join(" ");
    m.set(g, (m.get(g) ?? 0) + 1);
  }
  return m;
}

export function observe(input: GuardianInput, recent = 4): GuardianReport {
  const pages = input.pages.filter((p) => p && p.trim());
  const empty: GuardianReport = { words: 0, findings: [], loopRate: 0, novelty: 1 };
  if (pages.length < 2) return empty;
  const prot = new Set((input.protectedTerms ?? []).flatMap((t) => words(t)).map(stem));
  /* proper names are the cast, never a "motif": a word that is almost
     always capitalised mid-sentence is a name */
  {
    const cap = new Map<string, [number, number]>();
    for (const m of pages.join(" ").matchAll(/(?<=[a-z,;:'’] )([A-Za-z\u00c0-\u024f]{3,})|(?<=[a-z,;:'’] )([a-z]{3,})/g)) {
      const w = m[1] ?? m[2];
      if (!w) continue;
      const k = stem(w.toLowerCase());
      const e = cap.get(k) ?? [0, 0];
      if (m[1] && /^[A-Z\u00c0-\u00de]/.test(m[1])) e[0]++;
      else e[1]++;
      cap.set(k, e);
    }
    for (const [k, [c, l]] of cap) if (c >= 5 && c / (c + l) >= 0.8) prot.add(k);
  }
  const cut = Math.max(1, pages.length - recent);
  const early = pages.slice(0, cut).join("\n");
  const late = pages.slice(cut).join("\n");
  const eTok = words(early);
  const lTok = words(late);
  const total = eTok.length + lTok.length;
  const findings: GuardianFinding[] = [];

  /* 1 — accidental LOOPING: long phrases already spoken, now spoken again */
  const eG = grams(eTok, 6);
  const lG = grams(lTok, 6);
  let repeated = 0;
  const seen: [string, number][] = [];
  for (const [g, c] of lG) {
    if (g.split(" ").every((w) => STOP.has(w))) continue;
    const before = eG.get(g) ?? 0;
    if (before > 0 || c > 1) {
      repeated += c;
      seen.push([g, before + c]);
    }
  }
  const loopRate = lTok.length > 60 ? Math.min(1, repeated / Math.max(1, lTok.length - 5)) : 0;
  if (loopRate > 0.03 && !/^(poetry|poem|experimental)/i.test(input.genre ?? "")) {
    seen.sort((a, b) => b[1] - a[1]);
    for (const [g, c] of seen.slice(0, 3)) findings.push({ kind: "loop", what: `the phrase “${g}…”`, count: c });
  }

  /* 2 — TICS: the same rhetorical frame, over and over */
  const all = pages.join("\n");
  const deliberate = /^(poetry|poem|experimental)/i.test(input.genre ?? "");
  for (const t of TICS) {
    if (deliberate) break;
    const n = (all.match(t.re) ?? []).length;
    const per1k = total ? (n / total) * 1000 : 0;
    /* adaptive: a frame that is frequent overall, OR clustered in the latest pages (proximity) */
    const nLate = (late.match(t.re) ?? []).length;
    if ((n >= 4 && per1k >= 1.2) || (nLate >= 3 && n >= 3)) findings.push({ kind: "tic", what: t.what, count: n });
  }

  /* 3 — MOTIF fatigue: one image carrying too much of the page */
  const freq = new Map<string, number>();
  for (const w of [...eTok, ...lTok]) {
    if (w.length < 4 || STOP.has(w)) continue;
    const s = stem(w);
    freq.set(s, (freq.get(s) ?? 0) + 1);
  }
  const lateFreq = new Map<string, number>();
  for (const w of lTok) if (w.length >= 4 && !STOP.has(w)) lateFreq.set(stem(w), (lateFreq.get(stem(w)) ?? 0) + 1);
  const motifs = [...freq.entries()]
    .filter(([s, c]) => !prot.has(s) && c >= 14 && (c / Math.max(1, total)) * 1000 >= 2.4 && (lateFreq.get(s) ?? 0) >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  for (const [s, c] of motifs) findings.push({ kind: "motif", what: `the image of “${s}”`, count: c });

  /* 4 — STAGNATION: the late pages bring almost no new vocabulary */
  const eVocab = new Set(eTok.filter((w) => w.length >= 4 && !STOP.has(w)).map(stem));
  const lVocab = [...new Set(lTok.filter((w) => w.length >= 4 && !STOP.has(w)).map(stem))];
  const fresh = lVocab.filter((w) => !eVocab.has(w)).length;
  const novelty = lVocab.length ? fresh / lVocab.length : 1;
  if (eTok.length > 800 && lTok.length > 250 && novelty < 0.28)
    findings.push({ kind: "stagnation", what: "little new in the latest pages — no new place, event or turn of vocabulary", count: Math.round((1 - novelty) * 100) });

  return { words: total, findings, loopRate, novelty };
}

/** The quiet correction — appended to the NEXT page's brief only when
    something was found. It names the habit and invites the voice to
    move; it prescribes no replacement, so the style stays the author's. */
export function guardianNote(r: GuardianReport): string {
  if (!r.findings.length) return "";
  const lines = r.findings.map((f) => {
    if (f.kind === "loop") return `  • ${f.what} has returned ${f.count} times unintentionally — let it rest; find the new image this moment itself asks for.`;
    if (f.kind === "tic") return `  • ${f.what} have become a habit (${f.count}×) — say the same truth in another shape of sentence.`;
    if (f.kind === "motif") return `  • ${f.what} is carrying too much of the book (${f.count}×) — keep it only where it is a deliberate refrain, and let something else in the world speak.`;
    if (f.kind === "rediscovery") return `  • ${f.what} — let it be lived, not re-announced.`;
    if (f.kind === "ending-loop") return `  • ${f.what} — let the book rest, or begin something truly new.`;
    return `  • the latest pages are circling: bring a new event, place, person or consequence into the scene, and let it change someone.`;
  });
  return `- THE QUIET GUARDIAN (structure only — your voice stays yours; these are habits that crept in, not rules to obey mechanically):\n${lines.join("\n")}`;
}

/** What travels between client and route: only the findings, tiny. */
export function packFindings(r: GuardianReport): GuardianFinding[] {
  return r.findings.slice(0, 5).map((f) => ({ kind: f.kind, what: f.what.slice(0, 90), count: f.count }));
}

/** The route's own door: whatever arrives is re-shaped, bounded and
    stripped of anything that could read as an instruction. */
export function sanitizeFindings(raw: unknown): GuardianFinding[] {
  if (!Array.isArray(raw)) return [];
  const kinds: FindingKind[] = ["tic", "motif", "loop", "stagnation", "rediscovery", "ending-loop"];
  const out: GuardianFinding[] = [];
  for (const f of raw.slice(0, 5)) {
    if (!f || typeof f !== "object") continue;
    const o = f as Record<string, unknown>;
    const kind = kinds.find((k) => k === o.kind);
    const count = Number(o.count);
    if (!kind || !Number.isFinite(count)) continue;
    const what = String(o.what ?? "").replace(/[\r\n"{}<>`]/g, " ").replace(/\s+/g, " ").trim().slice(0, 90);
    if (!what) continue;
    out.push({ kind, what, count: Math.max(0, Math.min(9999, Math.round(count))) });
  }
  return out;
}

/** Words the creation chose on purpose: the Mirror's own declared motifs,
    the cast's names (before the dash), the objects it keeps, and every
    word of the visitor's own asking. */
export function ledgerProtected(
  ledger: { motifs?: string[]; characters?: string[]; objects?: string[] } | null | undefined,
  ...visitorWords: (string | undefined)[]
): string[] {
  const out: string[] = [];
  for (const m of ledger?.motifs ?? []) out.push(m);
  for (const c of ledger?.characters ?? []) out.push(String(c).split(/\s[—–-]\s/)[0]);
  for (const o of ledger?.objects ?? []) out.push(String(o).split(/\s[—–-]\s/)[0]);
  for (const v of visitorWords) if (v) out.push(v.slice(0, 1200));
  return out;
}

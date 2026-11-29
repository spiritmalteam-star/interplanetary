/* ------------------------------------------------------------------ */
/*  story-repetition.ts — the pre-commit repetition gate.              */
/*                                                                     */
/*  book-press.ts scans a finished manuscript for repeated wording.    */
/*  This module judges a CANDIDATE segment against what the book has   */
/*  already committed, BEFORE it is committed, and answers:            */
/*                                                                     */
/*    approve | revise | reject, with the reasons.                     */
/*                                                                     */
/*  Deterministic and pure (no model calls, no I/O). It detects:       */
/*   - exact duplicate paragraphs                                      */
/*   - near-identical paragraphs (word-shingle Jaccard)                */
/*   - semantic repetition in different words (content-word cosine)    */
/*   - recycled action beats ("the compass trembled")                  */
/*   - recycled stock metaphors across the whole book                  */
/*   - stagnation: a segment that adds no new named things             */
/*                                                                     */
/*  Intentional motifs and callbacks are allowed: a motif registered   */
/*  in `allowedMotifs` may recur; a paragraph that explicitly quotes   */
/*  earlier text inside quotation marks as a callback is not flagged   */
/*  as a duplicate. Everything else must contribute something new.     */
/*  Thresholds are exported so they can be tuned and tested.           */
/* ------------------------------------------------------------------ */

export interface RepetitionThresholds {
  /** word-shingle Jaccard at/above which a paragraph is a near-duplicate */
  nearDuplicate: number;
  /** content-word cosine at/above which a paragraph is a semantic repeat */
  semantic: number;
  /** ignore paragraphs shorter than this many words */
  minWords: number;
  /** how many times a beat may recur across the book before it is flagged */
  beatLimit: number;
  /** share of paragraphs flagged above which the whole segment is rejected */
  rejectShare: number;
}

export const DEFAULT_THRESHOLDS: RepetitionThresholds = {
  nearDuplicate: 0.6,
  semantic: 0.82,
  minWords: 12,
  beatLimit: 2,
  rejectShare: 0.5,
};

export type RepetitionKind =
  | "exact"
  | "near-duplicate"
  | "semantic"
  | "beat"
  | "stagnation";

export interface RepetitionFinding {
  kind: RepetitionKind;
  /** index of the candidate paragraph (-1 for whole-segment findings) */
  paragraph: number;
  /** index into the committed paragraphs it repeats, when applicable */
  against?: number;
  score: number;
  note: string;
}

export interface RepetitionVerdict {
  verdict: "approve" | "revise" | "reject";
  findings: RepetitionFinding[];
  /** compact instruction suitable for the revision prompt */
  revisionBrief: string;
}

export interface GateOptions {
  allowedMotifs?: string[];
  thresholds?: Partial<RepetitionThresholds>;
}

const STOP = new Set(
  "a an and are as at be been but by for from had has have he her hers him his i if in into is it its me my of on or our she so that the their them then there these they this those to up was we were what when where which who will with you your not no".split(" "),
);

function words(text: string): string[] {
  return (text.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").match(/[a-z']+/g) ?? []).map((w) => w.replace(/^'+|'+$/g, "")).filter(Boolean);
}

/** crude stemmer: enough to equate trembled/trembling/trembles */
export function stem(w: string): string {
  let s = w;
  for (const suf of ["ingly", "edly", "ing", "ed", "es", "ly", "s"]) {
    if (s.length > suf.length + 3 && s.endsWith(suf)) {
      s = s.slice(0, -suf.length);
      break;
    }
  }
  return s;
}

function contentStems(text: string): string[] {
  return words(text).filter((w) => !STOP.has(w) && w.length > 2).map(stem);
}

function shingles(ws: string[], n = 3): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i + n <= ws.length; i++) out.add(ws.slice(i, i + n).join(" "));
  return out;
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  const [small, big] = a.size <= b.size ? [a, b] : [b, a];
  for (const x of small) if (big.has(x)) inter += 1;
  return inter / (a.size + b.size - inter);
}

function tf(stems: string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of stems) m.set(s, (m.get(s) ?? 0) + 1);
  return m;
}

export function cosine(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0, na = 0, nb = 0;
  for (const v of a.values()) na += v * v;
  for (const v of b.values()) nb += v * v;
  for (const [k, v] of a) dot += v * (b.get(k) ?? 0);
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

interface Prepared {
  text: string;
  norm: string;
  sh: Set<string>;
  tf: Map<string, number>;
  n: number;
}

function prepare(text: string): Prepared {
  const ws = words(text);
  return { text, norm: ws.join(" "), sh: shingles(ws), tf: tf(contentStems(text)), n: ws.length };
}

/** subject-verb "beats": a content stem pair appearing adjacent, e.g. "compass tremble" */
export function beatsOf(text: string): string[] {
  const st = contentStems(text);
  const out: string[] = [];
  for (let i = 0; i + 1 < st.length; i++) out.push(`${st[i]} ${st[i + 1]}`);
  return out;
}

function stripCallbacks(text: string): string {
  /* text inside quotation marks is treated as a deliberate callback */
  return text.replace(/["“][^"”]{10,}["”]/g, " ");
}

export function judgeSegment(
  committed: string[],
  candidate: string[],
  opts: GateOptions = {},
): RepetitionVerdict {
  const t = { ...DEFAULT_THRESHOLDS, ...opts.thresholds };
  const motifs = (opts.allowedMotifs ?? []).map((m) => stem(m.toLowerCase()));
  const old = committed.map(prepare);
  const findings: RepetitionFinding[] = [];
  const oldBeatCount = new Map<string, number>();
  for (const p of old) for (const b of new Set(beatsOf(p.text))) oldBeatCount.set(b, (oldBeatCount.get(b) ?? 0) + 1);

  const flagged = new Set<number>();
  candidate.forEach((raw, ci) => {
    const c = prepare(stripCallbacks(raw));
    if (c.n < t.minWords) return;
    let best: { kind: RepetitionKind; idx: number; score: number } | null = null;
    old.forEach((o, oi) => {
      if (o.n < t.minWords) return;
      if (o.norm === c.norm) {
        best = { kind: "exact", idx: oi, score: 1 };
        return;
      }
      if (best?.kind === "exact") return;
      const j = jaccard(c.sh, o.sh);
      if (j >= t.nearDuplicate && (!best || best.score < j)) best = { kind: "near-duplicate", idx: oi, score: j };
      else if (!best || best.kind === "semantic") {
        const cs = cosine(c.tf, o.tf);
        if (cs >= t.semantic && (!best || best.score < cs)) best = { kind: "semantic", idx: oi, score: cs };
      }
    });
    if (best) {
      const b = best as { kind: RepetitionKind; idx: number; score: number };
      findings.push({
        kind: b.kind, paragraph: ci, against: b.idx, score: Math.round(b.score * 100) / 100,
        note: `paragraph ${ci + 1} repeats earlier paragraph ${b.idx + 1} (${b.kind}, ${Math.round(b.score * 100)}%)`,
      });
      flagged.add(ci);
    }
    /* recycled beats */
    const beats = new Set(beatsOf(c.text));
    for (const b of beats) {
      const seen = oldBeatCount.get(b) ?? 0;
      const isMotif = motifs.some((m) => b.includes(m));
      if (seen >= t.beatLimit && !isMotif && !b.split(" ").every((x) => x.length < 4)) {
        findings.push({ kind: "beat", paragraph: ci, score: seen, note: `"${b}" has already occurred in ${seen} earlier paragraphs` });
        flagged.add(ci);
        break;
      }
    }
  });

  /* stagnation: no stem in the whole segment is new to the book */
  const known = new Set<string>();
  for (const o of old) for (const k of o.tf.keys()) known.add(k);
  const fresh = new Set<string>();
  for (const raw of candidate) for (const s of contentStems(raw)) if (!known.has(s)) fresh.add(s);
  const total = new Set(candidate.flatMap((p) => contentStems(p))).size;
  if (old.length >= 5 && total > 0 && fresh.size / total < 0.12) {
    findings.push({ kind: "stagnation", paragraph: -1, score: Math.round((fresh.size / total) * 100) / 100, note: "the segment introduces almost no new content" });
  }

  const long = candidate.filter((p) => words(p).length >= t.minWords).length || 1;
  const share = flagged.size / long;
  const hard = findings.some((f) => f.kind === "exact" || f.kind === "near-duplicate" || f.kind === "stagnation");
  let verdict: RepetitionVerdict["verdict"] = "approve";
  if (findings.length) verdict = share >= t.rejectShare ? "reject" : hard || findings.length ? "revise" : "approve";
  const revisionBrief = findings.length
    ? "Revise: " + findings.slice(0, 5).map((f) => f.note).join("; ") + ". Advance the story with a new event, revelation or change instead of restating."
    : "";
  return { verdict, findings, revisionBrief };
}

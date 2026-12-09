/* ------------------------------------------------------------------ */
/*  THE SEMANTIC PROGRESSION GUARDIAN — does the book move in meaning? */
/*                                                                     */
/*  Pure, no I/O, no model call. It compares what a new page makes the */
/*  reader understand with what the book has ALREADY understood        */
/*  (the ledger's Discovery Memory plus the realizations found in the  */
/*  accepted pages), by shared CONCEPTS — stemmed, synonym-folded      */
/*  content words — not by exact wording, so the same truth told       */
/*  through a new metaphor is still seen. It separates:                */
/*    • a SPIRAL — the theme returns at a new level (new place, person,*/
/*      object, voice or consequence arrived with it), never flagged;  */
/*    • a LOOP — the same understanding again with nothing new.        */
/*  It also reads the endings: repeated declarations that the story is */
/*  over, followed by more story, are named so the book can rest.      */
/*  It OBSERVES and advises the next brief; it never writes or rejects.*/
/*  Honest limit: concept overlap is a lexical-semantic approximation  */
/*  (no embeddings); the loom's own ledger update is the second eye.   */
/* ------------------------------------------------------------------ */

export interface Discovery {
  /** who understood it ("the cartographer", "Mara"…) */
  who?: string;
  /** what was understood, one plain sentence */
  understood: string;
  /** the page it first landed on */
  page?: number;
  /** what followed from it, when known */
  consequence?: string;
  /** its narrative purpose is served — build on it, do not re-announce it */
  fulfilled?: boolean;
}

export type ProgressionKind = "rediscovery" | "ending-loop";
export interface ProgressionFinding {
  kind: ProgressionKind;
  what: string;
  count: number;
}
export interface ProgressionReport {
  verdict: "progress" | "spiral" | "loop" | "too-short";
  findings: ProgressionFinding[];
  /** realizations found in the new page */
  realizations: string[];
  /** 0..1 — the strongest overlap between a new realization and an earlier one */
  overlap: number;
  /** new places / people / objects the page brought */
  fresh: number;
  endingDeclarations: number;
  /** the book has probably said what it came to say */
  nearConclusion: boolean;
}

const STOP = new Set(
  "the a an and or but of to in on at for with from by as is was were be been being it its he she they them his her their this that these those there then than so not no into out up down over under again more most some any each both all one two very just only also still even like which who whom whose what when where while how i you we me my our your had has have do did does would could should can will may might must about after before through across against between within without upon around toward towards now said".split(
    " "
  )
);

/* a small, honest synonym fold so different words for one idea meet */
const FOLD: Record<string, string> = {
  author: "write", writer: "write", writing: "write", wrote: "write", written: "write", pen: "write", ink: "write", story: "write", tale: "write", narrate: "write",
  luminous: "light", glow: "light", lamp: "light", lantern: "light", radiance: "light", shine: "light", bright: "light",
  understand: "know", realize: "know", realise: "know", learn: "know", discover: "know", grasp: "know", saw: "know", see: "know", truth: "know", knew: "know",
  silence: "quiet", still: "quiet", hush: "quiet", stillness: "quiet",
  key: "open", door: "open", gate: "open", threshold: "open", lock: "open",
  climb: "ascend", ascent: "ascend", summit: "ascend", peak: "ascend", rise: "ascend", top: "ascend",
  share: "give", offer: "give", gift: "give", hand: "give",
  begin: "start", beginning: "start", dawn: "start", commence: "start",
  end: "finish", over: "finish", complete: "finish", done: "finish",
};

function stem(w: string): string {
  const b = w.replace(/(ing|ed|es|s|ly)$/i, (m, _g, off) => (off >= 4 ? "" : m));
  return FOLD[b] ?? FOLD[w] ?? b;
}
function concepts(s: string): Set<string> {
  const out = new Set<string>();
  for (const w of s.toLowerCase().match(/[a-zÀ-ɏ']+/g) ?? []) {
    const c = w.replace(/^'+|'+$/g, "");
    if (c.length < 3 || STOP.has(c)) continue;
    out.add(stem(c));
  }
  return out;
}
function overlap(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  /* containment of the smaller idea in the larger, softened by Jaccard */
  const small = Math.min(a.size, b.size);
  const jac = n / (a.size + b.size - n);
  return Math.max(jac, (n / small) * 0.85);
}

function sentences(text: string, min = 20): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?…])["”’')\]]*\s+(?=[A-ZÀ-Þ“"‘'(])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= min);
}

/* the shapes in which a book announces that something was understood */
const REALIZE_RES: RegExp[] = [
  /\b(?:understood|realized|realised|learned|learnt|discovered|recognized|recognised|grasped|comprehended)\b/i,
  /\b(?:knew|saw|felt) (?:now|at last|finally|then) (?:that|what|why|how)\b/i,
  /\b(?:the )?truth (?:was|is)\b/i,
  /\b(?:it|this|that) (?:was|is) not (?:a |an |the )?[^.;]{2,60}?,? but (?:a |an |the )?/i,
  /\b(?:had|has) (?:always|only) been\b/i,
];
export function extractRealizations(text: string): string[] {
  return sentences(text)
    .filter((s) => REALIZE_RES.some((re) => re.test(s)))
    .map((s) => s.slice(0, 260));
}

/* ending-like declarations — "the end", "it was over", "just begun" */
const ENDING_RES: RegExp[] = [
  /\b(?:the )?(?:ascent|journey|story|book|tale|quest|night|day|search|work) (?:was|is) (?:over|done|complete|finished|at an end)\b/i,
  /\b(?:had|has) (?:just|only) (?:begun|started)\b/i,
  /\bthe (?:writing|story|real (?:journey|story)|work) (?:had )?(?:just )?begun\b/i,
  /\bthe end\b/i,
  /\band so (?:it|the story) (?:ended|began)\b/i,
  /\b(?:nothing|no more) (?:was )?left to (?:say|do|learn|find)\b/i,
];
export function endingDeclarations(text: string): number {
  return sentences(text, 6).filter((s) => ENDING_RES.some((re) => re.test(s))).length;
}

/* things that mean the page brought new LIFE, not new announcement */
const NAME_RE = /(?<![.!?]\s)(?<!^)\b[A-ZÀ-Þ][a-zà-ɏ]{2,}\b/g;
function namesIn(text: string): Set<string> {
  const out = new Set<string>();
  for (const m of text.matchAll(NAME_RE)) out.add(m[0]);
  return out;
}
const CONSEQUENCE_RE = /\b(?:because of (?:this|it|that)|as a result|so (?:he|she|they|it) (?:had to|must|could not)|refused|argued|disagreed|laughed|ran|fell|broke|burned|left|arrived|returned to|paid for|cost (?:him|her|them))\b/i;

/** Discoveries kept in the room's memory, gently bounded and cleaned. */
export function sanitizeDiscoveries(raw: unknown, cap = 24): Discovery[] {
  if (!Array.isArray(raw)) return [];
  const out: Discovery[] = [];
  for (const d of raw.slice(0, cap * 2)) {
    if (!d || typeof d !== "object") continue;
    const o = d as Record<string, unknown>;
    const understood = typeof o.understood === "string" ? o.understood.replace(/[\r\n"{}<>`]/g, " ").replace(/\s+/g, " ").trim().slice(0, 220) : "";
    if (understood.length < 8) continue;
    const page = Number(o.page);
    out.push({
      ...(typeof o.who === "string" && o.who.trim() ? { who: o.who.replace(/[\r\n"{}<>`]/g, " ").trim().slice(0, 60) } : {}),
      understood,
      ...(Number.isFinite(page) && page > 0 ? { page: Math.min(9999, Math.round(page)) } : {}),
      ...(typeof o.consequence === "string" && o.consequence.trim() ? { consequence: o.consequence.replace(/[\r\n"{}<>`]/g, " ").trim().slice(0, 180) } : {}),
      ...(o.fulfilled === true ? { fulfilled: true } : {}),
    });
    if (out.length >= cap) break;
  }
  return out;
}

export interface ProgressionInput {
  /** accepted earlier pages, oldest first */
  pages: string[];
  /** the page just woven */
  latest: string;
  discoveries?: Discovery[];
  /** declared motifs / refrains — repetition the author chose */
  protectedTerms?: string[];
  /** poetry, experimental and the like keep deliberate repetition */
  genre?: "fiction" | "poetry" | "experimental" | "scientific" | "educational" | "philosophical" | string;
}

const LOOP_AT = 0.4;
/* the frame of ANY realization ("understood that…") says nothing about WHAT was understood */
const FRAME = new Set(["know", "always", "never", "only", "ever", "last", "finally"]);
function core(c: Set<string>): Set<string> {
  const out = new Set<string>();
  for (const x of c) if (!FRAME.has(x)) out.add(x);
  return out;
}

export function assessProgression(input: ProgressionInput): ProgressionReport {
  const latest = input.latest ?? "";
  const empty: ProgressionReport = { verdict: "too-short", findings: [], realizations: [], overlap: 0, fresh: 0, endingDeclarations: 0, nearConclusion: false };
  if (latest.trim().length < 400) return empty;
  const genre = String(input.genre ?? "fiction").toLowerCase();
  const deliberate = genre === "poetry" || genre === "experimental";

  const known: { text: string; c: Set<string> }[] = [];
  for (const d of input.discoveries ?? []) known.push({ text: d.understood, c: core(concepts(d.understood)) });
  for (const p of input.pages) for (const r of extractRealizations(p)) known.push({ text: r, c: core(concepts(r)) });

  const realizations = extractRealizations(latest);
  const prot = new Set((input.protectedTerms ?? []).flatMap((t) => [...concepts(t)]));

  /* what the page brought that is genuinely new */
  const before = input.pages.join(" ");
  const oldNames = namesIn(before);
  const newNames = [...namesIn(latest)].filter((n) => !oldNames.has(n));
  const dialogue = (latest.match(/[“"][^”"]{6,}[”"]/g) ?? []).length;
  const consequence = CONSEQUENCE_RE.test(latest);
  const fresh = newNames.length + (dialogue >= 3 ? 1 : 0) + (consequence ? 1 : 0);

  let best = 0;
  let bestText = "";
  let hits = 0;
  for (const r of realizations) {
    const rc = concepts(r);
    /* a realization made of the author's own declared motif words is a refrain, not a re-discovery */
    const own = [...rc].filter((x) => !prot.has(x));
    if (own.length < 3) continue;
    const rcOwn = core(new Set(own));
    let top = 0;
    let topText = "";
    for (const k of known) {
      const o = overlap(rcOwn, k.c);
      if (o > top) {
        top = o;
        topText = k.text;
      }
    }
    if (top >= LOOP_AT) hits++;
    if (top > best) {
      best = top;
      bestText = topText;
    }
  }

  const findings: ProgressionFinding[] = [];
  const spiral = best >= LOOP_AT && fresh >= 2;
  let verdict: ProgressionReport["verdict"] = "progress";
  if (best >= LOOP_AT) verdict = spiral ? "spiral" : "loop";
  if (verdict === "loop" && !deliberate) {
    findings.push({ kind: "rediscovery", what: `a truth the book already holds (“${bestText.slice(0, 70)}…”) understood again`, count: Math.max(1, hits) });
  }

  /* endings: ending-like declarations in the late pages, with the story still going */
  const tail = [...input.pages.slice(-3), latest];
  const decl = tail.reduce((n, p) => n + endingDeclarations(p), 0);
  const nearConclusion = decl >= 2;
  if (decl >= 3 && !deliberate) findings.push({ kind: "ending-loop", what: "the story has declared itself over several times and then gone on", count: decl });

  return { verdict, findings, realizations, overlap: best, fresh, endingDeclarations: decl, nearConclusion };
}

/** The quiet suggestion for the NEXT page — it names the loop and opens
    doors; it prescribes no outcome. */
export function progressionNote(findings: ProgressionFinding[], discoveries: Discovery[] = []): string {
  if (!findings.length) return "";
  const lines: string[] = [];
  for (const f of findings) {
    if (f.kind === "rediscovery")
      lines.push(`  • ${f.what}. Let that understanding now be LIVED, not re-announced: someone acts on it, pays for it, is misunderstood because of it, or sees it differently — or let the book move on to what is still unknown.`);
    else
      lines.push(`  • ${f.what} (${f.count}×). If the book has said what it came to say, let it close and rest; if not, begin something genuinely new rather than another farewell.`);
  }
  const held = discoveries.filter((d) => d.fulfilled).slice(0, 6).map((d) => d.understood.slice(0, 80));
  if (held.length) lines.push(`  • already understood (build on these, never rediscover them): ${held.join(" | ")}`);
  return `- THE PROGRESSION GUARDIAN (meaning, not words — you remain the author; these are doors, not orders):\n${lines.join("\n")}`;
}

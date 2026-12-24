/* ------------------------------------------------------------------ */
/*  book-ledger.ts — the book's own durable intelligence (V10).        */
/*                                                                     */
/*  The Dream Book's ledger: a compact, queryable memory of the        */
/*  volume — its private architecture, world canon, characters and     */
/*  their knowledge limits, object states, chronology, promises and    */
/*  motifs — returned by the loom at every weaving, kept by the room,  */
/*  and handed back at every continuation. The thread carries the      */
/*  breath; the ledger carries the bones.                              */
/* ------------------------------------------------------------------ */

import type { Discovery } from "./semantic-progression.ts";
import { sanitizeDiscoveries } from "./semantic-progression.ts";
import { mergeLooks, parsePath } from "./book-craft.ts";
import { mergeInner, mergeSeeds, parseInner, parseSeeds, type InnerThread, type Seed } from "./book-fold.ts";
import { mergeHeart, parseHeart, type StoryHeart } from "./story-heart.ts";

export interface LedgerBrief {
  premise?: string;
  question?: string;
  dilemma?: string;
  chain?: string;
  ending?: string;
}

export interface LedgerChapter {
  title: string;
  pages?: string;
  summary?: string;
}

export interface BookLedger {
  /** THE STORY'S HEART — decided by the Mirror at the first page, never printed */
  heart?: StoryHeart;
  /** THE INNER THREAD — the story beneath the plot, never printed */
  inner?: InnerThread;
  /** THE SEEDS — what was planted, where, and whether it has come back */
  seeds?: Seed[];
  /** THE PATH — one line a page, laid once before the first line */
  path?: string[];
  /** THE LOOKS — what people and things are made of, fixed at first sight */
  looks?: string[];
  brief?: LedgerBrief;
  canon?: string[];
  characters?: string[];
  objects?: string[];
  timeline?: string[];
  promises?: string[];
  motifs?: string[];
  /** DISCOVERY MEMORY — what the book has already understood (and what followed) */
  discoveries?: Discovery[];
  chapters?: LedgerChapter[];
}

/** THE HONEST AUDIT — the closing volume's private editorial report:
    ten dimensions, each scored 0–10 with one line of evidence drawn
    from the finished writing. Never printed inside the book. */
export interface BookAudit {
  prose?: { score: number; evidence: string };
  originality?: { score: number; evidence: string };
  worldbuilding?: { score: number; evidence: string };
  character?: { score: number; evidence: string };
  structure?: { score: number; evidence: string };
  emotion?: { score: number; evidence: string };
  philosophy?: { score: number; evidence: string };
  pacing?: { score: number; evidence: string };
  continuity?: { score: number; evidence: string };
  endings?: { score: number; evidence: string };
}

export const AUDIT_DIMENSIONS: {
  key: keyof BookAudit;
  label: string;
}[] = [
  { key: "prose", label: "Prose" },
  { key: "originality", label: "Originality" },
  { key: "worldbuilding", label: "Worldbuilding" },
  { key: "character", label: "Character" },
  { key: "structure", label: "Structure" },
  { key: "emotion", label: "Emotion" },
  { key: "philosophy", label: "Philosophy" },
  { key: "pacing", label: "Pacing" },
  { key: "continuity", label: "Continuity" },
  { key: "endings", label: "Endings" },
];

/** Tolerant ledger parse — the model's hand is trusted but bounded. */
export function parseLedger(raw: unknown): BookLedger | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const lines = (v: unknown, cap: number): string[] | undefined => {
    if (!Array.isArray(v)) return undefined;
    const out = v
      .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
      .map((s) => s.trim().slice(0, 220))
      .slice(0, cap);
    return out.length > 0 ? out : undefined;
  };
  let brief: LedgerBrief | undefined;
  if (o.brief && typeof o.brief === "object") {
    const b = o.brief as Record<string, unknown>;
    const pick = (k: string): string | undefined =>
      typeof b[k] === "string" && (b[k] as string).trim()
        ? (b[k] as string).trim().slice(0, 300)
        : undefined;
    const pb: LedgerBrief = {
      premise: pick("premise"),
      question: pick("question"),
      dilemma: pick("dilemma"),
      chain: pick("chain"),
      ending: pick("ending"),
    };
    if (Object.values(pb).some(Boolean)) brief = pb;
  }
  let chapters: LedgerChapter[] | undefined;
  if (Array.isArray(o.chapters)) {
    const out: LedgerChapter[] = [];
    for (const c of o.chapters.slice(0, 40)) {
      if (!c || typeof c !== "object") continue;
      const cc = c as Record<string, unknown>;
      if (typeof cc.title !== "string" || !cc.title.trim()) continue;
      out.push({
        title: cc.title.trim().slice(0, 120),
        ...(typeof cc.pages === "string" || typeof cc.pages === "number"
          ? { pages: String(cc.pages).slice(0, 24) }
          : {}),
        ...(typeof cc.summary === "string" && cc.summary.trim()
          ? { summary: cc.summary.trim().slice(0, 320) }
          : {}),
      });
    }
    if (out.length > 0) chapters = out;
  }
  const heart = parseHeart(o.heart);
  const inner = parseInner(o.inner);
  const seeds = parseSeeds(o.seeds);
  const path = parsePath(o.path);
  const ledger: BookLedger = {
    ...(heart ? { heart } : {}),
    ...(inner ? { inner } : {}),
    ...(seeds ? { seeds } : {}),
    ...(path ? { path } : {}),
    ...(lines(o.looks, 20) ? { looks: lines(o.looks, 20) } : {}),
    ...(brief ? { brief } : {}),
    ...(lines(o.canon, 16) ? { canon: lines(o.canon, 16) } : {}),
    ...(lines(o.characters, 18) ? { characters: lines(o.characters, 18) } : {}),
    ...(lines(o.objects, 14) ? { objects: lines(o.objects, 14) } : {}),
    ...(lines(o.timeline, 14) ? { timeline: lines(o.timeline, 14) } : {}),
    ...(lines(o.promises, 16) ? { promises: lines(o.promises, 16) } : {}),
    ...(lines(o.motifs, 10) ? { motifs: lines(o.motifs, 10) } : {}),
    ...(sanitizeDiscoveries(o.discoveries).length ? { discoveries: sanitizeDiscoveries(o.discoveries) } : {}),
    ...(chapters ? { chapters } : {}),
  };
  return Object.keys(ledger).length > 0 ? ledger : null;
}

/** The ledger the model returned wins where it speaks; a line the room
    already kept is never lost to a quieter reply. */
export function mergeLedger(
  base: BookLedger | null,
  fresh: BookLedger | null
): BookLedger | null {
  if (!fresh) return base;
  if (!base) return fresh;
  const out: BookLedger = { ...base };
  const heart = mergeHeart(base.heart, fresh.heart);
  if (heart) out.heart = heart;
  const inner = mergeInner(base.inner, fresh.inner);
  if (inner) out.inner = inner;
  const seeds = mergeSeeds(base.seeds, fresh.seeds);
  if (seeds) out.seeds = seeds;
  /* the path is laid once */
  if (base.path ?? fresh.path) out.path = base.path ?? fresh.path;
  const looks = mergeLooks(base.looks, fresh.looks);
  if (looks) out.looks = looks;
  if (fresh.brief) out.brief = { ...base.brief, ...fresh.brief };
  const arrKeys = [
    "canon",
    "characters",
    "objects",
    "timeline",
    "promises",
    "motifs",
  ] as const;
  for (const k of arrKeys) {
    const f = fresh[k];
    if (f && f.length > 0) out[k] = f;
  }
  /* discoveries ACCUMULATE: what the book understood stays understood, and a
     re-stated one updates (consequence, fulfilled) instead of duplicating */
  if (fresh.discoveries?.length || base.discoveries?.length) {
    const key = (d: Discovery) => d.understood.toLowerCase().replace(/[^a-z0-9 ]/g, "").slice(0, 60);
    const m = new Map<string, Discovery>();
    for (const d of base.discoveries ?? []) m.set(key(d), d);
    for (const d of fresh.discoveries ?? []) m.set(key(d), { ...(m.get(key(d)) ?? {}), ...d });
    out.discoveries = [...m.values()].slice(-24);
  }
  if (fresh.chapters && fresh.chapters.length > 0) {
    const byTitle = new Map<string, LedgerChapter>();
    for (const c of base.chapters ?? []) byTitle.set(c.title.toLowerCase(), c);
    for (const c of fresh.chapters) byTitle.set(c.title.toLowerCase(), c);
    out.chapters = [...byTitle.values()].slice(-40);
  }
  return out;
}

export function parseAudit(raw: unknown): BookAudit | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const out: BookAudit = {};
  for (const { key } of AUDIT_DIMENSIONS) {
    const v = o[key];
    if (!v || typeof v !== "object") continue;
    const vv = v as Record<string, unknown>;
    const score =
      typeof vv.score === "number"
        ? Math.min(10, Math.max(0, Math.round(vv.score)))
        : undefined;
    const evidence =
      typeof vv.evidence === "string" && vv.evidence.trim()
        ? vv.evidence.trim().slice(0, 240)
        : undefined;
    if (typeof score === "number" && evidence) {
      out[key] = { score, evidence };
    }
  }
  return Object.keys(out).length >= 5 ? out : null;
}

/** The bounded injection — the ledger rides into every continuation,
    compact enough to never crowd the pages it protects. THE OPEN
    TUNNEL: only the Mirror's own continuity memory is handed back —
    the facts the book itself keeps (canon, cast, objects, chronology,
    chapters). The old brief/promises/motifs machinery is never spoken
    to the page again (legacy ledgers simply keep those fields quiet). */
export function ledgerBlock(ledger: BookLedger | null): string {
  if (!ledger) return "";
  const out: string[] = [];
  if (ledger.canon?.length) out.push(`  CANON — ${ledger.canon.slice(0, 12).join(" | ")}`);
  if (ledger.characters?.length)
    out.push(`  CHARACTERS — ${ledger.characters.slice(0, 14).join(" | ")}`);
  if (ledger.objects?.length)
    out.push(`  OBJECTS (state is law) — ${ledger.objects.slice(0, 10).join(" | ")}`);
  if (ledger.timeline?.length)
    out.push(`  TIMELINE — ${ledger.timeline.slice(0, 10).join(" | ")}`);
  if (ledger.discoveries?.length)
    out.push(
      `  ALREADY UNDERSTOOD (the book has lived these; build on their consequences, never re-announce them) — ${ledger.discoveries
        .slice(-10)
        .map((d) => `${d.who ? d.who + ": " : ""}${d.understood}${d.consequence ? " → " + d.consequence : ""}`)
        .join(" | ")}`
    );
  if (ledger.chapters?.length)
    out.push(
      `  CHAPTERS — ${ledger.chapters
        .slice(-14)
        .map((c) => `"${c.title}"${c.pages ? ` (${c.pages})` : ""}`)
        .join(" | ")}`
    );
  if (out.length === 0) return "";
  return `- THE LEDGER (the volume's own memory of facts — honor every line; carry it forward and update it with what these pages change):\n${out.join("\n")}`;
}

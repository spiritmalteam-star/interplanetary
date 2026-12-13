/* THE ORB'S CABLES — the event contract between the Mirror's stream and the lines that extend from the Orb.

   While the Mirror channels, the server may send a cable event in the same stream as the words (SSE, next to {t} and {done}):
     data: {"cable": { ...one of the shapes below... }}
   The client checks it with parseCable() and, only if the visitor's profile allows that kind (OrbProfile.cables), draws a line out of
   the Orb to a small panel. Anything that does not parse is dropped in silence: a bad cable never breaks the reply.

   No video in this phase. Five kinds: an idea card, new paths to ask, the streaming mini-book, audio, and guidance to another scope (or fusion). */

import { isOrbScope, type OrbScope, type CableKind } from "./orb-profile.ts";

export interface IdeaCable {
  kind: "idea";
  id: string;
  title: string;
  /** up to five short points */
  points: string[];
  /** an optional picture from the house's own image route (a same-site path only) */
  image?: string;
}
export interface SuggestCable {
  kind: "suggest";
  id: string;
  /** up to six new questions the visitor may ask next (one touch sends it; phones show two, wide screens all) */
  questions: string[];
}
export interface BookCable {
  kind: "book";
  id: string;
  title: string;
  /** the page being streamed; the mini-book grows as more {cable} events with the same id arrive */
  page: number;
  text: string;
  /** true when these two pages are done and "Proceed" may be offered */
  pagesDone?: boolean;
}
export interface AudioCable {
  kind: "audio";
  id: string;
  title: string;
  /** a same-site path to the track (Aether Melody's existing music routes, paid with the existing credits) */
  src: string;
  loop?: boolean;
}
export interface GuidanceCable {
  kind: "guidance";
  id: string;
  /** one gentle sentence: why this scope */
  reason: string;
  /** a single scope to hand over to … */
  scope?: OrbScope;
  /** … or two to three scopes to fuse (HyperX) */
  fuse?: OrbScope[];
}
export type Cable = IdeaCable | SuggestCable | BookCable | AudioCable | GuidanceCable;

const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
/** same-site paths only: a cable may never load something from another origin */
const sitePath = (v: unknown) => {
  const s = str(v, 400);
  return s && s.startsWith("/") && !s.startsWith("//") && !s.includes("\\") ? s : null;
};

/** check one cable from the stream; null if it is not a whole, allowed shape */
export function parseCable(raw: unknown): Cable | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = str(r.id, 64);
  if (!id) return null;
  switch (r.kind as CableKind) {
    case "idea": {
      const title = str(r.title, 120);
      const points = Array.isArray(r.points) ? r.points.map((p) => str(p, 200)).filter((p): p is string => !!p).slice(0, 5) : [];
      if (!title || points.length === 0) return null;
      const image = r.image === undefined ? undefined : sitePath(r.image) ?? undefined;
      return { kind: "idea", id, title, points, ...(image ? { image } : {}) };
    }
    case "suggest": {
      const questions = Array.isArray(r.questions) ? r.questions.map((q) => str(q, 160)).filter((q): q is string => !!q).slice(0, 6) : [];
      if (questions.length === 0) return null;
      return { kind: "suggest", id, questions };
    }
    case "book": {
      const title = str(r.title, 120);
      const text = typeof r.text === "string" ? r.text.slice(0, 8000) : null;
      const page = Number(r.page);
      if (!title || text === null || !Number.isInteger(page) || page < 1) return null;
      return { kind: "book", id, title, page, text, ...(r.pagesDone === true ? { pagesDone: true } : {}) };
    }
    case "audio": {
      const title = str(r.title, 120);
      const src = sitePath(r.src);
      if (!title || !src) return null;
      return { kind: "audio", id, title, src, ...(r.loop === true ? { loop: true } : {}) };
    }
    case "guidance": {
      const reason = str(r.reason, 240);
      if (!reason) return null;
      const scope = isOrbScope(r.scope) ? r.scope : undefined;
      const fuse = Array.isArray(r.fuse) ? [...new Set(r.fuse.filter(isOrbScope))].slice(0, 3) : [];
      if (!scope && fuse.length < 2) return null;
      return { kind: "guidance", id, reason, ...(scope ? { scope } : { fuse }) };
    }
    default:
      return null; // "video" and every unknown kind are dropped
  }
}

/** the model's JSON → checked cables (anything malformed is dropped) */
export function cablesFrom(obj: Record<string, unknown> | null, replyId: string, current: string | null): Cable[] {
  if (!obj) return [];
  const out: Cable[] = [];
  const idea = obj.idea as Record<string, unknown> | undefined;
  if (idea) {
    const c = parseCable({ kind: "idea", id: `${replyId}-idea`, title: idea.title, points: idea.points });
    if (c) out.push(c);
  }
  const paths = parseCable({ kind: "suggest", id: `${replyId}-paths`, questions: obj.paths });
  if (paths) out.push(paths);
  const guide = obj.guide as Record<string, unknown> | null | undefined;
  if (guide && isOrbScope(guide.scope) && guide.scope !== current) {
    const c = parseCable({ kind: "guidance", id: `${replyId}-guide`, reason: guide.reason, scope: guide.scope });
    if (c) out.push(c);
  }
  return out;
}

/* THE BRANCHES BOARD — the continuations of the topic now open in a scope: a few branches, each a short title and two or three
   questions to follow it with. Checked like the cables: anything malformed is dropped. */
export interface Branch {
  title: string;
  steps: string[];
}
export interface BranchTree {
  topic: string;
  branches: Branch[];
}

export function branchesFrom(obj: Record<string, unknown> | null): BranchTree | null {
  if (!obj) return null;
  const topic = typeof obj.topic === "string" && obj.topic.trim() ? obj.topic.trim().slice(0, 80) : null;
  const raw = Array.isArray(obj.branches) ? obj.branches : [];
  const branches: Branch[] = [];
  for (const b of raw.slice(0, 4)) {
    if (!b || typeof b !== "object") continue;
    const r = b as Record<string, unknown>;
    const title = typeof r.title === "string" && r.title.trim() ? r.title.trim().slice(0, 60) : null;
    const steps = Array.isArray(r.steps) ? r.steps.filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim().slice(0, 140)).slice(0, 3) : [];
    if (title && steps.length) branches.push({ title, steps });
  }
  return topic && branches.length ? { topic, branches } : null;
}

/* THE LEARNING TREE (founder, 2026-12-13): one grown answer inside the branches — its title, the answer, and three new questions */
export type Growth = { title: string; answer: string; questions: string[] };

export function growthFrom(raw: Record<string, unknown> | null): Growth | null {
  if (!raw) return null;
  const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
  const answer = clean(raw.answer, 1800);
  const questions = Array.isArray(raw.questions) ? raw.questions.map((q) => clean(q, 160)).filter((q) => q.length > 2).slice(0, 3) : [];
  if (answer.length < 20 || questions.length === 0) return null;
  return { title: clean(raw.title, 80) || answer.split(/[.!?]/)[0].slice(0, 60), answer, questions };
}

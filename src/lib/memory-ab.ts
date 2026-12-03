/* ------------------------------------------------------------------ */
/*  THE MEMORY A/B — pure helpers for the controlled live comparison.   */
/*                                                                     */
/*  Three arms, same continuation task, same output budget:            */
/*    A  baseline    — the Mirror's present method: a compact thread   */
/*                     plus the last ~2,600 characters, verbatim        */
/*    B  +memory     — A plus the journey memory's selective block      */
/*    C  memory only — the journey memory in place of the thread        */
/*  Every comparison is judged on what the arm ACTUALLY carried and what */
/*  the provider ACTUALLY reported — recall of facts that sit outside   */
/*  the verbatim window, repetition in what was written, and cost.      */
/* ------------------------------------------------------------------ */

import { createMemory, closeUnit, setState, retrieve, type JourneyMemory } from "./creative-memory.ts";
import { observe } from "./creation-guardian.ts";

export type Arm = "A" | "B" | "C";
export const ARMS: Arm[] = ["A", "B", "C"];
export const WINDOW_CHARS = 2600;

const sentences = (t: string) => t.replace(/\s+/g, " ").match(/[^.!?]+[.!?]+['’"”]?/g)?.map((s) => s.trim()) ?? [];

/** Extractive, deterministic summary: the two most distinctive sentences. */
export function extractiveSummary(chunk: string, others: string[], max = 300): string {
  const df = new Map<string, number>();
  for (const o of others) for (const w of new Set(o.toLowerCase().match(/[a-z]{4,}/g) ?? [])) df.set(w, (df.get(w) ?? 0) + 1);
  const scored = sentences(chunk)
    .filter((s) => s.length > 30 && s.length < 260)
    .map((s, i) => {
      const ws = [...new Set(s.toLowerCase().match(/[a-z]{4,}/g) ?? [])];
      const rare = ws.reduce((a, w) => a + 1 / (1 + (df.get(w) ?? 0)), 0);
      return { s, i, score: rare / Math.sqrt(Math.max(4, ws.length)) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .sort((a, b) => a.i - b.i);
  return scored.map((x) => x.s).join(" ").slice(0, max);
}

export function chunkPages(pages: string[], per = 6): string[] {
  const out: string[] = [];
  for (let i = 0; i < pages.length; i += per) out.push(pages.slice(i, i + per).join(" "));
  return out;
}

export interface UnitIn { title: string; summary: string; ref?: string }
/** The faithful arm: units written by the model itself (as the Mirror writes its own ledger). */
export function buildMemoryFromUnits(units: UnitIn[], intention: string): JourneyMemory {
  let m = createMemory("book", intention);
  units.slice(0, 40).forEach((u, i) => { m = closeUnit(m, { id: `c${i}`, title: u.title, summary: u.summary, ref: u.ref }, i); });
  const last = units[units.length - 1];
  return last ? setState(m, last.summary) : m;
}

export function buildMemoryFromPages(pages: string[], intention: string, per = 6): JourneyMemory {
  const chunks = chunkPages(pages, per);
  let m = createMemory("book", intention);
  chunks.forEach((c, i) => {
    m = closeUnit(m, { id: `c${i}`, title: `Pages ${i * per + 1}–${Math.min(pages.length, (i + 1) * per)}`, summary: extractiveSummary(c, chunks.filter((_, j) => j !== i)), ref: `pp.${i * per + 1}-${Math.min(pages.length, (i + 1) * per)}` }, i);
  });
  const last = chunks[chunks.length - 1] ?? "";
  m = setState(m, extractiveSummary(last, chunks.slice(0, -1), 600));
  return m;
}

/** The present thread (the Mirror writes its own; here: opening + latest, ≤ ~130 words). */
export function baselineThread(pages: string[], per = 6): string {
  const chunks = chunkPages(pages, per);
  if (!chunks.length) return "";
  const first = extractiveSummary(chunks[0], chunks.slice(1), 330);
  const last = extractiveSummary(chunks[chunks.length - 1], chunks.slice(0, -1), 330);
  return `${first} … ${last}`.slice(0, 760);
}

export function windowText(pages: string[]): string {
  return pages.slice(-2).join("\n\n").slice(-WINDOW_CHARS);
}

export const SYSTEM = "You are the author of this book. Continue it in exactly its own voice. Write only the story's prose — no headings, no commentary.";

export function contextFor(arm: Arm, pages: string[], intention: string, query: string, memory: JourneyMemory, thread?: string): string {
  const parts: string[] = [`THE VISITOR'S INTENTION: ${intention}`];
  if (arm === "A" || arm === "B") parts.push(`THE THREAD (your own memory of the volume): ${thread && thread.trim() ? thread.trim().slice(0, 900) : baselineThread(pages)}`);
  if (arm === "B") parts.push(retrieve(memory, query, 1500).block);
  if (arm === "C") parts.push(retrieve(memory, query, 1800).block);
  parts.push(`THE PAGES JUST READ:\n"""${windowText(pages)}"""`);
  return parts.join("\n\n");
}

export const genPrompt = (ctx: string) => `${ctx}\n\nWrite the next two pages (about 450 words), continuing seamlessly. Let the story move forward — something must happen that has not happened before.`;
export const recallPrompt = (ctx: string, q: string) => `${ctx}\n\nQUESTION about the book so far: ${q}\nAnswer in one short sentence using ONLY the context above. If the context does not say, reply exactly: UNKNOWN.`;

export interface Probe { q: string; re: string }
export function scoreRecall(answers: string[], probes: Probe[]): { correct: number; unknown: number; total: number } {
  let correct = 0, unknown = 0;
  probes.forEach((p, i) => {
    const a = answers[i] ?? "";
    if (/\bUNKNOWN\b/.test(a)) unknown++;
    else if (new RegExp(p.re, "i").test(a)) correct++;
  });
  return { correct, unknown, total: probes.length };
}

export function genMetrics(generated: string, priorPages: string[]) {
  const words = (generated.match(/\S+/g) ?? []).length;
  const r = observe({ pages: [...priorPages.slice(-6), generated, generated.slice(0, 1)] , protectedTerms: [] }, 1);
  const tics = (generated.match(/\b(?:it|this|that) (?:was|is) not (?:a |an |the )?[^.;]{2,60}?,? but /gi) ?? []).length;
  const prior = new Set((priorPages.join(" ").toLowerCase().match(/[a-z]{5,}/g) ?? []));
  const gw = [...new Set(generated.toLowerCase().match(/[a-z]{5,}/g) ?? [])];
  const fresh = gw.length ? gw.filter((w) => !prior.has(w)).length / gw.length : 0;
  return { words, ticsPer1k: words ? +((tics / words) * 1000).toFixed(2) : 0, freshVocab: +fresh.toFixed(3), loopRate: +r.loopRate.toFixed(3) };
}

export const judgePrompt = (prior: string, first: string, second: string) =>
  `You are a strict literary editor. Below is the end of a book, then two candidate continuations (X and Y).\n\nTHE BOOK SO FAR (end):\n"""${prior.slice(-1800)}"""\n\nX:\n"""${first}"""\n\nY:\n"""${second}"""\n\nScore each 1-5 on: continuity (consistent with established facts), freshness (new events/images, no stale repetition), voice (matches the book), progression (the story actually moves). Reply with JSON only: {"X":{"continuity":n,"freshness":n,"voice":n,"progression":n},"Y":{...},"note":"<one short sentence>"}`;

export function parseJudge(raw: string): { X: Record<string, number>; Y: Record<string, number> } | null {
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const o = JSON.parse(m[0]);
    const ok = (v: any) => v && ["continuity", "freshness", "voice", "progression"].every((k) => Number.isFinite(v[k]) && v[k] >= 1 && v[k] <= 5);
    return ok(o.X) && ok(o.Y) ? { X: o.X, Y: o.Y } : null;
  } catch {
    return null;
  }
}

export const summarizePrompt = (chunk: string) => `Summarize these pages for a story bible in at most 70 words: who appears, concrete facts about people, objects and abilities (what each IS, what it DOES, who someone WAS), and what changed. Plain sentences, no commentary.\n\n"""${chunk}"""`;
export const threadPrompt = (summaries: string[]) => `Compress this chapter-by-chapter record into ONE living thread of at most 130 words: who the characters are, the key objects and what they do, what has changed, what remains open.\n\n${summaries.map((s, i) => `${i + 1}. ${s}`).join("\n")}`;

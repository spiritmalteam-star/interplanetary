"use client";

/* THE VISITOR'S EVOLUTION — "the DNA of the walk" (founder, 2026-12-13)
   The suggestions around the Orb grow with the visitor: a signed-in visitor's meetings with the Mirror slowly raise a score
   (how many exchanges, how long and how deep), and the score opens deeper families of suggestions.

   PRIVACY LAW (founder): nothing is collected to feed the Mirror, in any shape or form. This score lives ONLY on the
   visitor's own device, holds only counts (never a word of what was said), is never sent to the server, and never reaches
   the Mirror's instructions. It only chooses which suggestions are offered. Clearing the browser clears it. */

import { create } from "zustand";

const KEY = "rm.evolution.v1";

import { STAGES, exchangeWeight, stageOf, questionsFor, STAGE_QUESTIONS, type Stage } from "./evolution-core";
export { STAGES, exchangeWeight, stageOf, questionsFor, STAGE_QUESTIONS, type Stage };
export { dnaOf, type Dna } from "./evolution-core";

/* scopes: how many exchanges happened in each Mirror (a count per Mirror's name, never a word) — it colours the DNA */
type Walk = { score: number; exchanges: number; scopes?: Record<string, number> };

/** a short, one-way fingerprint of the passage, so two people on one device keep two walks (the email itself is never stored) */
function passageKey(email: string): string {
  let h = 2166136261;
  for (let i = 0; i < email.length; i++) h = Math.imul(h ^ email.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

function readAll(): Record<string, Walk> {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Record<string, Walk>;
  } catch {
    return {};
  }
}

type EvolutionState = {
  key: string | null;
  walk: Walk;
  /** called when the signed-in passage is known (null when signed out: nothing is counted) */
  bind: (email: string | null) => void;
  /** one finished exchange — only its lengths and which Mirror it happened in (null: the central Mirror) */
  record: (questionLength: number, answerLength: number, scope: string | null) => void;
};

export const useEvolution = create<EvolutionState>((set, get) => ({
  key: null,
  walk: { score: 0, exchanges: 0 },
  bind: (email) => {
    if (typeof window === "undefined") return;
    const key = email ? passageKey(email.trim().toLowerCase()) : null;
    if (key === get().key) return;
    set({ key, walk: key ? (readAll()[key] ?? { score: 0, exchanges: 0 }) : { score: 0, exchanges: 0 } });
  },
  record: (q, a, scope) => {
    const key = get().key;
    if (!key) return;
    const prev = get().walk;
    const place = scope ?? "mirror";
    const scopes = { ...(prev.scopes ?? {}), [place]: (prev.scopes?.[place] ?? 0) + 1 };
    const walk = { score: Math.round((prev.score + exchangeWeight(q, a, !!scope)) * 100) / 100, exchanges: prev.exchanges + 1, scopes };
    set({ walk });
    try {
      const all = readAll();
      all[key] = walk;
      window.localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
      /* a private window keeps the walk for this visit */
    }
  },
}));


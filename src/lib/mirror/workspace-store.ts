"use client";

import { create } from "zustand";
import type { CarriedItem, StageKey } from "@/lib/mirror/hyperx-board";

/* THE WORKSPACE'S OWN MEMORY — which room of the crystal is open, the
   working question, which asks were made from which stage, and which
   findings the visitor carried forward. It holds no answers: the answers
   live in the one conversation and are read back from it. Kept for this
   visit only (sessionStorage) so a refresh never loses the board. */

export type WorkspaceMode = "hub" | "stage" | "chat";

export interface BoardRun {
  id: string;
  stage: StageKey;
  /** the exact words sent into the conversation */
  prompt: string;
  /** where the conversation stood when it was sent */
  turn: number;
  question: string;
  at: number;
}

export interface Carried extends CarriedItem {
  id: string;
}

interface State {
  booted: boolean;
  mode: WorkspaceMode;
  stage: StageKey;
  question: string;
  runs: BoardRun[];
  carried: Carried[];
  boot: () => void;
  open: (mode: WorkspaceMode, stage?: StageKey) => void;
  setQuestion: (q: string) => void;
  addRun: (r: BoardRun) => void;
  dropRun: (id: string) => void;
  carry: (c: Carried) => void;
  uncarry: (id: string) => void;
}

const KEY = "mirror:hx-board:v1";

const persist = (s: State) => {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify({ question: s.question, runs: s.runs.slice(-24), carried: s.carried.slice(-40) }));
  } catch {
    /* closed storage — the board lives for this page */
  }
};

export const useWorkspace = create<State>((set, get) => ({
  booted: false,
  mode: "hub",
  stage: "question",
  question: "",
  runs: [],
  carried: [],
  boot: () => {
    if (get().booted) return;
    let raw: string | null = null;
    try {
      raw = window.sessionStorage.getItem(KEY);
    } catch {
      /* nothing kept */
    }
    if (raw) {
      try {
        const p = JSON.parse(raw) as Partial<State>;
        set({
          question: typeof p.question === "string" ? p.question : "",
          runs: Array.isArray(p.runs) ? (p.runs as BoardRun[]) : [],
          carried: Array.isArray(p.carried) ? (p.carried as Carried[]) : [],
        });
      } catch {
        /* a damaged keep is simply a fresh board */
      }
    }
    set({ booted: true });
  },
  open: (mode, stage) => set((s) => ({ mode, stage: stage ?? s.stage })),
  setQuestion: (question) => {
    set({ question });
    persist(get());
  },
  addRun: (r) => {
    set((s) => ({ runs: [...s.runs, r] }));
    persist(get());
  },
  dropRun: (id) => {
    set((s) => ({ runs: s.runs.filter((r) => r.id !== id) }));
    persist(get());
  },
  carry: (c) => {
    set((s) => (s.carried.some((x) => x.id === c.id) ? s : { carried: [...s.carried, c] }));
    persist(get());
  },
  uncarry: (id) => {
    set((s) => ({ carried: s.carried.filter((x) => x.id !== id) }));
    persist(get());
  },
}));

"use client";

import { create } from "zustand";
import type { Carry } from "@/lib/mirror/tool-board";

/* THE STUDIO'S OWN MEMORY — which tool plate is open, the working
   question, which asks were made from which tool and which findings were
   carried forward. It holds no answers: they live in the one
   conversation and are read back from it. Kept for this visit only
   (sessionStorage) so a refresh never loses the board. */

export interface BoardRun {
  id: string;
  /** kit:toolId */
  tool: string;
  /** the exact words sent into the conversation */
  prompt: string;
  /** where the conversation stood when it was sent */
  turn: number;
  question: string;
  at: number;
}

export interface Carried extends Carry {
  id: string;
}

interface State {
  booted: boolean;
  /** the open tool's number in its kit, or null for the live room */
  tool: number | null;
  sheet: boolean;
  focus: boolean;
  question: string;
  runs: BoardRun[];
  carried: Carried[];
  boot: () => void;
  pick: (n: number | null) => void;
  setSheet: (v: boolean) => void;
  setFocus: (v: boolean) => void;
  setQuestion: (q: string) => void;
  addRun: (r: BoardRun) => void;
  dropRun: (id: string) => void;
  carry: (c: Carried) => void;
  uncarry: (id: string) => void;
}

const KEY = "mirror:board:v2";

const persist = (s: State) => {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify({ question: s.question, runs: s.runs.slice(-24), carried: s.carried.slice(-40) }));
  } catch {
    /* closed storage — the board lives for this page */
  }
};

export const useWorkspace = create<State>((set, get) => ({
  booted: false,
  tool: null,
  sheet: false,
  focus: false,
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
  pick: (tool) => set({ tool, sheet: false }),
  setSheet: (sheet) => set({ sheet }),
  setFocus: (focus) => set({ focus }),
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

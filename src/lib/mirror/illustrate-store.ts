"use client";

import { create } from "zustand";
import { illustratable, type Illustration, type IllustrateSize } from "./illustrate-shared";

/* ------------------------------------------------------------------ */
/*  ILLUSTRATED ANSWERS on the screen (founder, 2026-12-17)            */
/*  - each Mirror has its own switch (off until the visitor turns it   */
/*    on), with its size (1K default, 2K sharper) — kept on this device;*/
/*  - a finished answer is sent AFTER it has streamed: the words never */
/*    wait, the pictures arrive when they are ready;                    */
/*  - one request per answer, never twice.                              */
/* ------------------------------------------------------------------ */

type Pref = { on: boolean; size: IllustrateSize };
type Turn = { status: "working" | "done" | "none" | "failed"; images: Illustration[]; error?: string };
const KEY = "rm.illustrate.v1";
const keyOf = (scope: string | null) => scope ?? "mirror";

function readPrefs(): Record<string, Pref> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

interface State {
  prefs: Record<string, Pref>;
  loaded: boolean;
  prices: { "1K": number; "2K": number } | null;
  open: { enabled: boolean; allow2k: boolean } | null;
  byTurn: Record<string, Turn>;
  hydrate: () => void;
  prefFor: (scope: string | null) => Pref;
  setPref: (scope: string | null, p: Partial<Pref>) => void;
  loadPrices: () => Promise<void>;
  request: (turnId: string, text: string, scope: string | null) => Promise<void>;
  /** a new conversation: no picture of the last one stays on screen */
  reset: () => void;
}

export const useIllustrations = create<State>((set, get) => ({
  prefs: {},
  loaded: false,
  prices: null,
  open: null,
  byTurn: {},
  hydrate: () => {
    if (get().loaded) return;
    set({ prefs: readPrefs(), loaded: true });
  },
  prefFor: (scope) => get().prefs[keyOf(scope)] ?? { on: false, size: "1K" },
  setPref: (scope, p) => {
    const prefs = { ...get().prefs, [keyOf(scope)]: { ...get().prefFor(scope), ...p } };
    set({ prefs });
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
      /* a private window keeps it for this visit */
    }
  },
  loadPrices: async () => {
    if (get().prices) return;
    try {
      const r = await fetch("/api/mirror/illustrate", { cache: "no-store" });
      const d = (await r.json()) as { prices?: { "1K": number; "2K": number }; enabled?: boolean; allow2k?: boolean };
      if (d.prices) set({ prices: d.prices, open: { enabled: d.enabled !== false, allow2k: d.allow2k !== false } });
    } catch {
      /* the toggle shows no price until it can */
    }
  },
  reset: () => set({ byTurn: {} }),
  request: async (turnId, text, scope) => {
    if (!illustratable(scope) || get().byTurn[turnId]) return;
    const pref = get().prefFor(scope);
    if (!pref.on) return;
    set({ byTurn: { ...get().byTurn, [turnId]: { status: "working", images: [] } } });
    const done = (t: Turn) => set({ byTurn: { ...get().byTurn, [turnId]: t } });
    try {
      const r = await fetch("/api/mirror/illustrate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, scope, size: pref.size }),
      });
      const d = (await r.json().catch(() => ({}))) as { illustrate?: boolean; images?: Illustration[]; error?: string };
      if (!r.ok) return done({ status: "failed", images: [], error: d.error });
      done(d.illustrate && d.images?.length ? { status: "done", images: d.images } : { status: "none", images: [] });
      try {
        window.dispatchEvent(new Event("wallet:refresh"));
      } catch {
        /* quiet */
      }
    } catch {
      done({ status: "failed", images: [] });
    }
  },
}));

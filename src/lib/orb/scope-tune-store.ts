"use client";

/* the visitor's tuning of each scope (the Book's wand, the Akashic's time machine, the Aether's sound panel),
   kept on this device so the choices wait for the next visit */

import { create } from "zustand";
import { TUNE_DEFAULTS, cleanAether, cleanAkashic, cleanBook, type ScopeTunes, type TuneScope } from "./scope-tune";

const KEY = "rm.scope.tune.v1";

function load(): ScopeTunes {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Partial<Record<TuneScope, unknown>>;
    return { book: cleanBook(raw.book), akashic: cleanAkashic(raw.akashic), aether: cleanAether(raw.aether) };
  } catch {
    return TUNE_DEFAULTS;
  }
}

type TuneState = {
  tunes: ScopeTunes;
  loaded: boolean;
  hydrate: () => void;
  set: <K extends TuneScope>(scope: K, patch: Partial<ScopeTunes[K]>) => void;
};

export const useScopeTune = create<TuneState>((set, get) => ({
  tunes: TUNE_DEFAULTS,
  loaded: false,
  hydrate: () => {
    if (get().loaded || typeof window === "undefined") return;
    set({ tunes: load(), loaded: true });
  },
  set: (scope, patch) => {
    const tunes = { ...get().tunes, [scope]: { ...get().tunes[scope], ...patch } } as ScopeTunes;
    set({ tunes });
    try {
      window.localStorage.setItem(KEY, JSON.stringify(tunes));
    } catch {
      /* a private window keeps the choices for this visit only */
    }
  },
}));

/** the tuning a scope message carries (only the three tunable scopes carry one) */
export function tuneFor(scope: string): unknown {
  const s = useScopeTune.getState();
  if (!s.loaded) s.hydrate();
  const t = useScopeTune.getState().tunes;
  return scope === "book" ? t.book : scope === "akashic" ? t.akashic : scope === "aether" ? t.aether : undefined;
}

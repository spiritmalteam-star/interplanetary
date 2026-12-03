"use client";

import { create } from "zustand";

/* ONE global preference (crystal | normal) with per-scope overrides,
   kept on this device only (localStorage). "normal" is the plain,
   quiet view of the very same screen — nothing is removed, the crystal
   art and facets just rest. */
import { parsePrefs, resolveView, type CrystalView, type StoredPrefs } from "@/lib/mirror/crystal";
export type { CrystalView };
const KEY = "mirror:crystal-view";
type Stored = StoredPrefs;

interface State extends Stored {
  boot: () => void;
  setGlobal: (v: CrystalView) => void;
  setScope: (scope: string, v: CrystalView | null) => void;
}

const save = (s: Stored) => {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* closed storage — the choice lives for this visit */
  }
};

export const useCrystalPrefs = create<State>((set, get) => ({
  global: "crystal",
  scopes: {},
  boot: () => {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(KEY);
    } catch {
      /* nothing */
    }
    set(parsePrefs(raw));
  },
  setGlobal: (v) => {
    set({ global: v });
    save({ global: v, scopes: get().scopes });
  },
  setScope: (scope, v) => {
    const scopes = { ...get().scopes };
    if (v === null) delete scopes[scope];
    else scopes[scope] = v;
    set({ scopes });
    save({ global: get().global, scopes });
  },
}));

export function useCrystalView(scope: string): CrystalView {
  return useCrystalPrefs((s) => resolveView(s, scope));
}

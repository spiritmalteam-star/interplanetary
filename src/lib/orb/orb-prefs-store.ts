"use client";

/* THE ORB'S SETTINGS ON THIS DEVICE — the visitor's own choices: HUD on or off, music ducking, volume, fused scopes.
   Kept in localStorage. They are wishes: deriveOrbProfile() decides what the tier really allows. */

import { create } from "zustand";
import { DEFAULT_PREFERENCES, isOrbScope, type OrbPreferences, type OrbScope } from "./orb-profile";

const KEY = "rm.orb.prefs.v1";

function load(): OrbPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) || "null") as Partial<OrbPreferences> | null;
    if (!raw || typeof raw !== "object") return DEFAULT_PREFERENCES;
    return {
      hudModeEnabled: raw.hudModeEnabled === true,
      audioDuckingEnabled: raw.audioDuckingEnabled !== false,
      musicVolume: typeof raw.musicVolume === "number" ? raw.musicVolume : DEFAULT_PREFERENCES.musicVolume,
      duckLevel: typeof raw.duckLevel === "number" ? raw.duckLevel : DEFAULT_PREFERENCES.duckLevel,
      fusedScopes: Array.isArray(raw.fusedScopes) ? raw.fusedScopes.filter(isOrbScope).slice(0, 3) : [],
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function save(p: OrbPreferences) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* private mode or full storage: the choice holds for this visit only */
  }
}

interface OrbPrefsState {
  prefs: OrbPreferences;
  set: (patch: Partial<OrbPreferences>) => void;
  toggleFused: (s: OrbScope) => void;
}

export const useOrbPrefs = create<OrbPrefsState>((set, get) => ({
  prefs: load(),
  set: (patch) => {
    const prefs = { ...get().prefs, ...patch };
    save(prefs);
    set({ prefs });
  },
  toggleFused: (s) => {
    const cur = get().prefs.fusedScopes;
    const fusedScopes = cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s].slice(-3);
    get().set({ fusedScopes });
  },
}));

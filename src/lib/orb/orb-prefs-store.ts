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
      hudModeEnabled: raw.hudModeEnabled !== false, // the cables are on unless the visitor turned them off (founder, 2026-12-13)
      audioDuckingEnabled: raw.audioDuckingEnabled !== false,
      musicVolume: typeof raw.musicVolume === "number" ? raw.musicVolume : DEFAULT_PREFERENCES.musicVolume,
      duckLevel: typeof raw.duckLevel === "number" ? raw.duckLevel : DEFAULT_PREFERENCES.duckLevel,
      fusedScopes: Array.isArray(raw.fusedScopes) ? raw.fusedScopes.filter(isOrbScope).slice(0, 3) : [],
      darkHall: raw.darkHall === true,
      hallMusic: raw.hallMusic === "house" || raw.hallMusic === "mine" ? raw.hallMusic : "off",
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

/* THE HALL'S LIGHT — light by default; the darker hall is the visitor's choice. Written on <html> so every room (the chamber, the
   profile, the passage) follows it */
function applyHall(p: OrbPreferences) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.hall = p.darkHall ? "dark" : "light";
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

const initial = load();
applyHall(initial);

export const useOrbPrefs = create<OrbPrefsState>((set, get) => ({
  prefs: initial,
  set: (patch) => {
    const prefs = { ...get().prefs, ...patch };
    save(prefs);
    applyHall(prefs);
    set({ prefs });
  },
  toggleFused: (s) => {
    const cur = get().prefs.fusedScopes;
    const fusedScopes = cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s].slice(-3);
    get().set({ fusedScopes });
  },
}));

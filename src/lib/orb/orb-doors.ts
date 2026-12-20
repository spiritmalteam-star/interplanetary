"use client";

/* WHICH DOORS OF THE ORB'S RING ARE OPEN — asked once from /api/orb/profile, refreshed after a purchase or sign-in.
   Until the answer arrives every door looks open (the server still decides when a scope is asked). */

import { create } from "zustand";

interface OrbDoors {
  tier: string;
  enforced: boolean;
  open: string[] | null;
  /** may grow branches (members and the founder) — null until asked */
  branches: boolean | null;
  /** scopes open with a few answers a day outside the plan (founder, 2026-12-20): key → answers per day */
  trial: Record<string, number>;
  load: (force?: boolean) => Promise<void>;
  isOpen: (key: string) => boolean;
}

let inflight: Promise<void> | null = null;

export const useOrbDoors = create<OrbDoors>((set, get) => ({
  tier: "free",
  enforced: false,
  open: null,
  branches: null,
  trial: {},
  load: async (force = false) => {
    if (inflight && !force) return inflight;
    inflight = (async () => {
      try {
        const r = await fetch("/api/orb/profile", { cache: "no-store", credentials: "same-origin" });
        if (!r.ok) return;
        const d = (await r.json()) as { tier?: string; enforced?: boolean; open?: string[]; branches?: boolean; trial?: Record<string, number> };
        set({ tier: d.tier ?? "free", enforced: d.enforced === true, open: Array.isArray(d.open) ? d.open : null, branches: d.branches === true, trial: d.trial && typeof d.trial === "object" ? d.trial : {} });
      } catch {
        /* offline: keep what we had */
      }
    })();
    return inflight;
  },
  isOpen: (key) => {
    const { enforced, open } = get();
    return !enforced || !open || open.includes(key);
  },
}));

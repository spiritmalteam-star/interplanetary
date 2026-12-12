"use client";

import { create } from "zustand";
import { parseFragmentsFlag, type FragmentId } from "@/lib/mirror/fragments";

/* The fragments' own small memory: whether the surface is on (it is by
   default), whether the mosaic stands open, and which piece the chat is
   dressed in. It never owns the chat — the scope / workspace a piece
   opens lives in the mirror store, exactly as before. */
interface FragmentState {
  enabled: boolean;
  open: boolean;
  active: FragmentId | null;
  /** what the field stood on before a piece was entered (restored on the way back) */
  prior: { scope: string | null };
  boot: () => void;
  openMosaic: () => void;
  closeMosaic: () => void;
  enter: (id: FragmentId, priorScope: string | null) => void;
  leave: () => void;
  /** the scope was left by ordinary navigation: take the piece off, leave the mosaic shut */
  release: () => void;
}

/* THE CENTRAL MIRROR IS THE HOME (founder, 2026-12-12) — the mosaic is hidden entirely for now: entering reflectme.space opens the
   central Mirror (the chamber) at once, and every way that used to lead to the mosaic leads home to the chamber instead. The mosaic's
   code, pieces and rooms stay in the house untouched (its essence is being drawn into the Orb); set this to false to show it again. */
export const MOSAIC_HIDDEN = true;
export const HOME_FRAGMENT: FragmentId = "mirror-core";

/* (before 2026-12-12) THE MOSAIC IS THE ENTRANCE — the founder's word: entering the website IS
   the mirror mosaic itself; the visit opens on the fourteen pieces (no
   diamond to press first, no chat standing before it). A worn piece lays
   the chat open beneath its own light, and the way back returns to the
   mosaic — the mosaic is the home. The conventional landing stays reachable
   by name (?landing=1); ?mosaic=0, a room deep link or rested fragments
   (the remembered choice) may still stand the mosaic down. boot() reads
   ?fragments=0 / the stored choice and may rest the surface. */
export const useFragments = create<FragmentState>((set) => ({
  enabled: true,
  open: !MOSAIC_HIDDEN,
  active: MOSAIC_HIDDEN ? HOME_FRAGMENT : null,
  prior: { scope: null },
  boot: () => {
    /* a new key: the earlier switch wrote "0" for everyone who simply
       visited, which must never read as a choice to rest the fragments */
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem("mirror:fragments:v2");
    } catch {
      /* closed storage — the url alone decides */
    }
    const search = window.location.search;
    const on = parseFragmentsFlag(search, stored);
    if (/[?&]fragments=/.test(search)) {
      try {
        window.localStorage.setItem("mirror:fragments:v2", on ? "1" : "0");
      } catch {
        /* nothing to keep */
      }
    }
    /* THE MOSAIC AS THE ENTRANCE: it stands open by default — the visit
       begins on the pieces, never on the bare chat. A deep link to a room,
       to the conventional landing, or ?mosaic=0 rests it (that room or that
       page is what was asked for by name). */
    const direct = /[?&](room|landing)=/.test(search) || /[?&]mosaic=0\b/.test(search);
    if (MOSAIC_HIDDEN) {
      /* home is the central Mirror; a room asked for by name (?room=) or the conventional landing still opens as asked */
      set({ enabled: on, open: false, active: on && !direct ? HOME_FRAGMENT : null });
      return;
    }
    set({ enabled: on, open: on && !direct });
  },
  /* while the mosaic is hidden, every call to open it leads home to the central Mirror */
  openMosaic: () => set(MOSAIC_HIDDEN ? { open: false, active: HOME_FRAGMENT } : { open: true }),
  closeMosaic: () => set({ open: false }),
  enter: (id, priorScope) => set({ active: id, open: false, prior: { scope: priorScope } }),
  leave: () => set(MOSAIC_HIDDEN ? { active: HOME_FRAGMENT, open: false } : { active: null, open: true }),
  release: () => set(MOSAIC_HIDDEN ? { active: HOME_FRAGMENT } : { active: null }),
}));

/* QA hook: a probe that defines window.__QA_HOOKS__ before load may watch this store (nothing is exposed otherwise) */
if (typeof window !== "undefined") {
  const hooks = (window as unknown as { __QA_HOOKS__?: Record<string, unknown> }).__QA_HOOKS__;
  if (hooks) hooks.fragments = useFragments;
}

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

/* THE MOSAIC IS THE ENTRANCE (restored) — the visit opens on the Mirror's own fragments; closing the mosaic (or ?mosaic=0) leaves the open Main Mirror chat, where one can begin at once. The mosaic of
   worlds (the original entrance) stands one touch away behind the crystal at the corner, opens by ?mosaic=1, and is
   where the way back from any world returns. boot() reads ?fragments=0 / the stored choice and may rest the surface. */
export const useFragments = create<FragmentState>((set) => ({
  enabled: true,
  open: true,
  active: null,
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
    /* ?mosaic=1 — the mosaic open on arrival (shared links, the way the QA probes walk in) */
    /* THE MOSAIC IS THE ENTRANCE: the visit opens on the Mirror's own fragments. A deep link to a room or to the
       conventional landing, or ?mosaic=0, opens the chat directly instead. */
    const direct = /[?&](room|landing)=/.test(search) || /[?&]mosaic=0\b/.test(search);
    set({ enabled: on, open: on && !direct });
  },
  openMosaic: () => set({ open: true }),
  closeMosaic: () => set({ open: false }),
  enter: (id, priorScope) => set({ active: id, open: false, prior: { scope: priorScope } }),
  leave: () => set({ active: null, open: true }),
  release: () => set({ active: null }),
}));

/* QA hook: a probe that defines window.__QA_HOOKS__ before load may watch this store (nothing is exposed otherwise) */
if (typeof window !== "undefined") {
  const hooks = (window as unknown as { __QA_HOOKS__?: Record<string, unknown> }).__QA_HOOKS__;
  if (hooks) hooks.fragments = useFragments;
}

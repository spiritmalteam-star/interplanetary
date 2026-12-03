"use client";

import { create } from "zustand";
import { parseFragmentsFlag, type FragmentId } from "@/lib/mirror/fragments";

/* The fragments' own small memory: whether the surface is switched on,
   whether the mosaic stands open, and which piece the chat is dressed in.
   It never owns the chat — the scope / workspace the piece opens lives
   in the mirror store, exactly as before. */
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
}

export const useFragments = create<FragmentState>((set) => ({
  enabled: false,
  open: false,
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
    set({ enabled: on });
  },
  openMosaic: () => void;
  closeMosaic: () => void;
  enter: (id: FragmentId, priorScope: string | null) => void;
  leave: () => void;
}

export const useFragments = create<FragmentState>((set) => ({
  enabled: false,
  open: false,
  active: null,
  prior: { scope: null },
  boot: () => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem("mirror:fragments");
    } catch {
      /* closed storage — the url alone decides */
    }
    const on = parseFragmentsFlag(window.location.search, stored);
    try {
      window.localStorage.setItem("mirror:fragments", on ? "1" : "0");
    } catch {
      /* nothing to keep */
    }
    set({ enabled: on });
  },
  openMosaic: () => set({ open: true }),
  closeMosaic: () => set({ open: false }),
  enter: (id, priorScope) => set({ active: id, open: false, prior: { scope: priorScope } }),
  leave: () => set({ active: null, open: true }),
}));

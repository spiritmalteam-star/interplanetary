"use client";

/* ------------------------------------------------------------------ */
/*  THE MIRROR'S OWN MODE — Pure Mirror or Expanded Mirror.             */
/*                                                                      */
/*  THE OWNER'S DIRECTIVE (§5): one discreet constellation switch in    */
/*  the conversation interface; the choice persists across sessions;   */
/*  turning it off hides the workspaces but never deletes their saved  */
/*  state; the mirror never imposes.                                    */
/*                                                                      */
/*  A deliberately tiny dependency-free store (the hyperxLiveStream     */
/*  pattern): readable from plain client code (the request bodies)     */
/*  and subscribable from React — no provider, no re-render storms.    */
/* ------------------------------------------------------------------ */

import { useSyncExternalStore } from "react";

export type MirrorMode = "expanded" | "pure";

const KEY = "mirror:constellation-mode";

let current: MirrorMode | null = null;
const listeners = new Set<() => void>();

function read(): MirrorMode {
  if (current) return current;
  try {
    const v = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    current = v === "pure" ? "pure" : "expanded";
  } catch {
    current = "expanded";
  }
  return current;
}

/** Plain read for request bodies and non-React code (SSR-safe). */
export function readMirrorMode(): MirrorMode {
  return typeof window === "undefined" ? "expanded" : read();
}

/** The visitor's own switch — hides the constellation when pure,
    touches no saved state. */
export function writeMirrorMode(mode: MirrorMode): void {
  current = mode;
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    /* a refused keep keeps the session's choice only */
  }
  listeners.forEach((l) => l());
  try {
    window.dispatchEvent(new CustomEvent("mirror-mode-changed"));
  } catch {
    /* no window, no announcement */
  }
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  /* another tab's switch counts too */
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      current = null;
      l();
    }
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

/** React's own reader — one hook, no context. */
export function useMirrorMode(): MirrorMode {
  return useSyncExternalStore(subscribe, read, () => "expanded" as const);
}

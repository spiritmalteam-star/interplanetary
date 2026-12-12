"use client";

/* ------------------------------------------------------------------ */
/*  AUTOMATIC PERFORMANCE MODE — the house dresses for the room.       */
/*                                                                     */
/*  High-capability devices receive the full living presentation;      */
/*  weaker ones receive the lightweight alternatives automatically —   */
/*  while every interaction, every word and every creation tool stays  */
/*  exactly as reachable as before (protocol 8). Text readability and  */
/*  necessary functions are never reduced; only the expensive          */
/*  decoration bends.                                                  */
/*                                                                     */
/*  The tier is computed once from the device's own honest signals —   */
/*  the visitor never configures anything. `prefers-reduced-motion`    */
/*  keeps its own separate law (the stronger one): it silences         */
/*  animation entirely, while a tier only lightens it.                 */
/* ------------------------------------------------------------------ */

import { create } from "zustand";

export type PerfTier = "high" | "balanced" | "eco";

/** The visitor's own word about the living visuals ("light" or "full"); null = decided by the device. */
export type VisualsChoice = "light" | "full" | null;

interface PerfState {
  tier: PerfTier;
  reducedMotion: boolean;
  /** LIGHT VISUALS — the liquid WebGL backdrops, the mosaic's swim and the music equalizers rest; words and tools stay whole */
  lite: boolean;
  choice: VisualsChoice;
}

const VISUALS_KEY = "mirror:visuals";

function readChoice(): VisualsChoice {
  try {
    const v = window.localStorage.getItem(VISUALS_KEY);
    return v === "light" || v === "full" ? v : null;
  } catch {
    return null;
  }
}

/* phones heat first: a touch screen whose short side is a phone's, a device that admits 4 GB or less, a data saver, or reduced motion
   all take the light visuals unless the visitor chose the full ones */
function liteFor(base: { tier: PerfTier; reducedMotion: boolean }, choice: VisualsChoice): boolean {
  if (choice === "light") return true;
  if (choice === "full") return false;
  if (base.tier === "eco" || base.reducedMotion) return true;
  try {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const short = Math.min(window.screen?.width ?? 9999, window.screen?.height ?? 9999);
    if (coarse && short < 820) return true;
  } catch {
    /* quiet */
  }
  return false;
}

function compute(): PerfState {
  if (typeof window === "undefined") return { tier: "high", reducedMotion: false, lite: false, choice: null };
  const base = computeBase();
  const choice = readChoice();
  return { ...base, choice, lite: liteFor(base, choice) };
}

function computeBase(): { tier: PerfTier; reducedMotion: boolean } {
  let reduced = false;
  try {
    reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    /* quiet */
  }
  try {
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    const cores = nav.hardwareConcurrency ?? 8;
    const mem = typeof nav.deviceMemory === "number" ? nav.deviceMemory : undefined;
    const saveData = nav.connection?.saveData === true;
    /* data-saver visitors and small machines take the light path;
       generous machines take the full one; the rest walk balanced */
    if (saveData || cores <= 4 || (mem !== undefined && mem <= 4)) {
      return { tier: "eco", reducedMotion: reduced };
    }
    if (cores >= 8 && (mem === undefined || mem >= 8)) {
      return { tier: "high", reducedMotion: reduced };
    }
    return { tier: "balanced", reducedMotion: reduced };
  } catch {
    return { tier: "balanced", reducedMotion: reduced };
  }
}

export const usePerfMode = create<PerfState>()(compute);

/** One imperative read for non-reactive spots (effects, engines). */
export function perfTier(): PerfTier {
  return usePerfMode.getState().tier;
}

export function perfEco(): boolean {
  return usePerfMode.getState().tier === "eco";
}

export function perfLite(): boolean {
  return usePerfMode.getState().lite;
}

/** The visitor's own switch: light, full, or back to the device's own measure. */
export function setVisualsChoice(choice: VisualsChoice): void {
  try {
    if (choice) window.localStorage.setItem(VISUALS_KEY, choice);
    else window.localStorage.removeItem(VISUALS_KEY);
  } catch {
    /* the keep stays closed: the choice lives for this page */
  }
  const st = usePerfMode.getState();
  usePerfMode.setState({ choice, lite: liteFor(st, choice) });
  applyPerfAttribute();
}

export function perfReducedMotion(): boolean {
  return usePerfMode.getState().reducedMotion;
}

/** A data attribute on the root — the CSS's own honest signal, so
    stylesheets can dress the eco room without re-rendering React. */
export function applyPerfAttribute(): void {
  if (typeof document === "undefined") return;
  const { tier, lite } = usePerfMode.getState();
  if (lite) document.documentElement.dataset.lite = "1";
  else delete document.documentElement.dataset.lite;
  if (tier === "eco") document.documentElement.dataset.perf = "eco";
  else if (tier === "high") document.documentElement.dataset.perf = "high";
  else delete document.documentElement.dataset.perf;
}

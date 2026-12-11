"use client";

import { useSyncExternalStore } from "react";

/* ------------------------------------------------------------------ */
/*  THE MIX PLAYER — the Aether Mix's own voice, apart from the app.   */
/*                                                                     */
/*  One <audio> element and one analyser that belong to the mix alone  */
/*  (never the app's glass sounds, never another room's player). It    */
/*  lives in module scope, so a mix keeps playing while the visitor    */
/*  walks to other realms; the dock shows a small indicator with a     */
/*  pause hand. Starting the mix rests any other audio element, so two */
/*  songs never stand at once. Songs that land while the mix is        */
/*  weaving are appended to the queue and the set flows on by itself.  */
/* ------------------------------------------------------------------ */

export interface MixTrack {
  id: string;
  title: string;
  url: string;
}

interface MixState {
  queue: MixTrack[];
  index: number;
  playing: boolean;
  time: number;
  duration: number;
  /** the job whose songs the mix follows as they land */
  followJobId: string | null;
  /** the queue ended and more is still being woven — the next song to land plays by itself */
  waiting: boolean;
  /** the visitor stands in the Aether Mix room (the dock rests then) */
  roomOpen: boolean;
}

let state: MixState = { queue: [], index: -1, playing: false, time: 0, duration: 0, followJobId: null, waiting: false, roomOpen: false };
const listeners = new Set<() => void>();
function set(patch: Partial<MixState>): void {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

let audio: HTMLAudioElement | null = null;
let ctx: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let bins: Uint8Array<ArrayBuffer> | null = null;

function ensureAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (audio) return audio;
  const a = new Audio();
  a.preload = "auto";
  a.setAttribute("data-mix-player", "true");
  a.addEventListener("timeupdate", () => set({ time: a.currentTime }));
  a.addEventListener("loadedmetadata", () => set({ duration: Number.isFinite(a.duration) ? a.duration : 0 }));
  a.addEventListener("play", () => set({ playing: true }));
  a.addEventListener("pause", () => set({ playing: false }));
  a.addEventListener("ended", () => next(true));
  a.addEventListener("error", () => next(true));
  audio = a;
  return a;
}

function wire(): void {
  if (ctx || !audio || typeof window === "undefined") return;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  try {
    ctx = new AC();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.82;
    const src = ctx.createMediaElementSource(audio);
    src.connect(analyser);
    analyser.connect(ctx.destination);
    bins = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
  } catch {
    ctx = null;
    analyser = null;
  }
}

/** rest every other audio element (the chamber's older players); the mix stands alone */
function restOthers(): void {
  if (typeof document === "undefined") return;
  document.querySelectorAll("audio").forEach((el) => {
    if (el !== audio && !el.paused) el.pause();
  });
}

function load(i: number, autoplay: boolean): void {
  const a = ensureAudio();
  const t = state.queue[i];
  if (!a || !t) return;
  set({ index: i, time: 0, duration: 0, waiting: false });
  a.src = t.url;
  a.load();
  if (autoplay) {
    restOthers();
    wire();
    void ctx?.resume();
    void a.play().catch(() => set({ playing: false }));
  }
}

export function playQueue(tracks: MixTrack[], at = 0): void {
  if (tracks.length === 0) return;
  set({ queue: tracks, index: -1 });
  load(Math.max(0, Math.min(at, tracks.length - 1)), true);
}

/** songs that landed after the queue was made join it; if the set had run out waiting for them, the next one plays */
export function appendTracks(tracks: MixTrack[]): void {
  const known = new Set(state.queue.map((t) => t.id));
  const fresh = tracks.filter((t) => !known.has(t.id));
  if (fresh.length === 0) return;
  const queue = [...state.queue, ...fresh];
  const resume = state.waiting;
  set({ queue });
  if (resume) load(state.index + 1, true);
}

export function next(fromEnd = false): void {
  const i = state.index + 1;
  if (i < state.queue.length) load(i, true);
  else if (fromEnd) set({ playing: false, waiting: state.followJobId !== null });
}

export function prev(): void {
  const a = ensureAudio();
  if (a && a.currentTime > 4) {
    a.currentTime = 0;
    return;
  }
  if (state.index > 0) load(state.index - 1, true);
}

export function toggle(): void {
  const a = ensureAudio();
  if (!a || state.queue.length === 0) return;
  if (a.paused) {
    restOthers();
    wire();
    void ctx?.resume();
    void a.play().catch(() => undefined);
  } else a.pause();
}

export function seek(frac: number): void {
  const a = ensureAudio();
  if (a && Number.isFinite(a.duration)) a.currentTime = Math.max(0, Math.min(1, frac)) * a.duration;
}

export function stopMix(): void {
  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }
  set({ queue: [], index: -1, playing: false, time: 0, duration: 0, followJobId: null, waiting: false });
}

export function followJob(jobId: string | null): void {
  set({ followJobId: jobId });
}

export function setMixRoomOpen(open: boolean): void {
  set({ roomOpen: open });
}

/** the loudness of the moment in three bands (0..1) — bass, mids, highs; all zero while silent */
export function readMixLevels(): { bass: number; mid: number; high: number; all: number } {
  if (!analyser || !bins || !state.playing) return { bass: 0, mid: 0, high: 0, all: 0 };
  analyser.getByteFrequencyData(bins);
  const band = (a: number, b: number) => {
    let s = 0;
    for (let i = a; i < b; i++) s += bins![i];
    return s / ((b - a) * 255);
  };
  const bass = band(1, 8);
  const mid = band(8, 48);
  const high = band(48, 140);
  return { bass, mid, high, all: (bass * 1.4 + mid + high * 0.8) / 3.2 };
}

/** the spectrum of the moment as n bands (0..1), low to high on a gentle curve — all zero while silent */
export function readMixSpectrum(n: number): number[] {
  const out = new Array<number>(n).fill(0);
  if (!analyser || !bins || !state.playing) return out;
  analyser.getByteFrequencyData(bins);
  const top = Math.min(bins.length, 170);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(Math.pow(i / n, 1.6) * (top - 2)) + 1;
    const b = Math.max(a + 1, Math.floor(Math.pow((i + 1) / n, 1.6) * (top - 2)) + 2);
    let sum = 0;
    for (let j = a; j < b; j++) sum += bins[j];
    out[i] = Math.min(1, (sum / ((b - a) * 255)) * 1.25);
  }
  return out;
}

export function useMixPlayer(): MixState & { current: MixTrack | null } {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  return { ...s, current: s.queue[s.index] ?? null };
}

export const getMixState = (): MixState => state;

"use client";

/* THE ONE PLAYER (founder, 2026-12-13): music made in the Aether plays inside the chat, and the playlist plays in
   the Aether and in HealX. There is ONE audio element for the whole house, so two songs never sound at once.
   Leaving those scopes stops it. It keeps playing when the visitor switches to another app or locks the screen
   (an <audio> element with the system's media controls — the Media Session). */

import { create } from "zustand";

export type PlayTrack = { id: string; title: string; url: string };

type PlayerState = {
  current: PlayTrack | null;
  playing: boolean;
  /** 0..1 of the current song */
  progress: number;
  queue: PlayTrack[];
  play: (track: PlayTrack, queue?: PlayTrack[]) => void;
  toggle: () => void;
  next: () => void;
  stop: () => void;
};

let audio: HTMLAudioElement | null = null;

function el(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!audio) {
    audio = new Audio();
    audio.preload = "auto";
    audio.setAttribute("playsinline", "true");
    audio.addEventListener("timeupdate", () => {
      const a = audio!;
      const p = a.duration > 0 ? a.currentTime / a.duration : 0;
      if (Math.abs(p - useMusicPlayer.getState().progress) > 0.005) useMusicPlayer.setState({ progress: p });
    });
    audio.addEventListener("play", () => useMusicPlayer.setState({ playing: true }));
    audio.addEventListener("pause", () => useMusicPlayer.setState({ playing: false }));
    audio.addEventListener("ended", () => useMusicPlayer.getState().next());
  }
  return audio;
}

function mediaSession(track: PlayTrack | null) {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  const ms = navigator.mediaSession;
  if (!track) {
    ms.metadata = null;
    return;
  }
  try {
    ms.metadata = new MediaMetadata({ title: track.title, artist: "ReflectMe", artwork: [{ src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" }] });
    ms.setActionHandler("play", () => void el()?.play());
    ms.setActionHandler("pause", () => el()?.pause());
    ms.setActionHandler("nexttrack", () => useMusicPlayer.getState().next());
    ms.setActionHandler("stop", () => useMusicPlayer.getState().stop());
  } catch {
    /* an older browser keeps the plain controls */
  }
}

export const useMusicPlayer = create<PlayerState>((set, get) => ({
  current: null,
  playing: false,
  progress: 0,
  queue: [],
  play: (track, queue) => {
    const a = el();
    if (!a) return;
    if (get().current?.id === track.id) {
      void a.play().catch(() => undefined);
      return;
    }
    a.pause();
    a.src = track.url;
    set({ current: track, progress: 0, queue: queue ?? get().queue });
    mediaSession(track);
    void a.play().catch(() => set({ playing: false }));
  },
  toggle: () => {
    const a = el();
    if (!a || !get().current) return;
    if (a.paused) void a.play().catch(() => undefined);
    else a.pause();
  },
  next: () => {
    const { queue, current } = get();
    const i = current ? queue.findIndex((t) => t.id === current.id) : -1;
    const nxt = i >= 0 ? queue[i + 1] : undefined;
    if (nxt) get().play(nxt);
    else {
      set({ playing: false, progress: 0 });
    }
  },
  stop: () => {
    const a = el();
    if (a) {
      a.pause();
      a.removeAttribute("src");
      a.load();
    }
    mediaSession(null);
    set({ current: null, playing: false, progress: 0 });
  },
}));

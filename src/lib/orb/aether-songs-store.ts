"use client";

/* THE AETHER'S SONGS (founder, 2026-12-13): when the visitor writes in the Aether, the Mirror answers AND composes a song
   from those words with the sound panel's choices. The song appears inside the chat, rendering until it is ready.
   Every finished song lands on the visitor's own shelf (their profile) by itself — the playlist above the chat reads it. */

import { create } from "zustand";
import { aetherCivilization, aetherStudio, type AetherTune } from "./scope-tune";

export type SongTrack = { id: string; title: string; status: string; audioUrl: string | null };
export type Song = {
  /** the generation's id once the engine accepted it */
  jobId: string | null;
  localId: string;
  prompt: string;
  at: number;
  status: "asking" | "rendering" | "ready" | "failed";
  tracks: SongTrack[];
  /** a plain reason when it could not be made (credits, sign-in, the engine resting) */
  error?: string;
  needCredits?: boolean;
};

type JobView = { id: string; status: string; tracks: SongTrack[] };

const KEY = "rm.aether.songs.v1";
const KEEP = 30;

function save(songs: Song[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(songs.slice(-KEEP)));
  } catch {
    /* a private window keeps them for this visit */
  }
}

function statusOf(job: JobView): Song["status"] {
  const tr = job.tracks ?? [];
  if (tr.some((t) => t.status === "ready" && t.audioUrl)) return "ready";
  if (tr.length && tr.every((t) => t.status === "failed")) return "failed";
  if (job.status === "failed") return "failed";
  return "rendering";
}

type SongsState = {
  songs: Song[];
  shelf: SongTrack[];
  loaded: boolean;
  hydrate: () => void;
  compose: (prompt: string, tune: AetherTune, language: string) => Promise<void>;
  refreshShelf: () => Promise<void>;
};

const polling = new Set<string>();

export const useAetherSongs = create<SongsState>((set, get) => {
  const patch = (localId: string, p: Partial<Song>) => {
    const songs = get().songs.map((s) => (s.localId === localId ? { ...s, ...p } : s));
    set({ songs });
    save(songs);
  };

  const follow = (localId: string, jobId: string) => {
    if (polling.has(jobId)) return;
    polling.add(jobId);
    let tries = 0;
    const tick = async () => {
      tries++;
      try {
        const res = await fetch(`/api/music/generate?jobId=${encodeURIComponent(jobId)}`, { cache: "no-store" });
        const data = (await res.json().catch(() => ({}))) as { job?: JobView };
        if (data.job) {
          const st = statusOf(data.job);
          patch(localId, { status: st, tracks: data.job.tracks });
          if (st === "ready" || st === "failed") {
            polling.delete(jobId);
            if (st === "ready") void get().refreshShelf();
            return;
          }
        }
      } catch {
        /* the next breath tries again */
      }
      /* a song takes one to four minutes; the shelf keeps it if the visitor leaves before */
      if (tries < 90) window.setTimeout(tick, tries < 10 ? 5000 : 9000);
      else polling.delete(jobId);
    };
    window.setTimeout(tick, 4000);
  };

  return {
    songs: [],
    shelf: [],
    loaded: false,
    hydrate: () => {
      if (get().loaded || typeof window === "undefined") return;
      let songs: Song[] = [];
      try {
        songs = JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as Song[];
      } catch {
        songs = [];
      }
      set({ songs, loaded: true });
      for (const s of songs) if (s.jobId && (s.status === "rendering" || s.status === "asking")) follow(s.localId, s.jobId);
    },
    refreshShelf: async () => {
      try {
        const res = await fetch("/api/music/shelf", { cache: "no-store" });
        const data = (await res.json().catch(() => ({}))) as { jobs?: JobView[] };
        const shelf: SongTrack[] = [];
        for (const j of data.jobs ?? []) for (const t of j.tracks ?? []) if (t.status === "ready" && t.audioUrl) shelf.push(t);
        set({ shelf });
      } catch {
        /* the shelf rests; the playlist keeps what it had */
      }
    },
    compose: async (prompt, tune, language) => {
      const localId = Math.random().toString(36).slice(2, 10);
      const song: Song = { jobId: null, localId, prompt: prompt.slice(0, 300), at: Date.now(), status: "asking", tracks: [] };
      const songs = [...get().songs, song];
      set({ songs });
      save(songs);
      try {
        const res = await fetch("/api/music/generate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            mode: "aether",
            intention: prompt.slice(0, 600),
            civilization: aetherCivilization(tune),
            studio: aetherStudio(tune),
            instrumental: !tune.lyrics,
            language,
            count: 1,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { job?: JobView; error?: string; code?: string };
        if (res.ok && data.job) {
          patch(localId, { jobId: data.job.id, status: statusOf(data.job), tracks: data.job.tracks });
          follow(localId, data.job.id);
          return;
        }
        if (res.status === 402 || data.error === "INSUFFICIENT_CREDITS")
          patch(localId, { status: "failed", needCredits: true, error: "Not enough credits for a song." });
        else if (res.status === 503 && data.code === "shelf_unavailable") patch(localId, { status: "failed", error: "Sign in to keep your songs, then try again." });
        else if (res.status === 429) patch(localId, { status: "failed", error: "One breath — then ask for the song again." });
        else patch(localId, { status: "failed", error: "The song could not be made just now. Try again in a moment." });
      } catch {
        patch(localId, { status: "failed", error: "The line is quiet just now — try again in a moment." });
      }
    },
  };
});

"use client";

/* THE AETHER'S SONGS (founder, 2026-12-13): when the visitor writes in the Aether, the Mirror answers AND composes a song
   from those words with the sound panel's choices. The song appears inside the chat, rendering until it is ready.
   Every finished song lands on the visitor's own shelf (their profile) by itself — the playlist above the chat reads it. */

import { create } from "zustand";
import { aetherCivilization, aetherCount, aetherStudio, type AetherTune } from "./scope-tune";
import { useMusicPlayer, type PlayTrack } from "./music-player-store";

export type SongTrack = { id: string; title: string; status: string; audioUrl: string | null };
export type Song = {
  /** the generation's id once the engine accepted it */
  jobId: string | null;
  localId: string;
  prompt: string;
  at: number;
  /** songs in this ask: 1, 3 or 6 */
  count?: number;
  status: "asking" | "rendering" | "ready" | "failed";
  tracks: SongTrack[];
  /** a plain reason when it could not be made (credits, sign-in, the engine resting) */
  error?: string;
  needCredits?: boolean;
};

type JobView = { id: string; status: string; tracks: (SongTrack & { index?: number })[] };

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

  /* songs that just became ready join the one player's queue in their order (the first of a fresh set starts by itself) */
  const announce = (localId: string, before: SongTrack[], after: SongTrack[], autoplay: boolean) => {
    const was = new Set(before.filter((t) => t.status === "ready" && t.audioUrl).map((t) => t.id));
    const size = after.length;
    const landed: PlayTrack[] = after
      .map((t, i) => ({ t, i }))
      .filter(({ t }) => t.status === "ready" && t.audioUrl && !was.has(t.id))
      .map(({ t, i }) => ({ id: t.id, title: t.title || "Untitled", url: t.audioUrl!, setId: localId, setIndex: i, setSize: size }));
    if (landed.length) useMusicPlayer.getState().arrive(landed, autoplay);
  };

  const follow = (localId: string, jobId: string, autoplay = false) => {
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
          const prior = get().songs.find((x) => x.localId === localId)?.tracks ?? [];
          const tracks = [...data.job.tracks].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
          /* a set is "ready" only when no song of it is still being composed */
          const stillComposing = tracks.some((t) => t.status === "pending" || t.status === "rendering");
          const status: Song["status"] = st === "ready" && stillComposing ? "rendering" : st;
          patch(localId, { status, tracks });
          announce(localId, prior, tracks, autoplay);
          if (status === "ready" || status === "failed") {
            polling.delete(jobId);
            void get().refreshShelf();
            return;
          }
          if (st === "ready") void get().refreshShelf();
        }
      } catch {
        /* the next breath tries again */
      }
      /* a song takes one to four minutes; the shelf keeps it if the visitor leaves before */
      if (tries < 150) window.setTimeout(tick, tries < 40 ? 4000 : 8000);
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
      const count = aetherCount(tune);
      const song: Song = { jobId: null, localId, prompt: prompt.slice(0, 300), at: Date.now(), status: "asking", tracks: [], count };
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
            count,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { job?: JobView; error?: string; code?: string };
        if (res.ok && data.job) {
          patch(localId, { jobId: data.job.id, status: statusOf(data.job), tracks: data.job.tracks });
          follow(localId, data.job.id, true);
          return;
        }
        if (res.status === 402 || data.error === "INSUFFICIENT_CREDITS")
          patch(localId, { status: "failed", needCredits: true, error: "Not enough credits for a song." });
        else if (res.status === 503 && data.code === "shelf_unavailable") patch(localId, { status: "failed", error: "Sign in to keep your songs, then try again." });
        else if (data.code === "makers_resting") patch(localId, { status: "failed", error: "Songs can't be created at the moment. Nothing was charged." });
        else if (res.status === 401) patch(localId, { status: "failed", error: "Sign in to keep your songs, then try again." });
        else if (res.status === 501 || data.code === "nokey") patch(localId, { status: "failed", error: "The music engine is not switched on yet." });
        else if (res.status === 429) patch(localId, { status: "failed", error: "One breath — then ask for the song again." });
        else patch(localId, { status: "failed", error: "The song could not be made just now. Try again in a moment." });
      } catch {
        patch(localId, { status: "failed", error: "The line is quiet just now — try again in a moment." });
      }
    },
  };
});

"use client";

/* THE ONE PLAYER (founder, 2026-12-13): music made in the Aether plays inside the chat, and the playlist plays in
   the Aether and in HealX. There is ONE audio element for the whole house, so two songs never sound at once.
   Leaving those scopes stops it. It keeps playing when the visitor switches to another app or locks the screen
   (an <audio> element with the system's media controls — the Media Session).
   A SET of songs (3 or 6) plays as it arrives: the first ready song starts, every later one joins the queue the
   moment it is ready, and if the music reaches the end before the next song has landed, it waits and plays it then. */

import { create } from "zustand";

export type PlayTrack = { id: string; title: string; url: string; setId?: string; setIndex?: number; setSize?: number };

type PlayerState = {
  current: PlayTrack | null;
  playing: boolean;
  /** seconds */
  time: number;
  duration: number;
  volume: number;
  /** a voice speaks (a live call, the Mirror aloud): the music steps back to this share of its volume — the voice comes first */
  duck: number;
  setDuck: (share: number) => void;
  queue: PlayTrack[];
  /** the queue ran out while more songs of the set are still being composed: play the next one as soon as it lands */
  waiting: boolean;
  /** off · all (the list starts again) · one (this song again) */
  repeat: "off" | "all" | "one";
  cycleRepeat: () => void;
  play: (track: PlayTrack, queue?: PlayTrack[]) => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (fraction: number) => void;
  setVolume: (v: number) => void;
  /** songs of a set that just became ready: added to the queue in their order (and started when nothing plays) */
  arrive: (tracks: PlayTrack[], autoplay: boolean) => void;
  stop: () => void;
  /** pause and keep the song (a new experience begins): nothing plays again until the visitor presses play */
  pause: () => void;
};

let audio: HTMLAudioElement | null = null;

/* NO PAUSE BETWEEN SONGS (founder, 2026-12-29): the next song is brought to the device while the last half minute of this one
   plays, so the one player starts it at once. If that fails, it is streamed as before. */
let ahead: { id: string; href: string | null } | null = null;
function fetchAhead(a: HTMLAudioElement) {
  if (!(a.duration > 0) || a.duration - a.currentTime > 30) return;
  const { queue, current, repeat } = useMusicPlayer.getState();
  if (repeat === "one" || !current) return;
  const i = queue.findIndex((t) => t.id === current.id);
  const nxt = queue[i + 1] ?? (repeat === "all" ? queue[0] : undefined);
  if (!nxt || nxt.id === current.id || ahead?.id === nxt.id) return;
  dropAhead();
  const mine: { id: string; href: string | null } = { id: nxt.id, href: null };
  ahead = mine;
  void fetch(nxt.url)
    .then((r) => (r.ok ? r.blob() : null))
    .then((b) => {
      if (b && ahead === mine) mine.href = URL.createObjectURL(b);
    })
    .catch(() => undefined);
}
function dropAhead() {
  if (ahead?.href) URL.revokeObjectURL(ahead.href);
  ahead = null;
}

function el(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!audio) {
    audio = new Audio();
    audio.preload = "auto";
    audio.setAttribute("playsinline", "true");
    audio.addEventListener("timeupdate", () => {
      const a = audio!;
      if (Math.abs(a.currentTime - useMusicPlayer.getState().time) >= 0.25) useMusicPlayer.setState({ time: a.currentTime });
      positionState();
      fetchAhead(a);
    });
    audio.addEventListener("loadedmetadata", () => useMusicPlayer.setState({ duration: Number.isFinite(audio!.duration) ? audio!.duration : 0 }));
    audio.addEventListener("play", () => useMusicPlayer.setState({ playing: true }));
    audio.addEventListener("pause", () => useMusicPlayer.setState({ playing: false }));
    audio.addEventListener("ended", () => {
      const st = useMusicPlayer.getState();
      if (st.repeat === "one" && audio) {
        audio.currentTime = 0;
        void audio.play().catch(() => undefined);
        return;
      }
      st.next();
    });
  }
  return audio;
}

/* the music glides to a new level over a third of a second (a duck never jumps) */
let glideTimer = 0;
function glide(to: number) {
  const a = audio;
  if (!a) return;
  window.clearInterval(glideTimer);
  const from = a.volume;
  const t0 = performance.now();
  glideTimer = window.setInterval(() => {
    const p = Math.min(1, (performance.now() - t0) / 350);
    a.volume = Math.max(0, Math.min(1, from + (to - from) * p));
    if (p >= 1) window.clearInterval(glideTimer);
  }, 30);
}

function positionState() {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator) || !audio) return;
  try {
    if (audio.duration > 0 && Number.isFinite(audio.duration))
      navigator.mediaSession.setPositionState({ duration: audio.duration, position: Math.min(audio.currentTime, audio.duration), playbackRate: 1 });
  } catch {
    /* older browsers keep the plain controls */
  }
}

function mediaSession(track: PlayTrack | null) {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  const ms = navigator.mediaSession;
  if (!track) {
    ms.metadata = null;
    return;
  }
  try {
    ms.metadata = new MediaMetadata({
      title: track.title,
      artist: "ReflectMe · Aether",
      artwork: [{ src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" }],
    });
    ms.setActionHandler("play", () => void el()?.play());
    ms.setActionHandler("pause", () => el()?.pause());
    ms.setActionHandler("nexttrack", () => useMusicPlayer.getState().next());
    ms.setActionHandler("previoustrack", () => useMusicPlayer.getState().prev());
    ms.setActionHandler("seekto", (d) => {
      const a = el();
      if (a && typeof d.seekTime === "number") a.currentTime = d.seekTime;
    });
    ms.setActionHandler("stop", () => useMusicPlayer.getState().stop());
  } catch {
    /* an older browser keeps the plain controls */
  }
}

export const useMusicPlayer = create<PlayerState>((set, get) => ({
  current: null,
  playing: false,
  time: 0,
  duration: 0,
  volume: 1,
  duck: 1,
  setDuck: (share) => {
    const d = Math.max(0, Math.min(1, share));
    if (d === get().duck) return;
    set({ duck: d });
    glide(get().volume * d);
  },
  queue: [],
  waiting: false,
  repeat: "off",
  cycleRepeat: () => set({ repeat: get().repeat === "off" ? "all" : get().repeat === "all" ? "one" : "off" }),
  play: (track, queue) => {
    const a = el();
    if (!a) return;
    if (get().current?.id === track.id) {
      void a.play().catch(() => undefined);
      return;
    }
    a.pause();
    if (a.src.startsWith("blob:")) URL.revokeObjectURL(a.src);
    const brought = ahead?.id === track.id ? ahead.href : null;
    if (ahead?.id === track.id && brought) ahead = null; // it is the player's now
    a.src = brought ?? track.url;
    a.volume = get().volume * get().duck;
    set({ current: track, time: 0, duration: 0, waiting: false, queue: queue ?? get().queue });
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
    const nxt = queue[i + 1];
    if (nxt) {
      get().play(nxt);
      return;
    }
    /* REPEAT ALL: the list begins again (unless a set is still being composed: its next song comes first) */
    const composing = !!current?.setId && (current.setIndex ?? 0) + 1 < (current.setSize ?? 1);
    if (get().repeat === "all" && queue.length > 0 && !composing) {
      get().play(queue[0]);
      return;
    }
    /* the end of what has landed: a set still being composed waits for its next song */
    set({ playing: false, waiting: !!current?.setId && (current.setIndex ?? 0) + 1 < (current.setSize ?? 1) });
  },
  prev: () => {
    const a = el();
    const { queue, current } = get();
    if (a && a.currentTime > 4) {
      a.currentTime = 0;
      return;
    }
    const i = current ? queue.findIndex((t) => t.id === current.id) : -1;
    if (i > 0) get().play(queue[i - 1]);
    else if (a) a.currentTime = 0;
  },
  seek: (fraction) => {
    const a = el();
    if (!a || !(a.duration > 0)) return;
    a.currentTime = Math.max(0, Math.min(1, fraction)) * a.duration;
    set({ time: a.currentTime });
  },
  setVolume: (v) => {
    const a = el();
    const vol = Math.max(0, Math.min(1, v));
    if (a) a.volume = vol * get().duck;
    set({ volume: vol });
  },
  arrive: (tracks, autoplay) => {
    if (!tracks.length) return;
    const { queue, current, waiting, playing } = get();
    const sameSet = current?.setId && tracks[0].setId === current.setId;
    const fresh = tracks.filter((t) => !queue.some((q) => q.id === t.id));
    let nextQueue = queue;
    if (sameSet) nextQueue = [...queue, ...fresh].sort((a, b) => (a.setId === b.setId ? (a.setIndex ?? 0) - (b.setIndex ?? 0) : 0));
    /* a song asked for on its own while another of the Aether's plays: it follows it, and the music does not stop between them */
    else if (current && playing && autoplay && current.setId !== "house" && current.setId !== "hall") nextQueue = [...queue, ...fresh];
    else if (!current) nextQueue = [...fresh].sort((a, b) => (a.setIndex ?? 0) - (b.setIndex ?? 0));
    if (nextQueue !== queue) set({ queue: nextQueue });
    /* the set's next song has landed while the music waited for it */
    if (sameSet && waiting) {
      const i = nextQueue.findIndex((t) => t.id === current!.id);
      const nxt = nextQueue[i + 1];
      if (nxt) get().play(nxt);
      return;
    }
    /* nothing was playing: the first song of a new set begins (the visitor asked for it a moment ago) */
    if (autoplay && !playing && (!current || !sameSet)) {
      const first = [...tracks].sort((a, b) => (a.setIndex ?? 0) - (b.setIndex ?? 0))[0];
      get().play(first, [...tracks].sort((a, b) => (a.setIndex ?? 0) - (b.setIndex ?? 0)));
    }
  },
  pause: () => {
    const a = audio;
    if (a && !a.paused) a.pause();
    set({ playing: false });
  },
  stop: () => {
    const a = el();
    if (a) {
      a.pause();
      a.removeAttribute("src");
      a.load();
    }
    mediaSession(null);
    set({ current: null, playing: false, time: 0, duration: 0, waiting: false, queue: [] });
  },
}));

/** DOWNLOAD A SONG (founder, 2026-12-13): saved to the device with its own name. The bytes are fetched and handed over as a file,
 *  so it works where the browser ignores the download attribute on another origin; if that is refused, the song opens to be saved. */
export async function downloadTrack(track: { title: string; url: string }): Promise<void> {
  const name = `${(track.title || "ReflectMe song").replace(/[^\p{L}\p{N} ._-]+/gu, "").trim().slice(0, 80) || "ReflectMe song"}.mp3`;
  try {
    const res = await fetch(track.url);
    if (!res.ok) throw new Error(String(res.status));
    const blob = await res.blob();
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = /audio\/wav/.test(blob.type) ? name.replace(/\.mp3$/, ".wav") : name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(href), 30_000);
  } catch {
    window.open(track.url, "_blank", "noopener");
  }
}


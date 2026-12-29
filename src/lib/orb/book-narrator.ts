"use client";

/* THE BOOK'S NARRATOR (founder, 2026-12-13) — a book written by text (not by the voice line) can still be read aloud.
   · Configured in the Book's three dots: on/off for new pages, the narrator's voice, the pace, "read from the beginning".
   · A small play/pause at the beginning of the book controls only the narrator (never the music).
   · One narrator at a time: its own <audio>, page by page, piece by piece (each piece ≤ 1500 letters), the next piece fetched
     while the current one plays. While it reads, the house music steps back to a whisper.
   · IT GOES ON WITH THE SCREEN OFF (founder, 2026-12-29), with play and pause on the lock screen like the music: one <audio> element that
     never falls silent (orb/steady-sound), and the pages still being written join the reading by themselves. */

import { create } from "zustand";
import { isVoiceId, PACES, voiceMeta, type VoiceId } from "@/lib/i18n/core";
import { useMusicPlayer } from "@/lib/orb/music-player-store";
import { claimNow, nowIsPlaying, releaseNow } from "@/lib/orb/now-playing";
import { silence } from "@/lib/orb/steady-sound";

const KEY = "rm.book.narrator.v1";

export type NarratorPrefs = {
  /** new pages are read by themselves as soon as they are written */
  auto: boolean;
  voice: VoiceId;
  pace: number;
};

const DEFAULTS: NarratorPrefs = { auto: false, voice: "reader", pace: PACES[1].value };

function loadPrefs(): NarratorPrefs {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) || "null") as Partial<NarratorPrefs> | null;
    if (!raw) return DEFAULTS;
    return {
      auto: raw.auto === true,
      voice: isVoiceId(raw.voice) ? raw.voice : DEFAULTS.voice,
      pace: PACES.some((p) => p.value === raw.pace) ? (raw.pace as number) : DEFAULTS.pace,
    };
  } catch {
    return DEFAULTS;
  }
}

type Piece = { pageId: string; text: string };

export type NarratorStatus = "idle" | "loading" | "playing" | "paused" | "error";

type NarratorState = {
  prefs: NarratorPrefs;
  setPrefs: (patch: Partial<NarratorPrefs>) => void;
  status: NarratorStatus;
  /** the page being read now */
  pageId: string | null;
  /** pages already given to the narrator (so a page is never read twice) */
  heard: string[];
  /** read these pages in order (replaces whatever was being read) */
  readPages: (pages: { id: string; text: string }[]) => void;
  /** add pages to the end of what is being read (new pages while the narrator is on) */
  enqueue: (pages: { id: string; text: string }[]) => void;
  /** remember pages as already there, without reading them (the book that existed before the narrator was turned on) */
  markHeard: (ids: string[]) => void;
  /** more pages are being written now: the narrator waits for them instead of ending */
  expect: (more: boolean) => void;
  /** the listener is still there (they pressed something); the Book is not written ahead for an empty room for ever */
  listening: () => boolean;
  toggle: () => void;
  stop: () => void;
};

/** a page in pieces the voice can carry (paragraphs kept whole where they fit) */
export function piecesOf(text: string, max = 1500): string[] {
  const out: string[] = [];
  let cur = "";
  for (const para of text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)) {
    if ((cur + "\n\n" + para).length <= max) {
      cur = cur ? `${cur}\n\n${para}` : para;
      continue;
    }
    if (cur) out.push(cur);
    if (para.length <= max) {
      cur = para;
      continue;
    }
    /* a very long paragraph: cut at sentence ends */
    cur = "";
    for (const s of para.match(/[^.!?…。！？]+[.!?…。！？]*\s*/gu) ?? [para]) {
      if ((cur + s).length > max && cur) {
        out.push(cur.trim());
        cur = "";
      }
      cur += s;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

let audio: HTMLAudioElement | null = null;
let queue: Piece[] = [];
/** the next piece's sound, fetched while the current one plays */
let ahead: { piece: Piece; url: Promise<string | null> } | null = null;
let token = 0;
/** the piece being heard, so a new voice can take it over from its beginning */
let now: Piece | null = null;
let expecting = false;
let touchedAt = 0;
let farewell = 0;
const LISTENING_MS = 60 * 60_000;

/** asked once more after a moment: with the screen off nobody is there to press "try again" */
async function fetchVoice(text: string, prefs: NarratorPrefs): Promise<string | null> {
  return (await askVoice(text, prefs)) ?? (await new Promise((r) => window.setTimeout(r, 2000)), askVoice(text, prefs));
}
async function askVoice(text: string, prefs: NarratorPrefs): Promise<string | null> {
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice: prefs.voice, chosen: true, engine: "google", pace: prefs.pace, story: true }),
    });
    if (!res.ok) return null;
    return URL.createObjectURL(await res.blob());
  } catch {
    return null;
  }
}

function duck(on: boolean) {
  useMusicPlayer.getState().setDuck(on ? 0.12 : 1);
}

export const useBookNarrator = create<NarratorState>((set, get) => {
  /** the element keeps sounding (silently) while a voice is made: the phone does not put the page to rest */
  const hold = () => {
    if (!audio) {
      audio = new Audio();
      audio.setAttribute("playsinline", "true");
    }
    audio.onended = audio.onerror = null;
    audio.loop = true;
    audio.src = silence();
    void audio.play().catch(() => undefined);
  };
  const end = () => {
    now = null;
    audio?.pause();
    duck(false);
    releaseNow("narrator");
    set({ status: "idle", pageId: null });
  };
  const announce = () =>
    claimNow("narrator", {
      title: "The Book",
      artist: `ReflectMe · ${voiceMeta(get().prefs.voice).name}`,
      actions: { play: () => get().status !== "playing" && get().toggle(), pause: () => get().status !== "paused" && get().toggle(), stop: () => get().stop() },
    });

  const playNext = async () => {
    const my = token;
    window.clearTimeout(farewell);
    const piece = queue.shift();
    if (!piece) {
      now = null;
      if (!expecting) return end();
      /* the next page is being written: wait for it, at most three minutes */
      hold();
      set({ status: "loading" });
      farewell = window.setTimeout(() => my === token && !queue.length && end(), 180_000);
      return;
    }
    now = piece;
    set({ status: "loading", pageId: piece.pageId });
    hold();
    const url = ahead && ahead.piece === piece ? await ahead.url : await fetchVoice(piece.text, get().prefs);
    ahead = null;
    if (my !== token) {
      if (url) URL.revokeObjectURL(url);
      return;
    }
    if (!url) {
      queue.unshift(piece); // the play button tries this piece again
      audio?.pause();
      nowIsPlaying("narrator", false);
      set({ status: "error" });
      duck(false);
      return;
    }
    /* the next piece is fetched while this one plays */
    if (queue[0]) ahead = { piece: queue[0], url: fetchVoice(queue[0].text, get().prefs) };
    const a = audio!;
    a.loop = false;
    a.src = url;
    const next = () => {
      URL.revokeObjectURL(url);
      if (my === token) void playNext();
    };
    a.onended = next;
    a.onerror = next;
    duck(true);
    if (get().status === "paused") return; // paused while the voice was being made: play begins it
    try {
      await a.play();
      nowIsPlaying("narrator", true);
      if (my === token) set({ status: "playing" });
    } catch {
      /* the browser wants a touch first: the play button starts it */
      if (my === token) {
        nowIsPlaying("narrator", false);
        set({ status: "paused" });
      }
    }
  };

  const toPieces = (pages: { id: string; text: string }[]): Piece[] =>
    pages.flatMap((p) => piecesOf(p.text).map((text) => ({ pageId: p.id, text })));

  return {
    prefs: loadPrefs(),
    setPrefs: (patch) => {
      const prefs = { ...get().prefs, ...patch };
      try {
        window.localStorage.setItem(KEY, JSON.stringify(prefs));
      } catch {
        /* private mode: kept for this visit */
      }
      set({ prefs });
      if (!patch.voice && !patch.pace) return;
      ahead = null;
      /* a new voice takes over at once, from the beginning of the passage being heard; a new pace from the next one on */
      if (patch.voice && now && (get().status === "playing" || get().status === "loading")) {
        token++;
        queue.unshift(now);
        announce();
        void playNext();
      }
    },
    status: "idle",
    pageId: null,
    heard: [],
    readPages: (pages) => {
      token++;
      touchedAt = Date.now();
      ahead = null;
      queue = toPieces(pages.filter((p) => p.text.trim()));
      set({ heard: Array.from(new Set([...get().heard, ...pages.map((p) => p.id)])) });
      announce();
      void playNext();
    },
    enqueue: (pages) => {
      const fresh = pages.filter((p) => p.text.trim() && !get().heard.includes(p.id));
      if (!fresh.length) return;
      set({ heard: [...get().heard, ...fresh.map((p) => p.id)] });
      queue.push(...toPieces(fresh));
      const st = get().status;
      if (st === "idle") {
        touchedAt = Date.now();
        announce();
      }
      if (st === "idle" || st === "error" || (st === "loading" && !now)) void playNext();
      else if (!ahead && now && queue[0]) ahead = { piece: queue[0], url: fetchVoice(queue[0].text, get().prefs) };
    },
    expect: (more) => {
      if (more === expecting) return;
      expecting = more;
      /* nothing more came: a moment for a last page to arrive, then the end */
      if (!more && get().status === "loading" && !now) {
        const my = token;
        window.clearTimeout(farewell);
        farewell = window.setTimeout(() => my === token && !expecting && !now && !queue.length && end(), 5000);
      }
    },
    listening: () => get().status !== "idle" && get().status !== "paused" && Date.now() - touchedAt < LISTENING_MS,
    markHeard: (ids) => set({ heard: Array.from(new Set([...get().heard, ...ids])) }),
    toggle: () => {
      const st = get().status;
      touchedAt = Date.now();
      if ((st === "playing" || st === "loading") && audio) {
        audio.pause();
        duck(false);
        nowIsPlaying("narrator", false);
        set({ status: "paused" });
      } else if (st === "paused" && audio?.src) {
        duck(true);
        nowIsPlaying("narrator", true);
        /* paused between two passages: the silence plays until the voice is there */
        if (!now && queue.length) return void playNext();
        void audio.play().then(() => set({ status: audio?.loop ? "loading" : "playing" })).catch(() => undefined);
      } else if (st === "error") {
        nowIsPlaying("narrator", true);
        void playNext();
      }
    },
    stop: () => {
      token++;
      queue = [];
      ahead = null;
      window.clearTimeout(farewell);
      if (get().status !== "idle") end();
    },
  };
});

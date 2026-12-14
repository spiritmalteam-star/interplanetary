"use client";

/* THE BOOK'S NARRATOR (founder, 2026-12-13) — a book written by text (not by the voice line) can still be read aloud.
   · Configured in the Book's three dots: on/off for new pages, the narrator's voice, the pace, "read from the beginning".
   · A small play/pause at the beginning of the book controls only the narrator (never the music).
   · One narrator at a time: its own <audio>, page by page, piece by piece (each piece ≤ 1500 letters), the next piece fetched
     while the current one plays. While it reads, the house music steps back to a whisper. */

import { create } from "zustand";
import { isVoiceId, PACES, type VoiceId } from "@/lib/i18n/core";
import { useMusicPlayer } from "@/lib/orb/music-player-store";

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

async function fetchVoice(text: string, prefs: NarratorPrefs): Promise<string | null> {
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice: prefs.voice, chosen: true, engine: "google", pace: prefs.pace }),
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
  const playNext = async () => {
    const my = token;
    const piece = queue.shift();
    if (!piece) {
      set({ status: "idle", pageId: null });
      duck(false);
      return;
    }
    set({ status: "loading", pageId: piece.pageId });
    const url = ahead && ahead.piece === piece ? await ahead.url : await fetchVoice(piece.text, get().prefs);
    ahead = null;
    if (my !== token) {
      if (url) URL.revokeObjectURL(url);
      return;
    }
    if (!url) {
      queue.unshift(piece); // the play button tries this piece again
      set({ status: "error" });
      duck(false);
      return;
    }
    /* the next piece is fetched while this one plays */
    if (queue[0]) ahead = { piece: queue[0], url: fetchVoice(queue[0].text, get().prefs) };
    if (!audio) {
      audio = new Audio();
      audio.setAttribute("playsinline", "true");
    }
    const a = audio;
    a.src = url;
    const next = () => {
      URL.revokeObjectURL(url);
      if (my === token) void playNext();
    };
    a.onended = next;
    a.onerror = next;
    duck(true);
    try {
      await a.play();
      if (my === token) set({ status: "playing" });
    } catch {
      /* the browser wants a touch first: the play button starts it */
      if (my === token) set({ status: "paused" });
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
      /* a new voice or pace is heard from the next piece on */
      if (patch.voice || patch.pace) ahead = null;
      set({ prefs });
    },
    status: "idle",
    pageId: null,
    heard: [],
    readPages: (pages) => {
      token++;
      audio?.pause();
      ahead = null;
      queue = toPieces(pages.filter((p) => p.text.trim()));
      set({ heard: Array.from(new Set([...get().heard, ...pages.map((p) => p.id)])) });
      void playNext();
    },
    enqueue: (pages) => {
      const fresh = pages.filter((p) => p.text.trim() && !get().heard.includes(p.id));
      if (!fresh.length) return;
      set({ heard: [...get().heard, ...fresh.map((p) => p.id)] });
      queue.push(...toPieces(fresh));
      const st = get().status;
      if (st === "idle" || st === "error") void playNext();
    },
    markHeard: (ids) => set({ heard: Array.from(new Set([...get().heard, ...ids])) }),
    toggle: () => {
      const st = get().status;
      if (st === "playing" && audio) {
        audio.pause();
        duck(false);
        set({ status: "paused" });
      } else if (st === "paused" && audio?.src) {
        duck(true);
        void audio.play().then(() => set({ status: "playing" })).catch(() => undefined);
      } else if (st === "error") {
        void playNext();
      }
    },
    stop: () => {
      token++;
      queue = [];
      ahead = null;
      audio?.pause();
      duck(false);
      set({ status: "idle", pageId: null });
    },
  };
});

"use client";

/* THE MINI MIRRORS' OWN THREADS — each scope keeps the context of its own conversation only.

   Kept on this device (localStorage, the last 40 turns per scope) so returning to a scope finds its thread. Asking streams the words in as
   they are written (/api/mirror-scope, {t} deltas). The Book scope's "Proceed" is simply the next ask with the word "Proceed". */

import { create } from "zustand";
import { consumeLane, laneIsSse } from "@/lib/stream-lane";
import type { MiniMirrorKey } from "./mini-mirrors";
import { cleanFusion } from "./hyperx-fusion";
import { tuneFor } from "@/lib/orb/scope-tune-store";

export interface MiniTurn {
  id: string;
  role: "you" | "mirror";
  text: string;
  at: number;
  pending?: boolean;
  failed?: boolean;
  /** a turn the visitor did not type (the Book writing on by itself): kept for the history, never shown */
  hidden?: boolean;
  /** asked with the pen and ink (a real-time change of the story's trajectory) */
  pen?: boolean;
  /** the lenses this HyperX question was asked through */
  fusion?: string[];
}

const KEY = "mirror:mini-threads:v1";
const KEEP = 40;
const SEND = 12;

type Threads = Partial<Record<MiniMirrorKey, MiniTurn[]>>;

function load(): Threads {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Threads) : {};
  } catch {
    return {};
  }
}

function save(threads: Threads): void {
  try {
    const slim: Threads = {};
    for (const [k, v] of Object.entries(threads) as [MiniMirrorKey, MiniTurn[]][]) {
      slim[k] = v.filter((x) => !x.pending && !x.failed).slice(-KEEP);
    }
    window.localStorage.setItem(KEY, JSON.stringify(slim));
  } catch {
    /* the device keeps nothing; the thread lives for this visit */
  }
}

interface MiniState {
  threads: Threads;
  busy: Partial<Record<MiniMirrorKey, boolean>>;
  loaded: boolean;
  /** HyperX's joined lenses: they shape every ask there until they are let go */
  fusion: string[];
  setFusion: (ids: string[]) => void;
  hydrate: () => void;
  /** opts.composing: the Aether is composing a song from these words right now (it answers as the one channeling it) */
  ask: (scope: MiniMirrorKey, text: string, language: string, opts?: { composing?: boolean; hidden?: boolean; pen?: boolean }) => Promise<void>;
  /** spoken turns from the live line join the scope's own thread */
  addSpoken: (scope: MiniMirrorKey, you: string, mirror: string, at: number) => void;
  clear: (scope: MiniMirrorKey) => void;
}

const uid = () => Math.random().toString(36).slice(2, 10);

export const useMiniMirrors = create<MiniState>((set, get) => ({
  threads: {},
  busy: {},
  loaded: false,
  fusion: [],
  setFusion: (fusion) => set({ fusion }),
  hydrate: () => {
    if (get().loaded) return;
    set({ threads: load(), loaded: true });
  },
  clear: (scope) => {
    const threads = { ...get().threads, [scope]: [] };
    set({ threads });
    save(threads);
  },
  addSpoken: (scope, you, mirror, at) => {
    const cur = get().threads[scope] ?? [];
    const add: MiniTurn[] = [];
    if (you.trim()) add.push({ id: uid(), role: "you", text: you.trim(), at: at - 1 });
    if (mirror.trim()) add.push({ id: uid(), role: "mirror", text: mirror.trim(), at });
    if (!add.length) return;
    const threads = { ...get().threads, [scope]: [...cur, ...add].slice(-KEEP) };
    set({ threads });
    save(threads);
  },
  ask: async (scope, text, language, opts) => {
    const message = text.trim();
    if (!message || get().busy[scope]) return;
    const prior = (get().threads[scope] ?? []).filter((x) => !x.pending && !x.failed);
    const history = prior.slice(-SEND).map((x) => ({ role: x.role === "you" ? "user" : "assistant", content: x.text }));
    const now = Date.now();
    const fusion = scope === "hyperx" ? cleanFusion(get().fusion) : undefined;
    const you: MiniTurn = { id: uid(), role: "you", text: message, at: now, ...(opts?.hidden ? { hidden: true } : {}), ...(opts?.pen ? { pen: true } : {}), ...(fusion ? { fusion } : {}) };
    const reply: MiniTurn = { id: uid(), role: "mirror", text: "", at: now + 1, pending: true };
    const put = (fn: (turns: MiniTurn[]) => MiniTurn[]) => {
      const threads = { ...get().threads, [scope]: fn(get().threads[scope] ?? []) };
      set({ threads });
      return threads;
    };
    put((t) => [...t, you, reply]);
    set({ busy: { ...get().busy, [scope]: true } });
    const patch = (p: Partial<MiniTurn>) => put((t) => t.map((x) => (x.id === reply.id ? { ...x, ...p } : x)));
    try {
      const res = await fetch("/api/mirror-scope", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "text/event-stream" },
        body: JSON.stringify({ scope, message, history, language, tune: tuneFor(scope), ...(opts?.composing ? { composing: true } : {}), ...(opts?.pen ? { pen: true } : {}), ...(fusion ? { fusion } : {}) }),
      });
      if (laneIsSse(res)) {
        let acc = "";
        let last = 0;
        const out = await consumeLane(res, (ev) => {
          if (ev.t) {
            acc += ev.t;
            /* paint about eight times a second: smooth to the eye, light on the phone */
            const n = performance.now();
            if (n - last > 120) {
              last = n;
              patch({ text: acc });
            }
          }
        });
        const final = typeof out.done?.text === "string" ? (out.done.text as string) : acc;
        if (final.trim()) save(patch({ text: final.trim(), pending: false }));
        else patch({ text: out.error ?? "The moment went quiet — rest a breath, then ask again.", pending: false, failed: true });
      } else {
        const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string; message?: string };
        if (res.ok && data.text) save(patch({ text: data.text, pending: false }));
        else patch({ text: data.message || data.error || "The moment went quiet — rest a breath, then ask again.", pending: false, failed: true });
      }
    } catch {
      patch({ text: "The line is quiet just now — try again in a moment.", pending: false, failed: true });
    } finally {
      set({ busy: { ...get().busy, [scope]: false } });
    }
  },
}));

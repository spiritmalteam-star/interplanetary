/* ------------------------------------------------------------------ */
/*  THE CONSTELLATION'S MEMORY — persistent outward-expression state.   */
/*                                                                     */
/*  THE OWNER'S DIRECTIVE (Mirror Constellation §2, §4, §5):            */
/*   1. MODE — Pure Mirror / Expanded Mirror, the visitor's own        */
/*      choice, persisted across sessions. Disabling hides the         */
/*      outward expressions WITHOUT deleting their saved state.        */
/*   2. SHARED STATE — the named parameters that bind related          */
/*      workspaces to one living state (the energy one workspace       */
/*      breathes, its siblings read). Local changes update             */
/*      immediately — never an unnecessary provider request.           */
/*   3. PENDING TOUCHES — the quiet queue: a workspace's adjustments   */
/*      wait here and ride the visitor's NEXT words as                 */
/*      [constellation::…] lines. The conversation is the road.        */
/*                                                                     */
/*  Client-only in spirit (localStorage with an in-memory fallback so  */
/*  SSR, tests and private mode never crash). Bounded everywhere; a    */
/*  lost touch is a quiet sorrow, never a thrown error. This file      */
/*  stays loadable by node's bare test runner (type-only imports).     */
/* ------------------------------------------------------------------ */

import type { ConstellationTouch } from "./constellation";

const NS = "constellation:v1:";
const SHARED_BYTES = 4096;
const SHARED_PARAMS = 12;
const PENDING_MAX = 6;

/* in-memory fallback when localStorage is absent, full or refused */
const mem = new Map<string, string>();

function store(): Storage | null {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch {
    /* disabled storage */
  }
  return null;
}

function readRaw(key: string): string | null {
  const s = store();
  if (s) {
    try {
      return s.getItem(key);
    } catch {
      /* fall through to memory */
    }
  }
  return mem.get(key) ?? null;
}

function writeRaw(key: string, value: string): void {
  const s = store();
  if (s) {
    try {
      s.setItem(key, value);
      return;
    } catch {
      /* full or refused — memory keeps the session */
    }
  }
  mem.set(key, value);
}

/* ---------------- the visitor's own mode (§5) ---------------- */

export type ConstellationMode = "pure" | "expanded";

const MODE_KEY = `${NS}mode`;
let modeCache: ConstellationMode | null = null;
const modeListeners = new Set<() => void>();

/** The visitor's chosen expression mode — Expanded unless they chose
    the Pure Mirror. Stable identity between writes (useSyncExternalStore). */
export function readConstellationMode(): ConstellationMode {
  if (modeCache) return modeCache;
  modeCache = readRaw(MODE_KEY) === "pure" ? "pure" : "expanded";
  return modeCache;
}

/** One discreet press, remembered across sessions. */
export function writeConstellationMode(mode: ConstellationMode): void {
  modeCache = mode;
  writeRaw(MODE_KEY, mode);
  for (const fn of modeListeners) fn();
}

export function subscribeConstellationMode(fn: () => void): () => void {
  modeListeners.add(fn);
  return () => {
    modeListeners.delete(fn);
  };
}

/* ---------------- shared state (§4) ---------------- */

type SharedValue = number | string | boolean;

interface SharedStore {
  values: Record<string, SharedValue>;
  listeners: Set<() => void>;
}

const sharedStores = new Map<string, SharedStore>();
export const EMPTY_SHARED: Record<string, SharedValue> = {};

function sharedKey(scope: string): string {
  return `${NS}shared:${scope || "s"}`;
}

function sharedStore(scope: string): SharedStore {
  let st = sharedStores.get(scope);
  if (!st) {
    let values: Record<string, SharedValue> = {};
    try {
      const raw = readRaw(sharedKey(scope));
      if (raw && raw.length <= SHARED_BYTES) {
        const parsed: unknown = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          values = parsed as Record<string, SharedValue>;
        }
      }
    } catch {
      /* a shelf that cannot be read holds nothing, quietly */
    }
    st = { values, listeners: new Set() };
    sharedStores.set(scope, st);
  }
  return st;
}

/** The bound parameters one constellation currently breathes — a stable
    snapshot identity per mutation (useSyncExternalStore). */
export function getSharedValues(scope: string): Record<string, SharedValue> {
  return sharedStore(scope).values;
}

export function subscribeShared(scope: string, fn: () => void): () => void {
  const st = sharedStore(scope);
  st.listeners.add(fn);
  return () => {
    st.listeners.delete(fn);
  };
}

/** One parameter moves — every bound workspace hears it locally,
    without a single unnecessary request across the sky. */
export function setSharedParam(
  scope: string,
  param: string,
  value: SharedValue
): void {
  try {
    const name = String(param ?? "").replace(/[^a-zA-Z0-9_-]/g, "").toLowerCase().slice(0, 24);
    if (!name) return;
    const st = sharedStore(scope);
    if (!(name in st.values) && Object.keys(st.values).length >= SHARED_PARAMS) return;
    st.values = { ...st.values, [name]: value };
    writeRaw(sharedKey(scope), JSON.stringify(st.values));
    for (const fn of st.listeners) fn();
  } catch {
    /* a lost breath is a quiet sorrow, never a crash */
  }
}

/* ---------------- pending outward touches ---------------- */

function pendingKey(conversationId: string): string {
  return `${NS}pending:${conversationId || "c"}`;
}

/** Park one outward touch — it will ride the visitor's next message. */
export function queueConstellationTouch(conversationId: string, touch: ConstellationTouch): void {
  try {
    const key = pendingKey(conversationId);
    const raw = readRaw(key);
    const list: ConstellationTouch[] = raw ? (JSON.parse(raw) as ConstellationTouch[]) : [];
    if (!Array.isArray(list)) return;
    list.push(touch);
    writeRaw(key, JSON.stringify(list.slice(-PENDING_MAX)));
  } catch {
    /* a lost touch is a quiet sorrow, never a crash */
  }
}

/** Take every parked outward touch (draining the queue). */
export function drainConstellationTouches(conversationId: string): ConstellationTouch[] {
  try {
    const key = pendingKey(conversationId);
    const raw = readRaw(key);
    if (raw) {
      const s = store();
      mem.delete(key);
      if (s) {
        try {
          s.removeItem(key);
        } catch {
          /* already gone from memory */
        }
      }
    }
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? (list as ConstellationTouch[]).slice(-PENDING_MAX) : [];
  } catch {
    return [];
  }
}

/** Forget one conversation's outward memory entirely. */
export function clearConstellationScope(scope: string): void {
  try {
    const s = store();
    mem.delete(sharedKey(scope));
    if (s) {
      try {
        s.removeItem(sharedKey(scope));
      } catch {
        /* already gone */
      }
    }
  } catch {
    /* quiet */
  }
}

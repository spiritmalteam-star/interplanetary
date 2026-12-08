/* ------------------------------------------------------------------ */
/*  THE VESSEL'S MEMORY — one persistent interaction state mechanism.   */
/*                                                                     */
/*  THE OWNER'S DIRECTIVE (§2, §4): one persistent interaction state    */
/*  mechanism; local touches update immediately without unnecessary    */
/*  network requests; a creation survives entering and leaving a        */
/*  branch, a remount, a reload. This module is that memory:           */
/*                                                                     */
/*  1. INSTRUMENT STATE — per message, per instrument: the values a     */
/*     visitor adjusted, the card they chose, the desk they filled.    */
/*     Keyed by conversation + message, so branch in / branch out       */
/*     finds the same instrument standing where it was left.           */
/*  2. PENDING TOUCHES — the quiet queue: adjustments wait here and    */
/*     ride the visitor's NEXT words as [vessel::…] lines. No socket,  */
/*     no per-wiggle network request — the conversation is the road.   */
/*                                                                     */
/*  Client-only in spirit (localStorage with an in-memory fallback so  */
/*  SSR, tests and private mode never crash). Bounded: every store is  */
/*  capped; a lost touch is a quiet sorrow, never a thrown error.      */
/*  Type-only import — this file stays loadable by node's bare runner. */
/* ------------------------------------------------------------------ */

import type { VesselEvent } from "./spec";

const NS = "vessel:v1:";
const STATE_BYTES = 8192;
const STATE_INSTRUMENTS = 8;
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

function removeRaw(key: string): void {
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

/* ---------------- per-instrument state ---------------- */

export interface StoredInstrument {
  kind: string;
  /** the instrument's living values, keyed by component id */
  values: Record<string, number | string | boolean>;
  /** the chosen card / colour / branch, when the instrument holds one */
  picked?: string;
}

export function vesselScopeKey(conversationId: string, messageId: string): string {
  return `${NS}state:${conversationId || "c"}:${messageId || "m"}`;
}

function readScope(scope: string): Record<string, StoredInstrument> {
  try {
    const raw = readRaw(scope);
    if (!raw || raw.length > STATE_BYTES) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Record<string, StoredInstrument>;
  } catch {
    return {};
  }
}

/** The remembered state of one instrument, or null when untouched. */
export function readInstrumentState(scope: string, specId: string): StoredInstrument | null {
  const all = readScope(scope);
  const one = all[specId];
  if (!one || typeof one !== "object") return null;
  return {
    kind: String(one.kind ?? ""),
    values: one.values && typeof one.values === "object" ? one.values : {},
    picked: typeof one.picked === "string" ? one.picked : undefined,
  };
}

/** Merge one instrument's state into its message's memory. Never throws. */
export function writeInstrumentState(scope: string, specId: string, patch: StoredInstrument): void {
  try {
    const all = readScope(scope);
    const ids = Object.keys(all);
    if (!all[specId] && ids.length >= STATE_INSTRUMENTS) return;
    all[specId] = {
      kind: String(patch.kind ?? "").slice(0, 24),
      values: patch.values && typeof patch.values === "object" ? patch.values : {},
      picked: typeof patch.picked === "string" ? patch.picked.slice(0, 200) : undefined,
    };
    writeRaw(scope, JSON.stringify(all));
  } catch {
    /* memory that fails to hold a state holds nothing, quietly */
  }
}

/** Forget a whole message's instruments (conversation removal, fresh regeneration). */
export function clearVesselScope(scope: string): void {
  removeRaw(scope);
}

/* ---------------- pending touches ---------------- */

export function touchesKey(conversationId: string): string {
  return `${NS}pending:${conversationId || "c"}`;
}

/** Park one touch — it will ride the visitor's next message. */
export function queueVesselTouch(conversationId: string, ev: VesselEvent): void {
  try {
    const key = touchesKey(conversationId);
    const raw = readRaw(key);
    const list: VesselEvent[] = raw ? (JSON.parse(raw) as VesselEvent[]) : [];
    if (!Array.isArray(list)) return;
    list.push(ev);
    writeRaw(key, JSON.stringify(list.slice(-PENDING_MAX)));
  } catch {
    /* a lost touch is a quiet sorrow, never a crash */
  }
}

/** Take every parked touch (draining the queue) — empty array when none. */
export function drainVesselTouches(conversationId: string): VesselEvent[] {
  try {
    const key = touchesKey(conversationId);
    const raw = readRaw(key);
    if (raw) removeRaw(key);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? (list as VesselEvent[]).slice(-PENDING_MAX) : [];
  } catch {
    return [];
  }
}

/** How many touches wait — without draining (the composer's quiet hint). */
export function countPendingTouches(conversationId: string): number {
  try {
    const raw = readRaw(touchesKey(conversationId));
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.length : 0;
  } catch {
    return 0;
  }
}

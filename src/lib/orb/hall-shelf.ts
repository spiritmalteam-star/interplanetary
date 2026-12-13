"use client";

/* THE VISITOR'S OWN SHELF (founder, 2026-12-13) — conversations with the Mirror ("chats") and learning trees ("trees").
   A signed-in visitor's shelf lives in their account (/api/hall/shelf), so nothing is lost between devices.
   A guest's shelf lives only in this browser. Either way it exists only for the visitor's own experience: it is never read to
   feed the Mirror, and the visitor can remove any item, or everything, at any time. */

import { useMirror } from "@/lib/mirror-store";

export type ShelfKind = "chats" | "trees";
export type ShelfSummary = { id: string; scope: string; title: string; updatedAt: string };
export type ShelfItem<P> = ShelfSummary & { payload: P };

const LOCAL_KEY = (k: ShelfKind) => `rm.hall.shelf.v1.${k}`;
const LOCAL_CAP = 40;

export function signedIn(): boolean {
  const me = useMirror.getState().me;
  return !!me && me.provider !== "anon" && !me.email.startsWith("anon:");
}

function readLocal<P>(kind: ShelfKind): ShelfItem<P>[] {
  try {
    return JSON.parse(window.localStorage.getItem(LOCAL_KEY(kind)) ?? "[]") as ShelfItem<P>[];
  } catch {
    return [];
  }
}

function writeLocal<P>(kind: ShelfKind, items: ShelfItem<P>[]) {
  let list = items.slice(0, LOCAL_CAP);
  /* the browser's room is small: when it refuses, the oldest items step aside */
  while (list.length) {
    try {
      window.localStorage.setItem(LOCAL_KEY(kind), JSON.stringify(list));
      return;
    } catch {
      list = list.slice(0, Math.max(0, list.length - 5));
    }
  }
  try {
    window.localStorage.removeItem(LOCAL_KEY(kind));
  } catch {
    /* nothing more to do */
  }
}

export const SHELF_EVENT = "rm-shelf-changed";
const announce = (kind: ShelfKind) => window.dispatchEvent(new CustomEvent(SHELF_EVENT, { detail: kind }));

export async function listShelf(kind: ShelfKind): Promise<ShelfSummary[]> {
  if (!signedIn()) return readLocal(kind).map(({ id, scope, title, updatedAt }) => ({ id, scope, title, updatedAt }));
  try {
    const res = await fetch(`/api/hall/shelf?kind=${kind}`, { cache: "no-store" });
    const data = (await res.json().catch(() => ({}))) as { items?: ShelfSummary[] };
    return data.items ?? [];
  } catch {
    return [];
  }
}

export async function getShelf<P>(kind: ShelfKind, id: string): Promise<ShelfItem<P> | null> {
  if (!signedIn() || id.startsWith("local-")) return readLocal<P>(kind).find((x) => x.id === id) ?? null;
  try {
    const res = await fetch(`/api/hall/shelf?kind=${kind}&id=${encodeURIComponent(id)}`, { cache: "no-store" });
    const data = (await res.json().catch(() => ({}))) as { item?: ShelfItem<P> };
    return data.item ?? null;
  } catch {
    return null;
  }
}

/** saves (creates or updates) and answers the item's id — keep it to update the same item next time */
export async function saveShelf<P>(kind: ShelfKind, item: { id?: string | null; scope: string; title: string; payload: P }): Promise<string | null> {
  const title = item.title.trim().slice(0, 140) || "Untitled";
  if (!signedIn()) {
    const id = item.id && item.id.startsWith("local-") ? item.id : `local-${Math.random().toString(36).slice(2, 10)}`;
    const rest = readLocal<P>(kind).filter((x) => x.id !== id);
    writeLocal(kind, [{ id, scope: item.scope, title, updatedAt: new Date().toISOString(), payload: item.payload }, ...rest]);
    announce(kind);
    return id;
  }
  try {
    const res = await fetch("/api/hall/shelf", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind, id: item.id && !item.id.startsWith("local-") ? item.id : undefined, scope: item.scope, title, payload: item.payload }),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string };
    if (data.id) announce(kind);
    return data.id ?? null;
  } catch {
    return null;
  }
}

export async function removeShelf(kind: ShelfKind, id: string): Promise<void> {
  if (!signedIn() || id.startsWith("local-")) writeLocal(kind, readLocal(kind).filter((x) => x.id !== id));
  else await fetch(`/api/hall/shelf?kind=${kind}&id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => undefined);
  announce(kind);
}

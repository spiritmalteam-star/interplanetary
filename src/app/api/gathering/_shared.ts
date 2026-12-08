import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import type { SessionUser } from "@/lib/server/access";

/* ------------------------------------------------------------------ */
/*  THE GATHERING'S SHARED LAW — the small rules every route keeps.    */
/*  SQLite holds no enums, so the allowed values are written here:     */
/*  the auras presences wear, the glyphs they carry, the two vibes     */
/*  of the field itself.                                               */
/* ------------------------------------------------------------------ */

export const AURAS = [
  "superposition",
  "ember",
  "aurora",
  "void",
  "prism",
  "pulse",
] as const;
export const GLYPHS = [
  "observer",
  "weaver",
  "wanderer",
  "keeper",
  "spark",
  "mirror",
] as const;
export const VIBES = ["purple", "gold"] as const;

export type Aura = (typeof AURAS)[number];
export type Glyph = (typeof GLYPHS)[number];
export type Vibe = (typeof VIBES)[number];

export const HANDLE_MIN = 2;
export const HANDLE_MAX = 24;
export const SIGNAL_MAX = 600;

/** A short, poetic-but-clear JSON error. */
export function fail(status: number, error: string): NextResponse {
  return NextResponse.json({ error }, { status });
}

/** The wire shape of a presence row. */
export interface PresenceWire {
  userId: string;
  handle: string;
  aura: string;
  glyph: string;
  vibe: string;
}

/** Derives a safe starting handle: the chosen name, or the email's
 *  local part, sanitized to letters/digits/dashes, at most 24 chars. */
export function handleFromUser(
  name: string | null | undefined,
  email: string
): string {
  const raw = (name && name.trim()) || email.split("@")[0] || "";
  const clean = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, HANDLE_MAX);
  return clean.length >= HANDLE_MIN ? clean : "presence";
}

/** Ensures the visitor's presence exists in the field before it speaks
 *  or tunes itself. The handle is born from the account, never asked. */
export async function ensurePresence(user: SessionUser): Promise<PresenceWire> {
  const existing = await db.gatheringPresence.findUnique({
    where: { userId: user.id },
  });
  if (existing) {
    return {
      userId: existing.userId,
      handle: existing.handle,
      aura: existing.aura,
      glyph: existing.glyph,
      vibe: existing.vibe,
    };
  }
  const created = await db.gatheringPresence.create({
    data: {
      userId: user.id,
      handle: handleFromUser(user.name, user.email),
    },
  });
  return {
    userId: created.userId,
    handle: created.handle,
    aura: created.aura,
    glyph: created.glyph,
    vibe: created.vibe,
  };
}

/** True when the value is one of the allowed words of a set. */
export function isOneOf<T extends readonly string[]>(
  value: unknown,
  allowed: T
): value is T[number] {
  return (
    typeof value === "string" && (allowed as readonly string[]).includes(value)
  );
}

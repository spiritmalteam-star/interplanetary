import { NextRequest } from "next/server";
import { getSessionUser, type SessionUser } from "@/lib/server/access";

/* ------------------------------------------------------------------ */
/*  THE GATHERER'S KEY — who stands in the field.                       */
/*                                                                      */
/*  A signed visitor keys as "user:<id>" and speaks under their         */
/*  passage name. A wandering soul carries a local key ("anon:…") in    */
/*  their own browser and the astral name the field gave them.          */
/* ------------------------------------------------------------------ */

export interface Gatherer {
  clientKey: string;
  session: SessionUser | null;
  signedIn: boolean;
}

const ANON_KEY_RE = /^anon:[a-zA-Z0-9_-]{6,48}$/;

export async function resolveGatherer(req: NextRequest): Promise<Gatherer> {
  let session: SessionUser | null = null;
  try {
    session = await getSessionUser(req);
  } catch {
    session = null;
  }
  if (session && !session.email.startsWith("anon:")) {
    return { clientKey: `user:${session.id}`, session, signedIn: true };
  }
  const key = req.headers.get("x-gathering-key") ?? "";
  if (ANON_KEY_RE.test(key)) {
    return { clientKey: key, session: null, signedIn: false };
  }
  return { clientKey: "", session: null, signedIn: false };
}

/* ---------------- the gentler rate law ----------------
   The field stays kind by being slow enough to mean it:
   one signal every few breaths, a day's honest handful. */

const POST_WINDOW_MS = 8_000;
const POST_DAY_LIMIT = 30;

const lastPostAt = new Map<string, number>();
const postDay = new Map<string, { day: string; count: number }>();

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function postingAllowed(clientKey: string): boolean {
  const now = Date.now();
  const last = lastPostAt.get(clientKey) ?? 0;
  if (now - last < POST_WINDOW_MS) return false;
  const day = todayKey();
  const rec = postDay.get(clientKey);
  if (rec && rec.day === day && rec.count >= POST_DAY_LIMIT) return false;
  return true;
}

export function markPosted(clientKey: string): void {
  const now = Date.now();
  lastPostAt.set(clientKey, now);
  if (lastPostAt.size > 4000) lastPostAt.clear();
  const day = todayKey();
  const rec = postDay.get(clientKey);
  if (rec && rec.day === day) rec.count += 1;
  else postDay.set(clientKey, { day, count: 1 });
  if (postDay.size > 4000) postDay.clear();
}

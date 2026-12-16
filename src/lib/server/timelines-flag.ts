import type { NextRequest } from "next/server";
import { getSessionUser, isKeeperFree, resolveVisitor } from "@/lib/server/access";
import { isAdminRequest } from "@/lib/server/admin";

/* ------------------------------------------------------------------ */
/*  LIVING TIMELINES' SWITCH (Akashic, 2026-12-16).                     */
/*  LIVING_TIMELINES = on | off | founder | members.                    */
/*  members: signed-in members (and the founder), like Akashic's       */
/*  members-only doors — guests never see the Memory door.             */
/*  Unset: on in previews and development, OFF on the live site — the  */
/*  module is not shown to anyone there until the founder has walked   */
/*  it and chosen to open it.                                          */
/* ------------------------------------------------------------------ */

export type TimelinesMode = "on" | "off" | "founder" | "members";

export function timelinesMode(env: Record<string, string | undefined> = process.env): TimelinesMode {
  const v = (env.LIVING_TIMELINES ?? "").trim().toLowerCase();
  if (v === "on" || v === "off" || v === "founder" || v === "members") return v;
  return env.VERCEL_ENV === "production" ? "off" : "on";
}

export async function timelinesAllowed(req: NextRequest): Promise<boolean> {
  const mode = timelinesMode();
  if (mode === "on") return true;
  if (mode === "off") return false;
  if (mode === "members") {
    if (await isAdminRequest(req).catch(() => false)) return true;
    const u = (await resolveVisitor(req).catch(() => null))?.user;
    return !!u && !u.anon && u.provider !== "anon" && !u.id.startsWith("stateless:");
  }
  const user = await getSessionUser(req).catch(() => null);
  return !!user && isKeeperFree({ email: user.email, role: user.role });
}

/* ------------------------------------------------------------------ */
/*  THE PHOTOGRAPHIC MEMORY'S OWN SWITCH (Route A, 2026-12-16).         */
/*  LIVING_PHOTO = off | founder | members. Unset = off everywhere:     */
/*  painting photographs costs money per world, so it opens only when   */
/*  the founder sets it. Founder first; members only by decision.       */
/* ------------------------------------------------------------------ */

export type PhotoMode = "off" | "founder" | "members";

export function photoMode(env: Record<string, string | undefined> = process.env): PhotoMode {
  const v = (env.LIVING_PHOTO ?? "").trim().toLowerCase();
  return v === "founder" || v === "members" ? v : "off";
}

export async function photoAllowed(req: NextRequest): Promise<boolean> {
  const mode = photoMode();
  if (mode === "off") return false;
  if (await isAdminRequest(req).catch(() => false)) return true;
  if (mode === "members") {
    const u = (await resolveVisitor(req).catch(() => null))?.user;
    return !!u && !u.anon && u.provider !== "anon" && !u.id.startsWith("stateless:");
  }
  const user = await getSessionUser(req).catch(() => null);
  return !!user && isKeeperFree({ email: user.email, role: user.role });
}

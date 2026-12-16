import type { NextRequest } from "next/server";
import { getSessionUser, isKeeperFree } from "@/lib/server/access";

/* ------------------------------------------------------------------ */
/*  LIVING TIMELINES' SWITCH (Akashic, 2026-12-16).                     */
/*  LIVING_TIMELINES = on | off | founder.                              */
/*  Unset: on in previews and development, OFF on the live site — the  */
/*  module is not shown to anyone there until the founder has walked   */
/*  it and chosen to open it.                                          */
/* ------------------------------------------------------------------ */

export type TimelinesMode = "on" | "off" | "founder";

export function timelinesMode(env: Record<string, string | undefined> = process.env): TimelinesMode {
  const v = (env.LIVING_TIMELINES ?? "").trim().toLowerCase();
  if (v === "on" || v === "off" || v === "founder") return v;
  return env.VERCEL_ENV === "production" ? "off" : "on";
}

export async function timelinesAllowed(req: NextRequest): Promise<boolean> {
  const mode = timelinesMode();
  if (mode === "on") return true;
  if (mode === "off") return false;
  const user = await getSessionUser(req).catch(() => null);
  return !!user && isKeeperFree({ email: user.email, role: user.role });
}

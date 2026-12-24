/* M.E. STUDIO — the server side of the founder-only connector (founder, 2026-12-24).
   Who may connect: the founder (Google session, ADMIN role, founder email) and the co-founders (Google session, listed email).
   Everyone else is refused at the Allow page and at every call. Kill switch: ME_STUDIO_ENABLED must be "true". */
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { derivedCookieKey, ensureSteadySecret } from "@/lib/server/access";
import { isAdminEmail } from "@/lib/server/admin";
import { isCofounderEmail } from "@/lib/server/cofounder";
import { publicOrigin } from "@/app/api/auth/google/callback/route";
import { read } from "./tokens";

/** the Studio's signing key. The shared secret is drawn first: Claude's own calls (token, mcp) carry no cookie, so nothing
    else draws it, and a fresh instance would sign and read with its private cold-start key ("allowed", then refused). */
export async function studioKey(): Promise<string> {
  await ensureSteadySecret();
  return derivedCookieKey("me-studio-v1");
}
export const studioEnabled = () => process.env.ME_STUDIO_ENABLED === "true";
/** production speaks from the canonical www house; a preview speaks from its own address (sandbox isolation: never calls production) */
export const studioOrigin = (reqOrigin: string) => (process.env.VERCEL_ENV === "production" ? publicOrigin(reqOrigin) : reqOrigin.replace(/\/$/, ""));
export const NO_STORE = { "cache-control": "no-store" };

export type StudioRole = "founder" | "cofounder";

/** the role a user row may take in the Studio, or null (the row must be Google-bound) */
export function studioRole(u: { email: string; role?: string | null; googleSub?: string | null } | null | undefined): StudioRole | null {
  if (!u || !u.googleSub) return null;
  if (u.role === "ADMIN" && isAdminEmail(u.email)) return "founder";
  if (u.role !== "ADMIN" && isCofounderEmail(u.email)) return "cofounder";
  return null;
}

export interface StudioUser {
  id: string;
  email: string;
  name: string | null;
  sessionVersion: number;
  role: StudioRole;
}

/** the user behind a pass (access or refresh), or null — the session version must still match (sign-out-everywhere cuts it) */
export async function studioUserFor(pass: string | null | undefined, type: "access" | "refresh"): Promise<StudioUser | null> {
  const data = read<{ uid?: string; v?: number }>(await studioKey(), type, pass);
  if (!data?.uid) return null;
  const u = await db.user.findUnique({ where: { id: data.uid }, select: { id: true, email: true, name: true, role: true, googleSub: true, sessionVersion: true } }).catch(() => null);
  if (!u || (u.sessionVersion ?? 0) !== data.v) return null;
  const role = studioRole(u);
  return role ? { id: u.id, email: u.email, name: u.name, sessionVersion: u.sessionVersion ?? 0, role } : null;
}

export function oauthError(error: string, status = 400, description?: string) {
  return NextResponse.json({ error, ...(description ? { error_description: description } : {}) }, { status, headers: NO_STORE });
}

export function disabled() {
  return NextResponse.json({ error: "temporarily_unavailable", error_description: "M.E. Studio is switched off." }, { status: 503, headers: NO_STORE });
}

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/server/access";
import { loadKeyTuning, saveKeyTuning } from "@/lib/server/me-api/core";
import { rateLimitShared } from "@/lib/server/rate-limit";

/* /api/bridgex/tune — a key's saved shape for M.E (BridgeX → API keys → Tune). Only the key's owner reads or changes it.
   GET ?key=<id> → { tuning } · PUT { key, tuning } → { tuning } */
export const dynamic = "force-dynamic";
const noStore = { "cache-control": "no-store" };

async function ownKey(req: NextRequest, keyId: string) {
  const user = await getSessionUser(req).catch(() => null);
  if (!user || user.email.startsWith("anon:")) return { user: null, ok: false as const, status: 401 };
  const key = await db.apiKey.findFirst({ where: { id: keyId, revokedAt: null, workspace: { ownerId: user.id } }, select: { id: true } }).catch(() => null);
  return key ? { user, ok: true as const, status: 200 } : { user, ok: false as const, status: 404 };
}

export async function GET(req: NextRequest) {
  const keyId = req.nextUrl.searchParams.get("key") ?? "";
  const own = await ownKey(req, keyId);
  if (!own.ok) return NextResponse.json({ error: own.status === 401 ? "Sign in first." : "Key not found." }, { status: own.status, headers: noStore });
  return NextResponse.json({ tuning: await loadKeyTuning(keyId) }, { headers: noStore });
}

export async function PUT(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { key?: unknown; tuning?: unknown } | null;
  const keyId = typeof body?.key === "string" ? body.key : "";
  const own = await ownKey(req, keyId);
  if (!own.ok || !own.user) return NextResponse.json({ error: own.status === 401 ? "Sign in first." : "Key not found." }, { status: own.status, headers: noStore });
  const limit = await rateLimitShared(`bridgex:tune:${own.user.id}`, { limit: 60, windowMs: 60 * 60 * 1000 });
  if (!limit.ok) return NextResponse.json({ error: "Rest a moment before saving again." }, { status: 429, headers: noStore });
  const tuning = await saveKeyTuning(keyId, body?.tuning, own.user.email);
  return NextResponse.json({ tuning }, { headers: noStore });
}

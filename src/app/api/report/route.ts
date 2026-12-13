import { NextRequest, NextResponse } from "next/server";
import { resolveVisitor } from "@/lib/server/access";
import { rateLimitShared } from "@/lib/server/rate-limit";
import { db } from "@/lib/db";

/* POST /api/report — A REFLECTION FLAGGED (founder, 2026-12-13; Google Play's AI-generated content policy: every generated
   answer can be reported from inside the app). Keeps only what the visitor chose to send: the reason and the words reported,
   so the founder can review them and improve the Mirror. Body: { reason, excerpt, scope? } */

export const dynamic = "force-dynamic";
const noStore = { "cache-control": "no-store" };
const REASONS = new Set(["offensive", "harmful", "wrong", "other"]);

export async function POST(req: NextRequest) {
  const visitor = await resolveVisitor(req).catch(() => null);
  const u = visitor?.user;
  const who = u?.id ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "guest";
  const rl = await rateLimitShared(`report:${who}`, { limit: 20, windowMs: 60 * 60_000 });
  if (!rl.ok) return NextResponse.json({ error: "One breath." }, { status: 429, headers: noStore });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const reason = typeof body?.reason === "string" && REASONS.has(body.reason) ? body.reason : "other";
  const excerpt = typeof body?.excerpt === "string" ? body.excerpt.trim().slice(0, 4000) : "";
  if (excerpt.length < 2) return NextResponse.json({ error: "Nothing to report." }, { status: 400, headers: noStore });
  const scope = typeof body?.scope === "string" && /^[a-z]{2,24}$/.test(body.scope) ? body.scope : null;
  const real = u && !u.anon && u.provider !== "anon" && !u.id.startsWith("stateless:") ? u.id : null;
  try {
    await db.contentReport.create({ data: { userId: real, scope, reason, excerpt } });
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "The report could not be sent just now." }, { status: 503, headers: noStore });
  }
}

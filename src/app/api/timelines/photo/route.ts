import { spendingAs } from "@/lib/server/spend/context";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/access";
import { rateLimitShared } from "@/lib/server/rate-limit";
import { photoAllowed } from "@/lib/server/timelines-flag";
import { TURNS, aheadPrompt, cleanPhotoSpec, establishPrompt, paintPhoto, turnPrompt, verifySpec, type Turn } from "@/lib/server/memory-photo";

/* ------------------------------------------------------------------ */
/*  POST /api/timelines/photo — paints one photograph of a memory the  */
/*  Mirror composed: the establishing view, or a view turned from it.  */
/*  Behind LIVING_PHOTO (off unless the founder sets it); only signed  */
/*  descriptions; rate limited; a hard deadline that also stops the    */
/*  upstream call. No credits are drawn in the founder's preview.      */
/* ------------------------------------------------------------------ */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DEADLINE_MS = 50_000;

export async function POST(req: NextRequest) {
  spendingAs("timelines_photo");
  if (!(await photoAllowed(req))) return NextResponse.json({ error: "Photographic memories are not open here." }, { status: 404 });
  const user = await getSessionUser(req).catch(() => null);
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { spec?: unknown; exp?: unknown; sig?: unknown; turn?: unknown; move?: unknown; from?: unknown } | null;
  const spec = cleanPhotoSpec(b?.spec);
  if (!spec || !(await verifySpec(spec, user.id, Number(b?.exp), String(b?.sig ?? "")))) return NextResponse.json({ error: "Only what the Mirror composed can be painted." }, { status: 403 });
  // a turned view (60/120 left or right, or behind) or the next standing point ahead, always painted FROM a photograph of this memory
  const turn = (TURNS as readonly number[]).includes(Number(b?.turn)) ? (Number(b?.turn) as Turn) : null;
  const ahead = b?.move === "ahead";
  const side = turn !== null ? `turn ${turn}` : ahead ? "ahead" : null;
  let from: { mime: string; b64: string } | undefined;
  if (side) {
    const m = typeof b?.from === "string" ? /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(b.from) : null;
    if (!m || m[2].length > 2_800_000) return NextResponse.json({ error: "The master photograph is missing." }, { status: 400 });
    from = { mime: m[1], b64: m[2] };
  }
  const limit = await rateLimitShared(`timelines:photo:${user.id}`, { limit: 60, windowMs: 60 * 60 * 1000 });
  if (!limit.ok) return NextResponse.json({ error: "The Mirror rests from painting for a little while." }, { status: 429 });

  const started = Date.now();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), DEADLINE_MS);
  try {
    const out = await paintPhoto(turn !== null ? turnPrompt(spec, turn) : ahead ? aheadPrompt(spec) : establishPrompt(spec), ctl.signal, from);
    console.info(`[timelines/photo] ${side ?? "establish"} painted by ${out.model} in ${Date.now() - started}ms, usage ${JSON.stringify(out.usage ?? {})}`);
    return NextResponse.json({ image: out.url }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    const slow = ctl.signal.aborted;
    console.warn(`[timelines/photo] ${side ?? "establish"} failed (${slow ? "slow" : "error"}) in ${Date.now() - started}ms${slow ? "" : `: ${err instanceof Error ? err.message.slice(0, 200) : "unknown"}`}`);
    return NextResponse.json({ error: slow ? "The photograph took too long." : "The photograph could not be painted." }, { status: 502 });
  } finally {
    clearTimeout(timer);
  }
}

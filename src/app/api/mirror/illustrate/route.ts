import { NextRequest, NextResponse } from "next/server";
import { meterRoute, type MeterContext } from "@/lib/server/meter";
import { getSessionUser } from "@/lib/server/access";
import { servicePrices } from "@/lib/server/wallet";
import { illustrate, illustratePolicy, illustratedToday } from "@/lib/server/illustrate";
import { illustratable, type IllustrateSize } from "@/lib/mirror/illustrate-shared";

/* ------------------------------------------------------------------ */
/*  POST /api/mirror/illustrate — crystallise one finished answer into */
/*  its pictures (founder, 2026-12-17). Called by the screen AFTER the */
/*  answer has streamed, so the words never wait. Charged like every   */
/*  creation (drawn first, given back in full if nothing is painted or */
/*  anything fails), within the founder's own limits.                 */
/*  GET — the prices and limits, for the screen's toggle.             */
/* ------------------------------------------------------------------ */

export const dynamic = "force-dynamic";
export const maxDuration = 300;
const H = { "cache-control": "private, no-store" };

export async function GET() {
  const [prices, policy] = await Promise.all([servicePrices(), illustratePolicy()]);
  return NextResponse.json({ enabled: policy.enabled, allow2k: policy.allow2k, perDay: policy.perDay, prices: { "1K": prices.illustrate1k, "2K": prices.illustrate2k } }, { headers: H });
}

async function postImpl(req: NextRequest, ctx: MeterContext): Promise<NextResponse> {
  const b = (await req.json().catch(() => null)) as { text?: unknown; scope?: unknown; size?: unknown } | null;
  const text = typeof b?.text === "string" ? b.text.slice(0, 12_000) : "";
  const scope = typeof b?.scope === "string" && b.scope ? b.scope : null;
  const size: IllustrateSize = b?.size === "2K" ? "2K" : "1K";
  if (!text.trim()) return NextResponse.json({ error: "Nothing to illustrate." }, { status: 400, headers: H });
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 240_000);
  try {
    const out = await illustrate(text, scope, size, ctl.signal);
    if (!out || out.images.length === 0) {
      /* nothing worth painting (or every cell came back blank): nothing is kept from the purse */
      await ctx.refund(out ? "all_blank" : "not_needed");
      console.log(JSON.stringify({ kind: "illustrate", scope, size, result: out ? "blank" : "not_needed" }));
      return NextResponse.json({ illustrate: false, images: [] }, { headers: H });
    }
    console.log(JSON.stringify({ kind: "illustrate", scope, size, model: out.model, images: out.images.length, ms: out.ms }));
    return NextResponse.json({ illustrate: true, images: out.images }, { headers: H });
  } catch (err) {
    console.error("[illustrate] failed:", err instanceof Error ? err.message.slice(0, 200) : err);
    return NextResponse.json({ error: "The pictures could not be painted just now." }, { status: 502, headers: H });
  } finally {
    clearTimeout(timer);
  }
}

const metered = meterRoute("illustrate", postImpl);

export async function POST(req: NextRequest) {
  /* signed-in only, in the Mirrors that use pictures, within the founder's switch and daily limit — decided before any credit moves */
  const user = await getSessionUser(req).catch(() => null);
  if (!user || user.email.startsWith("anon:")) return NextResponse.json({ error: "Sign in to illustrate answers." }, { status: 401, headers: H });
  const peek = (await req.clone().json().catch(() => null)) as { scope?: unknown; size?: unknown } | null;
  const scope = typeof peek?.scope === "string" && peek.scope ? peek.scope : null;
  if (!illustratable(scope)) return NextResponse.json({ error: "This Mirror does not use pictures." }, { status: 400, headers: H });
  const policy = await illustratePolicy();
  if (!policy.enabled) return NextResponse.json({ error: "Illustrations are resting just now." }, { status: 503, headers: H });
  if (peek?.size === "2K" && !policy.allow2k) return NextResponse.json({ error: "2K illustrations are not open just now." }, { status: 403, headers: H });
  if (policy.perDay > 0 && (await illustratedToday(user.id)) >= policy.perDay) {
    return NextResponse.json({ error: "Today's illustrations are used up — they return tomorrow.", limit: policy.perDay }, { status: 429, headers: H });
  }
  return metered(req);
}

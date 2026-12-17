import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/server/admin";
import { getSessionUser } from "@/lib/server/access";
import { addIdea, campaignResults, marketingItems, marketingLog, marketingSettings, saveSettings, updateItem, type MarketingSettings } from "@/lib/server/marketing";
import { RESOURCES, SERIES, PILLAR_MIX } from "@/lib/marketing/starter";

/* Founder → Marketing (founder only; anyone else gets 404). GET: everything the workspace shows. POST: the founder's hands —
   approve / reject / edit an item, add an idea, the emergency pause, the autonomy level. */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };
const nope = () => NextResponse.json({ error: "Not found" }, { status: 404, headers: H });

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return nope();
  const days = Math.max(1, Math.min(365, Number(req.nextUrl.searchParams.get("days")) || 30));
  const [items, settings, log, results] = await Promise.all([marketingItems(), marketingSettings(), marketingLog(), campaignResults(days)]);
  return NextResponse.json({ items, settings, log: log.slice(0, 80), results, resources: RESOURCES, series: SERIES, mix: PILLAR_MIX }, { headers: H });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return nope();
  const who = (await getSessionUser(req).catch(() => null))?.email ?? "founder";
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ error: "Empty request." }, { status: 400, headers: H });
  if (b.action === "item" && typeof b.id === "string") {
    const item = await updateItem(who, b.id, (b.patch ?? {}) as Record<string, unknown>);
    return item ? NextResponse.json({ ok: true, item }, { headers: H }) : NextResponse.json({ error: "No such item." }, { status: 404, headers: H });
  }
  if (b.action === "idea" && typeof b.title === "string" && b.title.trim()) {
    return NextResponse.json({ ok: true, item: await addIdea(who, Number(b.day) || 1, b.title.trim(), b.lang === "sq" ? "sq" : "en") }, { headers: H });
  }
  if (b.action === "settings") {
    return NextResponse.json({ ok: true, settings: await saveSettings(who, (b.settings ?? {}) as Partial<MarketingSettings>) }, { headers: H });
  }
  return NextResponse.json({ error: "Unknown action." }, { status: 400, headers: H });
}

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { envelope, mailOrigin, sendLetter } from "@/lib/server/mail";
import { cleanEmail, hashToken, newToken, nextState, sourcePath, unsubscribeToken } from "@/lib/server/updates-core";
import { derivedCookieKey, ensureSteadySecret } from "@/lib/server/access";

/* POST { email, consent, source? } — ask for ReflectMe's updates. Double opt-in: one confirmation letter, nothing else until confirmed.
   The answer is the same whether or not the address was already on the list (no address can be probed). */
export const dynamic = "force-dynamic";
const H = { "cache-control": "private, no-store" };
const D = db as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const recent = new Map<string, number[]>();
function tooMany(key: string): boolean {
  const now = Date.now();
  const list = (recent.get(key) ?? []).filter((t) => now - t < 60 * 60 * 1000);
  list.push(now);
  recent.set(key, list);
  return list.length > 5;
}

export async function POST(req: NextRequest) {
  const from = req.headers.get("origin");
  if (from && new URL(from).host !== req.nextUrl.host && !/(^|\.)reflectme\.space$/.test(new URL(from).hostname)) return NextResponse.json({ error: "Refused." }, { status: 403, headers: H });
  const body = (await req.json().catch(() => null)) as { email?: string; consent?: boolean; source?: string; website?: string } | null;
  /* a hidden field people never fill: a robot that fills it gets the same quiet answer and nothing happens */
  if (body?.website) return NextResponse.json({ ok: true }, { headers: H });
  const email = cleanEmail(body?.email);
  if (!email) return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400, headers: H });
  if (body?.consent !== true) return NextResponse.json({ error: "Please tick the box to receive updates." }, { status: 400, headers: H });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (tooMany(`ip:${ip}`) || tooMany(`em:${email}`)) return NextResponse.json({ error: "Please wait a little and try again." }, { status: 429, headers: H });
  try {
    const row = await D.updateSubscriber.findUnique({ where: { email } });
    const act = nextState(row?.status ?? null);
    if (act !== "noop") {
      const confirm = newToken();
      await ensureSteadySecret();
      const unsub = unsubscribeToken(email, derivedCookieKey("updates-unsubscribe"));
      const data = { confirmHash: hashToken(confirm), status: "pending", source: sourcePath(body?.source) };
      if (act === "create") await D.updateSubscriber.create({ data: { email, ...data, unsubscribeHash: hashToken(unsub) } });
      else await D.updateSubscriber.update({ where: { email }, data });
      const origin = mailOrigin(req.nextUrl.origin);
      const letter = envelope(
        "You asked to receive ReflectMe's updates: new categories, journal pieces and news from the Mirror Entity (M.E.). Confirm with the button below. If it wasn't you, ignore this letter and nothing more will arrive.",
        `${origin}/api/updates/confirm?t=${encodeURIComponent(confirm)}`,
        "Confirm my updates",
        "ReflectMe updates"
      );
      await sendLetter({ to: email, subject: "Confirm your ReflectMe updates", ...letter });
    }
    return NextResponse.json({ ok: true }, { headers: H });
  } catch (e) {
    console.error("[updates/subscribe]", e instanceof Error ? e.message.slice(0, 120) : e);
    return NextResponse.json({ error: "Something went wrong. Please try again soon." }, { status: 503, headers: H });
  }
}

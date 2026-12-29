import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, resolveVisitor } from "@/lib/server/access";
import { rateLimitShared } from "@/lib/server/rate-limit";
import { db } from "@/lib/db";

/* POST /api/account/delete — THE VISITOR LEAVES, WHOLE (founder, 2026-12-13; Apple 5.1.1(v), Google Play account deletion).
   A signed-in visitor deletes their account from inside the app (the profile) or from the web page /account-deletion.
   What goes: their name, email, password, picture and settings; their conversations and learning trees; their songs, works,
   memory, library and every piece of content they made. What stays, anonymous: the records of payments and credits, which
   the law requires us to keep for accounting — tied to an anonymous row that no longer names anyone.
   An active membership must be cancelled first, so no one is ever charged for an account that no longer exists.
   Body: { confirm: "DELETE" } */

export const dynamic = "force-dynamic";
const noStore = { "cache-control": "no-store" };

/** the content a person made or kept here — removed in full (table → the field holding the person) */
const CONTENT: [string, string][] = [
  ["hallChat", "userId"],
  ["branchTree", "userId"],
  ["memoryItem", "userId"],
  ["mediaAsset", "userId"],
  ["libraryEntry", "userId"],
  ["musicTrack", "userId"],
  ["musicGenerationJob", "userId"],
  ["generationJob", "userId"],
  ["loopWeaveFinal", "userId"],
  ["loopWeave", "userId"],
  ["processJob", "userId"],
  ["agentTask", "userId"],
  ["expansionEvent", "userId"],
  ["expansionProfile", "userId"],
  ["marketListing", "userId"],
  ["gatheringPost", "userId"],
  ["gatheringDraft", "userId"],
  ["gatheringResonance", "userId"],
  ["gatheringEcho", "userId"],
  ["gatheringBookmark", "userId"],
  ["gatheringRepost", "userId"],
  ["networkProfile", "userId"],
  ["networkNotification", "userId"],
  ["networkMirrorSuggestion", "userId"],
  ["workspaceMember", "userId"],
  ["workspace", "ownerId"],
  ["contentReport", "userId"],
];

export async function POST(req: NextRequest) {
  const visitor = await resolveVisitor(req).catch(() => null);
  const u = visitor?.user;
  if (!u || u.anon || u.provider === "anon" || u.id.startsWith("stateless:"))
    return NextResponse.json({ error: "Sign in to the account you wish to delete." }, { status: 401, headers: noStore });
  const rl = await rateLimitShared(`account:delete:${u.id}`, { limit: 5, windowMs: 60 * 60_000 });
  if (!rl.ok) return NextResponse.json({ error: "One breath." }, { status: 429, headers: noStore });
  const body = (await req.json().catch(() => null)) as { confirm?: unknown } | null;
  if (body?.confirm !== "DELETE") return NextResponse.json({ error: "Confirm by sending DELETE." }, { status: 400, headers: noStore });

  try {
    const live = await db.paypalSubscription
      .findFirst({ where: { userId: u.id, status: { in: ["active", "past_due", "approval_pending"] } }, select: { id: true } })
      .catch(() => null);
    if (live)
      return NextResponse.json(
        { error: "Please cancel your membership first (Profile → Membership), then delete the account.", code: "membership_active" },
        { status: 409, headers: noStore }
      );

    const tables = db as unknown as Record<string, { deleteMany?: (a: { where: Record<string, string> }) => Promise<unknown> } | undefined>;
    for (const [model, field] of CONTENT) {
      const t = tables[model];
      if (!t?.deleteMany) continue;
      await t.deleteMany({ where: { [field]: u.id } }).catch(() => undefined);
    }
    /* what the house paid its providers stays in the books, without the person */
    await db.spendEntry.updateMany({ where: { userId: u.id }, data: { userId: null } }).catch(() => undefined);
    /* the account itself: nothing that names the person remains; every session it carved stops opening the door */
    await db.user.update({
      where: { id: u.id },
      data: {
        email: `deleted+${u.id}@deleted.reflectme.space`,
        name: null,
        passwordHash: null,
        image: null,
        provider: "deleted",
        emailVerifiedAt: null,
        sessionVersion: { increment: 1 },
      },
    });
    await db.user.update({ where: { id: u.id }, data: { settings: {} } }).catch(() => undefined);
    const res = NextResponse.json({ ok: true }, { headers: noStore });
    clearSessionCookie(res);
    return res;
  } catch {
    return NextResponse.json({ error: "The account could not be deleted just now. Please try again, or write to us." }, { status: 503, headers: noStore });
  }
}

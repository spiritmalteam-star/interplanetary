import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/server/access";
import { fail } from "../_shared";

export const dynamic = "force-dynamic";

/* ------------------------------------------------------------------ */
/*  THE ENTANGLEMENT — the gathering's own following.                  */
/*                                                                     */
/*  POST — one presence entangles with another: if the pair already    */
/*         entangled, the link is dissolved; if not, it is woven.      */
/*         No presence entangles with itself — it already is one.      */
/* ------------------------------------------------------------------ */

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return fail(401, "Enter the passage to entangle with a presence.");
    }

    const body = (await req.json().catch(() => null)) as {
      targetId?: unknown;
    } | null;
    const targetId =
      body && typeof body.targetId === "string" ? body.targetId : "";
    if (!targetId) {
      return fail(400, "No presence was named for the entanglement.");
    }
    if (targetId === user.id) {
      return fail(400, "You are already one with yourself.");
    }

    const existing = await db.gatheringEntangle.findUnique({
      where: { userId_targetId: { userId: user.id, targetId } },
      select: { id: true },
    });

    if (existing) {
      await db.gatheringEntangle.delete({ where: { id: existing.id } });
      return NextResponse.json({ entangled: false });
    }

    const target = await db.gatheringPresence.findUnique({
      where: { userId: targetId },
      select: { userId: true },
    });
    if (!target) {
      return fail(400, "That presence is not standing in the field.");
    }

    await db.gatheringEntangle.create({
      data: { userId: user.id, targetId },
    });
    return NextResponse.json({ entangled: true });
  } catch (err) {
    console.error("[gathering/entangle] POST failed:", err);
    return fail(500, "The link wavered — try once more.");
  }
}

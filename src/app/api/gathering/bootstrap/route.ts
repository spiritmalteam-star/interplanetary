import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  resolveActor,
  keepActorCookie,
  isStateless,
  astralName,
  avatarSeedOf,
  REGIONS,
  type ResolvedActor,
} from "@/lib/server/gathering";

/* ------------------------------------------------------------------ */
/*  GET /api/gathering/bootstrap — the gathering's first breath.       */
/*                                                                     */
/*  One call answers everything an arriving walker needs: who they are */
/*  here (their name — the account's own, or the astral name the       */
/*  fountain gave their anonymous passage), their sigil seed, their    */
/*  kept profile (bio, region, settings), how many walk the field      */
/*  now, and what each region carries.                                 */
/* ------------------------------------------------------------------ */

export async function GET(req: NextRequest) {
  let resolved: ResolvedActor;
  try {
    resolved = await resolveActor(req);
  } catch {
    return NextResponse.json({ error: "The passage is momentarily quiet." }, { status: 500 });
  }
  const { actor } = resolved;
  if (isStateless(actor)) {
    return keepActorCookie(
      NextResponse.json({
        identity: {
          key: actor.key,
          name: actor.name,
          signedIn: actor.signedIn,
          avatarSeed: avatarSeedOf(actor.key),
          bio: "",
          region: null,
          showRegion: true,
          radioAutoplay: false,
        },
        hereNow: 0,
        regions: REGIONS.map((r) => ({ id: r.id, name: r.name, glyph: r.glyph, intention: null, count: 0 })),
        stateless: true,
      }),
      resolved
    );
  }

  try {
    /* THE PROFILE'S OWN ROW — kept for every gatherer: the astral name
       is written once and stays until the gatherer chooses their own. */
    const profile = await db.gatheringProfile.upsert({
      where: { visitorKey: actor.key },
      create: {
        visitorKey: actor.key,
        name: actor.name,
        avatarSeed: avatarSeedOf(actor.key),
      },
      update: {},
    });

    const seventySecondsAgo = new Date(Date.now() - 70_000);
    const [hereNow, presences] = await Promise.all([
      db.gatheringPresence.count({ where: { updatedAt: { gte: seventySecondsAgo } } }),
      db.gatheringPresence.findMany({
        where: { updatedAt: { gte: seventySecondsAgo } },
        select: { region: true, intention: true },
      }),
    ]);

    /* each region's own intention — the newest one breathed over it */
    const regionIntentions = new Map<string, string>();
    for (const p of presences) {
      if (p.region && p.intention && !regionIntentions.has(p.region)) {
        regionIntentions.set(p.region, p.intention);
      }
    }

    return keepActorCookie(
      NextResponse.json({
        identity: {
          key: actor.key,
          name: profile.name,
          signedIn: actor.signedIn,
          avatarSeed: profile.avatarSeed,
          bio: profile.bio ?? "",
          region: profile.region,
          showRegion: profile.showRegion,
          radioAutoplay: profile.radioAutoplay,
        },
        hereNow,
        regions: REGIONS.map((r) => ({
          id: r.id,
          name: r.name,
          glyph: r.glyph,
          intention: regionIntentions.get(r.id) ?? null,
          count: presences.filter((p) => p.region === r.id).length,
        })),
        stateless: false,
      }),
      resolved
    );
  } catch (err) {
    console.error("[gathering/bootstrap] failed:", err);
    return keepActorCookie(
      NextResponse.json({
        identity: {
          key: actor.key,
          name: actor.name || astralName(actor.key),
          signedIn: actor.signedIn,
          avatarSeed: avatarSeedOf(actor.key),
          bio: "",
          region: null,
          showRegion: true,
          radioAutoplay: false,
        },
        hereNow: 0,
        regions: REGIONS.map((r) => ({ id: r.id, name: r.name, glyph: r.glyph, intention: null, count: 0 })),
        stateless: true,
      }),
      resolved
    );
  }
}

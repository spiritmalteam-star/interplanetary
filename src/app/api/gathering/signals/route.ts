import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { resolveGatherer, postingAllowed, markPosted } from "@/lib/server/gathering-auth";
import {
  BODY_MAX,
  MEDIA_LIMITS,
  SIGNAL_KINDS,
  FIELD_REGIONS,
  weaveScore,
} from "@/lib/gathering";

export const maxDuration = 30;

/* ------------------------------------------------------------------ */
/*  THE SIGNALS — the weave of the field.                               */
/*                                                                      */
/*  The law of the house: only what a real gatherer publishes may       */
/*  enter. No seeds, no placeholder voices, no invented crowd. GET      */
/*  serves three readings of the same truth: `weave` (the creation-     */
/*  first algorithm), `latest` (the raw river), `mine` (one's own).     */
/* ------------------------------------------------------------------ */

const KIND_IDS = new Set(SIGNAL_KINDS.map((k) => k.id));
const MEDIA_TYPES = new Set(["image", "video", "audio"]);
const REGION_IDS = new Set(FIELD_REGIONS.map((r) => r.id));
const FETCH_WINDOW = 240;

interface SignalRow {
  id: string;
  clientKey: string;
  displayName: string;
  avatarSeed: string;
  kind: string;
  body: string;
  mediaType: string | null;
  mediaData: string | null;
  mediaName: string | null;
  region: string | null;
  resonanceCount: number;
  createdAt: string;
  resonatedByMe: boolean;
  mine: boolean;
}

export async function GET(req: NextRequest) {
  const gatherer = await resolveGatherer(req);
  const sp = req.nextUrl.searchParams;
  const mode = sp.get("mode") ?? "weave";
  const limit = Math.min(30, Math.max(6, Number(sp.get("limit") ?? 14)));
  const offset = Math.max(0, Number(sp.get("offset") ?? 0));
  const region = sp.get("region");

  const where = {
    ...(region && REGION_IDS.has(region) ? { region } : {}),
    ...(mode === "mine" && gatherer.clientKey
      ? { clientKey: gatherer.clientKey }
      : {}),
  };

  const rows = await db.gatheringSignal.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: FETCH_WINDOW,
  });

  let resonatedSet = new Set<string>();
  if (gatherer.clientKey && rows.length > 0) {
    const mine = await db.gatheringResonance.findMany({
      where: { clientKey: gatherer.clientKey, signalId: { in: rows.map((r) => r.id) } },
      select: { signalId: true },
    });
    resonatedSet = new Set(mine.map((m) => m.signalId));
  }

  const shaped: SignalRow[] = rows.map((r) => ({
    id: r.id,
    clientKey: r.clientKey,
    displayName: r.displayName,
    avatarSeed: r.avatarSeed,
    kind: r.kind,
    body: r.body,
    mediaType: r.mediaType,
    mediaData: r.mediaData,
    mediaName: r.mediaName,
    region: r.region,
    resonanceCount: r.resonanceCount,
    createdAt: r.createdAt.toISOString(),
    resonatedByMe: resonatedSet.has(r.id),
    mine: !!gatherer.clientKey && r.clientKey === gatherer.clientKey,
  }));

  let out: SignalRow[];
  if (mode === "weave") {
    out = shaped
      .map((s) => ({
        s,
        score: weaveScore({
          resonanceCount: s.resonanceCount,
          kind: s.kind,
          createdAt: s.createdAt,
          hasMedia: !!s.mediaType,
        }),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(offset, offset + limit)
      .map((x) => x.s);
  } else {
    out = shaped.slice(offset, offset + limit);
  }

  return NextResponse.json({
    signals: out,
    hasMore: shaped.length > offset + limit,
    total: shaped.length,
    signedIn: gatherer.signedIn,
  });
}

export async function POST(req: NextRequest) {
  const gatherer = await resolveGatherer(req);
  if (!gatherer.clientKey) {
    return NextResponse.json(
      { error: "The field could not read your key. Refresh and return." },
      { status: 401 }
    );
  }
  if (!postingAllowed(gatherer.clientKey)) {
    return NextResponse.json(
      { error: "Rest a breath between signals — the field listens best unhurried." },
      { status: 429 }
    );
  }

  const b = (await req.json().catch(() => null)) as {
    kind?: string;
    body?: string;
    mediaType?: string;
    mediaData?: string;
    mediaName?: string;
    displayName?: string;
    avatarSeed?: string;
    region?: string;
  } | null;

  if (!b) {
    return NextResponse.json({ error: "The field received nothing." }, { status: 400 });
  }

  const kind = KIND_IDS.has(b.kind ?? "") ? (b.kind as string) : "intention";
  const body = (b.body ?? "").trim().slice(0, BODY_MAX);
  const mediaType =
    b.mediaType && MEDIA_TYPES.has(b.mediaType) ? b.mediaType : null;
  const mediaData =
    mediaType &&
    typeof b.mediaData === "string" &&
    b.mediaData.startsWith(`data:${mediaType}/`)
      ? b.mediaData
      : null;
  const region = b.region && REGION_IDS.has(b.region) ? b.region : null;
  const mediaName =
    typeof b.mediaName === "string" ? b.mediaName.slice(0, 120) : null;

  if (!body && !mediaData) {
    return NextResponse.json(
      { error: "A signal needs words, a picture, a sound — something held." },
      { status: 400 }
    );
  }
  if (mediaData && mediaData.length > MEDIA_LIMITS[mediaType]) {
    return NextResponse.json(
      { error: `The ${mediaType} is too heavy for the field to carry. Keep it under ${Math.round(MEDIA_LIMITS[mediaType] / 1048576)}MB.` },
      { status: 413 }
    );
  }

  /* the passage name wins for signed visitors; wanderers speak
     under the astral name their own browser holds */
  const displayName = gatherer.signedIn
    ? (gatherer.session?.name?.trim() ||
       gatherer.session?.email.split("@")[0] ||
       "Wanderer").slice(0, 60)
    : (b.displayName ?? "Astra the Wanderer").slice(0, 60);
  const avatarSeed = (b.avatarSeed ?? "1").slice(0, 40);

  const created = await db.gatheringSignal.create({
    data: {
      clientKey: gatherer.clientKey,
      displayName,
      avatarSeed,
      kind,
      body,
      mediaType,
      mediaData,
      mediaName,
      region,
    },
  });

  /* the publisher's presence comes alive with their first word */
  await db.gatheringPresence.upsert({
    where: { clientKey: gatherer.clientKey },
    create: {
      clientKey: gatherer.clientKey,
      displayName,
      avatarSeed,
      lastSeen: new Date(),
    },
    update: { displayName, avatarSeed, lastSeen: new Date() },
  });

  markPosted(gatherer.clientKey);

  return NextResponse.json({
    signal: {
      id: created.id,
      clientKey: created.clientKey,
      displayName: created.displayName,
      avatarSeed: created.avatarSeed,
      kind: created.kind,
      body: created.body,
      mediaType: created.mediaType,
      mediaData: created.mediaData,
      mediaName: created.mediaName,
      region: created.region,
      resonanceCount: created.resonanceCount,
      createdAt: created.createdAt.toISOString(),
      resonatedByMe: false,
      mine: true,
    } satisfies SignalRow,
  });
}

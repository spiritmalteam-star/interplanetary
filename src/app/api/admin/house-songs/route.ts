import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdminRequest } from "@/lib/server/admin";
import { getSessionUser } from "@/lib/server/access";
import { createMusicJob, settleMusicJob } from "@/lib/server/music/job";
import { HOUSE_MODES, HOUSE_SETS, readHouse, writeHouse, type HouseState } from "@/lib/server/music/house";

/* THE HOUSE'S TEN SONGS (founder, 2026-12-13) — founder only.
   POST: begins the ten songs (three sets: 6 + 3 + 1), owned by the founder's account, never charged.
   GET:  moves the songs along (each look starts at most two more) and lists every finished one as a house song.
   POST { action: "create", words, mode, count, instrumental, lyrics? }: the founder's own song(s); they wait as drafts.
   POST { action: "publish", id, on }: puts a song into the hall's player, or takes it out (hidden, never deleted). */
export const dynamic = "force-dynamic";
export const maxDuration = 300;
const H = { "cache-control": "no-store" };

async function progress(state: HouseState): Promise<HouseState> {
  if (!state.ownerId || state.jobs.length === 0) return state;
  for (const id of state.jobs) await settleMusicJob(id, state.ownerId).catch(() => undefined);
  const rows = await db.musicTrack.findMany({
    where: { jobId: { in: state.jobs }, localFile: { not: null } },
    orderBy: { createdAt: "asc" },
    select: { id: true, title: true, localFile: true, jobId: true },
  });
  const tracks = rows.map((r) => ({ id: r.id, title: r.title, file: r.localFile! }));
  if (tracks.length !== state.tracks.length) {
    /* a newly finished song of the founder's own begins as a draft */
    const known = new Set(state.tracks.map((t) => t.id));
    const fresh = rows.filter((r) => !known.has(r.id) && state.custom.includes(r.jobId ?? "")).map((r) => r.id);
    const next = { ...state, tracks, off: [...state.off, ...fresh] };
    await writeHouse(next, "house-songs");
    return next;
  }
  return state;
}

async function view(state: HouseState) {
  const jobs = state.jobs.length ? await db.musicGenerationJob.findMany({ where: { id: { in: state.jobs } }, include: { tracks: { select: { status: true } } } }) : [];
  const all = jobs.flatMap((j) => j.tracks);
  return {
    started: state.jobs.some((j) => !state.custom.includes(j)),
    total: all.length,
    ready: state.tracks.length,
    making: all.filter((x) => x.status === "pending" || x.status === "rendering").length,
    failed: all.filter((x) => x.status === "failed").length,
    tracks: state.tracks.map((x) => ({ id: x.id, title: x.title, on: !state.off.includes(x.id), url: `/api/music-audio/${x.file}` })),
  };
}

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Founder only." }, { status: 403, headers: H });
  const state = await progress(await readHouse(true));
  return NextResponse.json(await view(state), { headers: H });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "Founder only." }, { status: 403, headers: H });
  const me = await getSessionUser(req);
  if (!me) return NextResponse.json({ error: "Sign in again." }, { status: 401, headers: H });
  const body = (await req.json().catch(() => ({}))) as {
    again?: boolean; action?: string; id?: unknown; on?: unknown; words?: unknown; mode?: unknown; count?: unknown; instrumental?: unknown; lyrics?: unknown;
  };
  const current = await readHouse(true);

  if (body.action === "publish") {
    const id = typeof body.id === "string" ? body.id : "";
    if (!current.tracks.some((t) => t.id === id)) return NextResponse.json({ error: "That song is not one of the house's." }, { status: 404, headers: H });
    const off = body.on === true ? current.off.filter((x) => x !== id) : current.off.includes(id) ? current.off : [...current.off, id];
    const next = { ...current, off };
    await writeHouse(next, me.email);
    return NextResponse.json(await view(next), { headers: H });
  }

  if (body.action === "create") {
    const words = typeof body.words === "string" ? body.words.trim().slice(0, 600) : "";
    if (words.length < 3) return NextResponse.json({ error: "Write a few words about the song." }, { status: 400, headers: H });
    const mode = (HOUSE_MODES as readonly string[]).includes(String(body.mode)) ? String(body.mode) : "freestyle";
    const count = Math.max(1, Math.min(4, Math.floor(Number(body.count) || 1)));
    const lyrics = typeof body.lyrics === "string" && body.lyrics.trim() ? body.lyrics.trim().slice(0, 3000) : null;
    const instrumental = lyrics ? false : body.instrumental !== false;
    const making = await db.musicGenerationTrack.count({ where: { jobId: { in: current.jobs }, status: { in: ["pending", "rendering"] } } });
    if (making + count > 12) return NextResponse.json({ error: "Many songs are still being made. Wait for some to finish.", ...(await view(current)) }, { status: 429, headers: H });
    try {
      const { view: job } = await createMusicJob({
        visitorId: me.id, userId: me.id, mode, intention: words, civilization: null, language: "en", shape: null, studio: null,
        userLyrics: lyrics, instrumental, count,
      });
      /* named as a house job BEFORE its first song is claimed, so it is never charged */
      const next: HouseState = { ...current, ownerId: current.ownerId ?? me.id, jobs: [...current.jobs, job.id], custom: [...current.custom, job.id] };
      await writeHouse(next, me.email);
      return NextResponse.json(await view(await progress(next)), { headers: H });
    } catch (err) {
      console.error("[house-songs] create refused:", err instanceof Error ? err.message.slice(0, 160) : "unknown");
      return NextResponse.json({ error: "The song could not be started." }, { status: 502, headers: H });
    }
  }

  const houseSets = current.jobs.filter((j) => !current.custom.includes(j));
  if (houseSets.length && body.again !== true) return NextResponse.json({ error: "The house's songs are already being made.", ...(await view(current)) }, { status: 409, headers: H });
  const jobs: string[] = [];
  /* the jobs are named as house jobs BEFORE their first song is claimed, so no song is ever charged */
  /* earlier songs (the first ten, the founder's own) always stay: new jobs are added, never swapped in */
  const state: HouseState = { ...current, ownerId: me.id };
  for (const set of HOUSE_SETS) {
    const { view: job } = await createMusicJob({
      visitorId: me.id,
      userId: me.id,
      mode: set.mode,
      intention: set.intention,
      civilization: null,
      language: "en",
      shape: null,
      studio: null,
      userLyrics: null,
      instrumental: true,
      count: set.count,
    });
    jobs.push(job.id);
    await writeHouse({ ...state, jobs: [...current.jobs, ...jobs] }, me.email);
  }
  const started = await progress({ ...state, jobs: [...current.jobs, ...jobs] });
  return NextResponse.json(await view(started), { headers: H });
}

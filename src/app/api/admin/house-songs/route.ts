import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdminRequest } from "@/lib/server/admin";
import { getSessionUser } from "@/lib/server/access";
import { createMusicJob, settleMusicJob } from "@/lib/server/music/job";
import { HOUSE_SETS, readHouse, writeHouse, type HouseState } from "@/lib/server/music/house";

/* THE HOUSE'S TEN SONGS (founder, 2026-12-13) — founder only.
   POST: begins the ten songs (three sets: 6 + 3 + 1), owned by the founder's account, never charged.
   GET:  moves the songs along (each look starts at most two more) and lists every finished one as a house song. */
export const dynamic = "force-dynamic";
export const maxDuration = 300;
const H = { "cache-control": "no-store" };

async function progress(state: HouseState): Promise<HouseState> {
  if (!state.ownerId || state.jobs.length === 0) return state;
  for (const id of state.jobs) await settleMusicJob(id, state.ownerId).catch(() => undefined);
  const rows = await db.musicTrack.findMany({
    where: { jobId: { in: state.jobs }, localFile: { not: null } },
    orderBy: { createdAt: "asc" },
    select: { id: true, title: true, localFile: true },
  });
  const tracks = rows.map((r) => ({ id: r.id, title: r.title, file: r.localFile! }));
  if (tracks.length !== state.tracks.length) {
    const next = { ...state, tracks };
    await writeHouse(next, "house-songs");
    return next;
  }
  return state;
}

async function view(state: HouseState) {
  const jobs = state.jobs.length ? await db.musicGenerationJob.findMany({ where: { id: { in: state.jobs } }, include: { tracks: { select: { status: true } } } }) : [];
  const all = jobs.flatMap((j) => j.tracks);
  return {
    started: state.jobs.length > 0,
    total: all.length,
    ready: state.tracks.length,
    making: all.filter((x) => x.status === "pending" || x.status === "rendering").length,
    failed: all.filter((x) => x.status === "failed").length,
    tracks: state.tracks.map((x) => ({ id: x.id, title: x.title })),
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
  const body = (await req.json().catch(() => ({}))) as { again?: boolean };
  const current = await readHouse(true);
  if (current.jobs.length && body.again !== true) return NextResponse.json({ error: "The house's songs are already being made.", ...(await view(current)) }, { status: 409, headers: H });
  const jobs: string[] = [];
  /* the jobs are named as house jobs BEFORE their first song is claimed, so no song is ever charged */
  const state: HouseState = { ownerId: me.id, jobs, tracks: body.again === true ? current.tracks : [] };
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
    await writeHouse({ ...state, jobs: [...jobs] }, me.email);
  }
  const started = await progress({ ...state, jobs });
  return NextResponse.json(await view(started), { headers: H });
}

/* THE HOUSE'S OWN SONGS (founder, 2026-12-13) — ten real songs the founder makes once for the hall's music. They belong to the
   founder's account (a song must have an owner), are never charged to anyone, and are the ONLY songs any visitor may play
   without owning them: the audio door asks this list. Kept in PlatformConfig "house-songs". */

import { db } from "@/lib/db";

const KEY = "house-songs";

export type HouseTrack = { id: string; title: string; file: string };
/* THE FOUNDER'S STUDIO (founder, 2026-12-13): songs the founder writes wait as drafts (`off`) until published into the player;
   taking a song out only hides it — nothing is deleted. `custom` names the founder's own jobs, whose new songs start as drafts. */
export type HouseState = { ownerId: string | null; jobs: string[]; tracks: HouseTrack[]; off: string[]; custom: string[] };

const EMPTY: HouseState = { ownerId: null, jobs: [], tracks: [], off: [], custom: [] };
const ids = (x: unknown): string[] => (Array.isArray(x) ? x.filter((y): y is string => typeof y === "string") : []);
let cache: { at: number; v: HouseState } | null = null;

export async function readHouse(fresh = false): Promise<HouseState> {
  if (!fresh && cache && Date.now() - cache.at < 30_000) return cache.v;
  try {
    const row = await db.platformConfig.findUnique({ where: { key: KEY } });
    const v = (row?.value ?? {}) as Partial<HouseState>;
    const state: HouseState = {
      ownerId: typeof v.ownerId === "string" ? v.ownerId : null,
      jobs: ids(v.jobs),
      off: ids(v.off),
      custom: ids(v.custom),
      tracks: Array.isArray(v.tracks)
        ? v.tracks.filter((x): x is HouseTrack => !!x && typeof x.id === "string" && typeof x.file === "string").map((x) => ({ id: x.id, title: String(x.title ?? ""), file: x.file }))
        : [],
    };
    cache = { at: Date.now(), v: state };
    return state;
  } catch {
    return EMPTY;
  }
}

export async function writeHouse(state: HouseState, by: string): Promise<void> {
  const value = state as unknown as object;
  await db.platformConfig.upsert({ where: { key: KEY }, create: { key: KEY, value, updatedBy: by }, update: { value, updatedBy: by } });
  cache = { at: Date.now(), v: state };
}

export async function isHouseJob(jobId: string): Promise<boolean> {
  return (await readHouse()).jobs.includes(jobId);
}

/** the songs every visitor hears: the house's songs minus the ones held back */
export function publishedTracks(state: HouseState): HouseTrack[] {
  return state.tracks.filter((t) => !state.off.includes(t.id));
}

/* THE HALL'S MUSIC (founder, 2026-12-14): the house player plays the house's songs AND the songs in the founder's own library
   (the founder's Aether songs, minus those hidden from the shelf). Visitors see only titles — never whose library they come from. */
let hallCache: { at: number; v: HouseTrack[] } | null = null;

async function founderLibrary(state: HouseState): Promise<HouseTrack[]> {
  const { ADMIN_EMAIL } = await import("@/lib/server/admin");
  const founder = state.ownerId
    ? { id: state.ownerId }
    : await db.user.findFirst({ where: { email: ADMIN_EMAIL }, select: { id: true } });
  if (!founder) return [];
  const rows = await db.musicTrack.findMany({
    where: { userId: founder.id, status: { in: ["ready", "mirrored"] }, localFile: { not: null } },
    select: { id: true, title: true, localFile: true, jobId: true },
    orderBy: { createdAt: "desc" },
    take: 80,
  });
  const jobIds = rows.map((r) => r.jobId).filter((x): x is string => !!x);
  const hidden = jobIds.length
    ? new Set((await db.musicGenerationJob.findMany({ where: { id: { in: jobIds }, hiddenAt: { not: null } }, select: { id: true } })).map((j) => j.id))
    : new Set<string>();
  return rows
    .filter((r) => r.localFile && !(r.jobId && hidden.has(r.jobId)))
    .map((r) => ({ id: `lib-${r.id}`, title: r.title, file: r.localFile as string }));
}

/** every song the hall's player may play: the house's published songs, then the founder's library (no file twice) */
export async function hallTracks(fresh = false): Promise<HouseTrack[]> {
  if (!fresh && hallCache && Date.now() - hallCache.at < 60_000) return hallCache.v;
  const state = await readHouse(fresh);
  const house = publishedTracks(state);
  let library: HouseTrack[] = [];
  try {
    library = await founderLibrary(state);
  } catch (err) {
    console.error("[music/house] the founder's library could not be read (the house's songs still play):", err);
  }
  const seen = new Set(house.map((t) => t.file));
  const v = [...house, ...library.filter((t) => !seen.has(t.file) && seen.add(t.file))];
  hallCache = { at: Date.now(), v };
  return v;
}

export async function isHouseFile(file: string): Promise<boolean> {
  return (await hallTracks()).some((t) => t.file === file);
}

/** the moods a founder's song may take (the engine's own modes) */
export const HOUSE_MODES = ["calming-frequencies", "restorative", "light-transmission", "freestyle", "other-stars", "reprogramming", "mirror-transmission", "soundtrack"] as const;

/** the ten songs: three sets, each one vibe in its own songs (6 + 3 + 1) */
export const HOUSE_SETS: { mode: string; intention: string; count: number }[] = [
  { mode: "calming-frequencies", intention: "A calm, spacious soundscape for a crystal hall of light: soft pads, gentle piano, warm strings, peaceful and uplifting, for listening while talking with the Mirror", count: 6 },
  { mode: "restorative", intention: "Deep meditation and healing: singing bowls, soft drones, slow breath, a quiet heart opening", count: 3 },
  { mode: "light-transmission", intention: "A tender lullaby of starlight for sleep: very soft, slow, and kind", count: 1 },
];

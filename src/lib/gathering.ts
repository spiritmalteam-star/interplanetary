/* ------------------------------------------------------------------ */
/*  THE GATHERING — shared field constants.                             */
/*                                                                      */
/*  The house's law of purpose: the landing and the chats are for       */
/*  creating and discovering; the Gathering is for connecting,          */
/*  sharing and co-creating. Nothing appears here that a real           */
/*  visitor did not publish — no seeds, no placeholder voices.          */
/* ------------------------------------------------------------------ */

/* ---------------- the field regions ---------------- */

export interface FieldRegion {
  id: string;
  name: string;
  x: number; // percent position on the field map
  y: number;
}

export const FIELD_REGIONS: FieldRegion[] = [
  { id: "arctic", name: "Arctic Circle", x: 50, y: 9 },
  { id: "north-america", name: "North America", x: 20, y: 30 },
  { id: "south-america", name: "South America", x: 30, y: 63 },
  { id: "europe", name: "Europe", x: 48, y: 26 },
  { id: "africa", name: "Africa", x: 50, y: 55 },
  { id: "middle-east", name: "Middle East", x: 60, y: 39 },
  { id: "south-asia", name: "South Asia", x: 69, y: 45 },
  { id: "east-asia", name: "East Asia", x: 80, y: 33 },
  { id: "oceania", name: "Oceania", x: 84, y: 69 },
  { id: "open-sea", name: "The Open Sea", x: 90, y: 50 },
  { id: "inner-earth", name: "Inner Earth", x: 50, y: 90 },
];

export function regionName(id: string | null | undefined): string | null {
  if (!id) return null;
  return FIELD_REGIONS.find((r) => r.id === id)?.name ?? null;
}

/* ---------------- the radio intentions ----------------
   Artistic, meditative frequency families — spoken of as
   listening companions, never as medicine. */

export interface RadioIntention {
  id: string;
  label: string;
  freqHz: number;
  note: string;
}

export const RADIO_INTENTIONS: RadioIntention[] = [
  { id: "grounding", label: "Grounding", freqHz: 396, note: "roots, earth, the long exhale" },
  { id: "release", label: "Release", freqHz: 417, note: "letting the old weight fall" },
  { id: "defragment", label: "Defragment", freqHz: 528, note: "tidying the scattered pieces" },
  { id: "heartbridge", label: "Heartbridge", freqHz: 639, note: "meeting others without armor" },
  { id: "vision", label: "Vision", freqHz: 741, note: "seeing clearly, speaking true" },
  { id: "crownlight", label: "Crownlight", freqHz: 963, note: "the quiet above the noise" },
  { id: "deeprest", label: "Deep Rest", freqHz: 174, note: "the deepest floor of calm" },
  { id: "clarity", label: "Clarity", freqHz: 285, note: "the fog lifting off the water" },
];

/* ---------------- the astral identity ----------------
   A wanderer without an account carries a name the field gives
   them — stable for as long as they keep it. */

const ASTRA_FIRST = [
  "Astra", "Vela", "Nyx", "Oriel", "Kestra", "Auren", "Seraphel",
  "Vesper", "Elowen", "Amaris", "Cyra", "Lumen", "Ishta", "Solenne",
  "Thalia", "Mirai", "Azura", "Selene", "Indira", "Althea",
];

const ASTRA_TITLE = [
  "the Wanderer", "of the Ninth Field", "Starwake", "the Quiet Flame",
  "Dawnstring", "of the Blue Hour", "Starwoven", "the Listener",
  "of Nine Rivers", "the Cartographer", "Moonset", "the Kindled",
  "of the Long Night", "Silverthroat", "the Seer", "of the Turning Leaf",
  "the Weaver", "of Still Water", "Emberlight", "the Wayfarer",
];

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function astralName(key: string): string {
  const h = hashString(key);
  return `${ASTRA_FIRST[h % ASTRA_FIRST.length]} ${ASTRA_TITLE[Math.floor(h / 7) % ASTRA_TITLE.length]}`;
}

/* ---------------- the avatar ----------------
   A gradient the field weaves from the seed — no images,
   no uploads needed to have a face in the crowd. */

export function avatarGradient(seed: string): string {
  const h = hashString(seed || "1");
  const hue1 = h % 360;
  const hue2 = (hue1 + 60 + (h % 90)) % 360;
  return `linear-gradient(135deg, hsl(${hue1} 62% 58%) 0%, hsl(${hue2} 70% 44%) 100%)`;
}

export function avatarInitial(name: string): string {
  return (name.trim()[0] ?? "*").toUpperCase();
}

/* ---------------- media law ---------------- */

export const MEDIA_LIMITS: Record<string, number> = {
  image: 3.5 * 1024 * 1024,
  video: 9 * 1024 * 1024,
  audio: 6 * 1024 * 1024,
};

export const BODY_MAX = 700;

/* ---------------- signal kinds ---------------- */

export type SignalKind =
  | "intention"
  | "artwork"
  | "book"
  | "image"
  | "video"
  | "audio"
  | "vision";

export const SIGNAL_KINDS: { id: SignalKind; label: string }[] = [
  { id: "intention", label: "Intention" },
  { id: "artwork", label: "Artwork" },
  { id: "book", label: "Book" },
  { id: "image", label: "Image" },
  { id: "video", label: "Video" },
  { id: "audio", label: "Sound" },
  { id: "vision", label: "Vision" },
];

/* ---------------- the client key ----------------
   Signed visitors key as "user:<id>"; wanderers carry a local
   key in their own browser and choose when to be seen. */

const KEY_STORAGE = "gathering.key";
const NAME_STORAGE = "gathering.name";
const BIO_STORAGE = "gathering.bio";
const SETTINGS_STORAGE = "gathering.settings";
const PLAYLIST_STORAGE = "gathering.playlist";

export function localGatheringKey(): string {
  if (typeof window === "undefined") return "anon:unknown";
  let k = window.localStorage.getItem(KEY_STORAGE);
  if (!k) {
    const rnd =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID().replace(/-/g, "").slice(0, 20)
        : Math.random().toString(36).slice(2) + Date.now().toString(36);
    k = `anon:${rnd}`;
    window.localStorage.setItem(KEY_STORAGE, k);
  }
  return k;
}

export function localAstralName(key: string): string {
  if (typeof window === "undefined") return "Astra the Wanderer";
  let n = window.localStorage.getItem(NAME_STORAGE);
  if (!n) {
    n = astralName(key);
    window.localStorage.setItem(NAME_STORAGE, n);
  }
  return n;
}

export function renameAstralSelf(key: string): string {
  if (typeof window === "undefined") return "Astra the Wanderer";
  const n = astralName(`${key}:${Date.now()}`);
  window.localStorage.setItem(NAME_STORAGE, n);
  return n;
}

export function setLocalAstralName(name: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(NAME_STORAGE, name);
}

export function getLocalBio(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(BIO_STORAGE) ?? "";
}

export function setLocalBio(bio: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(BIO_STORAGE, bio.slice(0, 280));
}

/* ---------------- personal settings ---------------- */

export interface GatheringSettings {
  reduceMotion: boolean;
  radioAutoplay: boolean;
  showRegion: boolean;
}

export const DEFAULT_SETTINGS: GatheringSettings = {
  reduceMotion: false,
  radioAutoplay: false,
  showRegion: true,
};

export function getLocalSettings(): GatheringSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GatheringSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function setLocalSettings(s: GatheringSettings): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SETTINGS_STORAGE, JSON.stringify(s));
}

/* ---------------- the personal playlist ----------------
   Tracks the wanderer wove themselves — kept in their own
   browser, played when they choose their own company. */

export interface PlaylistTrack {
  id: string;
  title: string;
  intention: string;
  freqHz: number;
  paramsB64: string;
  createdAt: number;
}

export function getLocalPlaylist(): PlaylistTrack[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PLAYLIST_STORAGE);
    if (!raw) return [];
    const list = JSON.parse(raw) as PlaylistTrack[];
    return Array.isArray(list) ? list.slice(0, 200) : [];
  } catch {
    return [];
  }
}

export function addToLocalPlaylist(t: PlaylistTrack): PlaylistTrack[] {
  const list = [t, ...getLocalPlaylist()].slice(0, 200);
  if (typeof window !== "undefined")
    window.localStorage.setItem(PLAYLIST_STORAGE, JSON.stringify(list));
  return list;
}

export function removeFromLocalPlaylist(id: string): PlaylistTrack[] {
  const list = getLocalPlaylist().filter((x) => x.id !== id);
  if (typeof window !== "undefined")
    window.localStorage.setItem(PLAYLIST_STORAGE, JSON.stringify(list));
  return list;
}

/* ---------------- the weave's algorithm ----------------
   Creation-first ranking: works people made (art, sound, books,
   video) rise, resonances weigh in, and time softens every score.
   Built for evolution and self-discovery, not for the endless scroll. */

export function weaveScore(s: {
  resonanceCount: number;
  kind: string;
  createdAt: string;
  hasMedia: boolean;
}): number {
  const ageH = (Date.now() - new Date(s.createdAt).getTime()) / 3600000;
  const freshness = Math.exp(-ageH / 72); // two-day half-life of attention
  const kindWeight =
    s.kind === "artwork" || s.kind === "video" || s.kind === "audio"
      ? 4
      : s.kind === "book" || s.kind === "image"
        ? 3
        : s.kind === "vision"
          ? 2
          : 1;
  return (
    s.resonanceCount * 3 +
    (s.hasMedia ? 4 : 0) +
    kindWeight +
    freshness * 6
  );
}

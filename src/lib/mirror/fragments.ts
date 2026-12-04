/* ------------------------------------------------------------------ */
/*  THE MIRROR'S FRAGMENTS — one Mirror, fourteen pieces.              */
/*                                                                     */
/*  The 13 scope pieces and M.E.'s core, cut from one crystal. Each    */
/*  piece is an ENTRANCE into a capability that already exists: it     */
/*  never owns a route of its own, it calls the same handler the       */
/*  crown's hands call (a landing scope's dress, or a workspace tab).  */
/*  Positions come from the supplied artwork's manifest (1536×1024);   */
/*  polygons are in canvas pixels. Generated from manifest.json —      */
/*  edit the ENTRANCE map by hand, never the geometry.                 */
/*                                                                     */
/*  Pure data: no React, no I/O (unit-tested).                         */
/* ------------------------------------------------------------------ */

import type { LandingScopeKey, ToolTabKey } from "@/lib/mirror-store";

export const FRAGMENT_CANVAS = { width: 1536, height: 1024 } as const;
export const FRAGMENT_ASSET_BASE = "/mirror-fragments/v1";
export const FRAGMENT_PLATE = `${FRAGMENT_ASSET_BASE}/plate.webp`;

export type FragmentId =
  | "interplanetary"
  | "manifest"
  | "invent"
  | "aether-melody"
  | "quantum"
  | "hyperx"
  | "book-waver"
  | "akashic"
  | "mirror-os"
  | "artx"
  | "evolvemed"
  | "particlex"
  | "healing"
  | "mirror-core";

export type FragmentEntrance =
  | { kind: "scope"; key: LandingScopeKey }
  | { kind: "tab"; key: ToolTabKey };

export interface FragmentDef {
  id: FragmentId;
  /** the visible name (an i18n key — English is the key) */
  label: string;
  alt: string;
  /** reading order, 1..14 (the core is last) */
  position: number;
  file: string;
  bounds: { x: number; y: number; width: number; height: number };
  /** polygon in canvas pixels */
  polygon: [number, number][];
  /** the fragment's own light (sampled from its artwork) and companion */
  accent: string;
  second: string;
  /** the real, existing handler this piece opens */
  entrance: FragmentEntrance;
  /** true when another fragment opens the same existing workspace */
  sharedEntrance?: boolean;
}

export const FRAGMENTS: readonly FragmentDef[] = [
  {
    id: "interplanetary",
    label: "Interplanetary",
    alt: "Imagined civilizations and worlds",
    position: 1,
    file: "01-interplanetary.webp",
    bounds: { x: 212, y: 0, width: 451, height: 385 },
    polygon: [[215, 0], [495, 0], [660, 314], [564, 382], [458, 329], [316, 145], [215, 125]],
    accent: "#7870cc",
    second: "#bf7cb9",
    entrance: { kind: "tab", key: "interplanetary" },
  },
  {
    id: "manifest",
    label: "Manifest",
    alt: "Intentions, choices and possible paths",
    position: 2,
    file: "02-manifest.webp",
    bounds: { x: 493, y: 0, width: 353, height: 317 },
    polygon: [[495, 0], [835, 0], [843, 309], [660, 314]],
    accent: "#cc8d6c",
    second: "#9fbf65",
    entrance: { kind: "tab", key: "mirroros" }, sharedEntrance: true,
  },
  {
    id: "invent",
    label: "Invent",
    alt: "Invention and practical solutions",
    position: 3,
    file: "03-invent.webp",
    bounds: { x: 832, y: 0, width: 308, height: 378 },
    polygon: [[835, 0], [1137, 0], [1084, 271], [955, 375], [843, 309]],
    accent: "#cc8c6a",
    second: "#a0bf64",
    entrance: { kind: "tab", key: "invent" },
  },
  {
    id: "aether-melody",
    label: "Aether Melody",
    alt: "Music, composition, sound and emotion",
    position: 4,
    file: "04-aether-melody.webp",
    bounds: { x: 1081, y: 0, width: 455, height: 274 },
    polygon: [[1137, 0], [1536, 0], [1536, 215], [1084, 271]],
    accent: "#a670cc",
    second: "#bf6d8f",
    entrance: { kind: "tab", key: "lightcodes" },
  },
  {
    id: "quantum",
    label: "Quantum",
    alt: "Quantum phenomena and conceptual exploration",
    position: 5,
    file: "05-quantum.webp",
    bounds: { x: 952, y: 213, width: 584, height: 274 },
    polygon: [[1084, 271], [1536, 215], [1536, 468], [1000, 484], [955, 375]],
    accent: "#7e70cc",
    second: "#bf6fb2",
    entrance: { kind: "scope", key: "quantum" },
  },
  {
    id: "hyperx",
    label: "HyperX",
    alt: "Deep interdisciplinary exploration",
    position: 6,
    file: "06-hyperx.webp",
    bounds: { x: 971, y: 466, width: 565, height: 203 },
    polygon: [[1000, 484], [1536, 468], [1536, 666], [1100, 656], [974, 592]],
    accent: "#707dcc",
    second: "#b473bf",
    entrance: { kind: "scope", key: "hyperx" },
  },
  {
    id: "book-waver",
    label: "Book Waver",
    alt: "Books, storytelling and creation",
    position: 7,
    file: "07-book-waver.webp",
    bounds: { x: 881, y: 590, width: 655, height: 434 },
    polygon: [[1100, 656], [1536, 666], [1536, 1024], [1214, 1024], [883, 678], [974, 592]],
    accent: "#cc7e70",
    second: "#b4bf7c",
    entrance: { kind: "tab", key: "dreambook" },
  },
  {
    id: "akashic",
    label: "Akashic",
    alt: "Symbolic archives, reflection and imagined records",
    position: 8,
    file: "08-akashic.webp",
    bounds: { x: 720, y: 676, width: 496, height: 348 },
    polygon: [[883, 678], [1214, 1024], [823, 1024], [723, 716]],
    accent: "#cc8870",
    second: "#adbf7c",
    entrance: { kind: "tab", key: "akashic" },
  },
  {
    id: "mirror-os",
    label: "Mirror OS",
    alt: "Self-reflection and inner navigation",
    position: 9,
    file: "09-mirror-os.webp",
    bounds: { x: 402, y: 663, width: 424, height: 361 },
    polygon: [[723, 716], [823, 1024], [404, 1024], [605, 665]],
    accent: "#a370cc",
    second: "#bf7c99",
    entrance: { kind: "tab", key: "mirroros" }, sharedEntrance: true,
  },
  {
    id: "artx",
    label: "ArtX",
    alt: "Art, imagination and visual expression",
    position: 10,
    file: "10-artx.webp",
    bounds: { x: 0, y: 551, width: 608, height: 473 },
    polygon: [[605, 665], [404, 1024], [0, 1024], [0, 804], [335, 690], [546, 553]],
    accent: "#cc7098",
    second: "#bfa27c",
    entrance: { kind: "scope", key: "artx" },
  },
  {
    id: "evolvemed",
    label: "EvolveMed",
    alt: "Biology, medicine and research",
    position: 11,
    file: "11-evolvemed.webp",
    bounds: { x: 0, y: 551, width: 549, height: 256 },
    polygon: [[0, 558], [340, 608], [546, 553], [335, 690], [0, 804]],
    accent: "#5cbdcc",
    second: "#6356bf",
    entrance: { kind: "tab", key: "healx" },
  },
  {
    id: "particlex",
    label: "ParticleX",
    alt: "Matter, energy and scientific mechanisms",
    position: 12,
    file: "12-particlex.webp",
    bounds: { x: 0, y: 327, width: 567, height: 284 },
    polygon: [[0, 373], [458, 329], [564, 382], [540, 461], [546, 553], [340, 608], [0, 558]],
    accent: "#7a70cc",
    second: "#bf74b6",
    entrance: { kind: "tab", key: "quantum" },
  },
  {
    id: "healing",
    label: "Healing",
    alt: "Wellbeing and emotional reflection",
    position: 13,
    file: "13-healing.webp",
    bounds: { x: 0, y: 0, width: 461, height: 376 },
    polygon: [[0, 0], [215, 0], [215, 125], [316, 145], [458, 329], [0, 373]],
    accent: "#7fcc70",
    second: "#7cbfb4",
    entrance: { kind: "scope", key: "healing" },
  },
  {
    id: "mirror-core",
    label: "M.E.",
    alt: "Central Mirror and conversation",
    position: 14,
    file: "14-mirror-core.webp",
    bounds: { x: 537, y: 307, width: 466, height: 412 },
    polygon: [[564, 382], [660, 314], [843, 309], [955, 375], [1000, 484], [974, 592], [883, 678], [723, 716], [605, 665], [546, 553], [540, 461]],
    accent: "#cc7e70",
    second: "#b5bf7c",
    entrance: { kind: "scope", key: "mirror" },
  },
]

export const FRAGMENT_BY_ID: Record<string, FragmentDef> = Object.fromEntries(
  FRAGMENTS.map((f) => [f.id, f])
);

export const fragmentSrc = (f: FragmentDef) => `${FRAGMENT_ASSET_BASE}/${f.file}`;

/* a fragment's polygon as percentages of ITS OWN bounding box — the
   clip-path that keeps transparent corners from stealing a neighbour's
   click */
export function localClipPath(f: FragmentDef): string {
  const { x, y, width, height } = f.bounds;
  const pts = f.polygon.map(
    ([px, py]) =>
      `${(((px - x) / width) * 100).toFixed(2)}% ${(((py - y) / height) * 100).toFixed(2)}%`
  );
  return `polygon(${pts.join(", ")})`;
}

/* the same polygon as an SVG points string in a 0..100 box — the
   crystal-cut outline drawn around a zoomed fragment's chat */
export function outlinePoints(f: FragmentDef): string {
  const { x, y, width, height } = f.bounds;
  return f.polygon
    .map(([px, py]) => `${(((px - x) / width) * 100).toFixed(2)},${(((py - y) / height) * 100).toFixed(2)}`)
    .join(" ");
}

/* the CSS vars a fragment lends the lens — the same three the field's
   own dress sets, so every hand inside already reads the fragment's light */
export function fragmentDress(f: FragmentDef): Record<string, string> {
  return {
    "--scope-a": f.accent,
    "--scope-b": f.second,
    "--landing-scope-accent": f.accent,
  };
}

/* how far the mosaic must scale (about the piece's own centre) for the
   piece to fill the stage — the "zoom in" of opening a fragment */
export function zoomFactor(f: FragmentDef): number {
  const fill = Math.max(f.bounds.width / FRAGMENT_CANVAS.width, f.bounds.height / FRAGMENT_CANVAS.height);
  return Math.min(7, Math.max(1.6, 0.92 / fill));
}

/* the piece's centre as percentages of the canvas (transform-origin) */
export function centerPct(f: FragmentDef): { x: number; y: number } {
  return {
    x: ((f.bounds.x + f.bounds.width / 2) / FRAGMENT_CANVAS.width) * 100,
    y: ((f.bounds.y + f.bounds.height / 2) / FRAGMENT_CANVAS.height) * 100,
  };
}

/* the switch: the fragments are the DEFAULT front door. ?fragments=0
   rests them (and is remembered on this device); ?fragments=1 brings
   them back. Anything else (no word, junk) means on. */
export function parseFragmentsFlag(search: string, stored: string | null): boolean {
  const m = /[?&]fragments=(\w+)/.exec(search);
  if (m) return !(m[1] === "0" || m[1] === "false" || m[1] === "off");
  return stored !== "0";
}

/* THE PROFILE SHARD — the one approved addition to the mosaic.

   The founder's word (2026-12-04, 18:59): a symbolic portrait at the
   top-left of the main mosaic, opening the visitor's own page. It is NOT
   one of the fourteen pieces (they keep their art and their hit regions
   exactly); it stands in the corner where the mosaic is only starfield and
   loose facets, above the Healing piece's blank corner. Art is a portrait
   symbol, never the visitor's own identity. Polygon in percent of its own box. */
export const PROFILE_SHARD = {
  file: "profile-331.webp",
  file240: "profile-240.webp",
  art: { w: 331, h: 357 },
  bounds: { x: 8, y: 6, width: 130, height: 140 },
  polygon: [[52.9, 2.0], [31.1, 10.6], [0.0, 41.7], [7.9, 82.9], [20.2, 99.7], [71.6, 83.8], [86.7, 53.8], [86.7, 28.3]] as [number, number][],
} as const;

export const profileShardSrc = (small = false) =>
  `${FRAGMENT_ASSET_BASE}/${small ? PROFILE_SHARD.file240 : PROFILE_SHARD.file}`;

/** the shard's polygon as a CSS clip-path (percent of its own box) */
export function profileClipPath(): string {
  return `polygon(${PROFILE_SHARD.polygon.map(([x, y]) => `${x}% ${y}%`).join(", ")})`;
}

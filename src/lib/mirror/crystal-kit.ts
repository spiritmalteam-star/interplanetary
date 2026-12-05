/* THE CRYSTAL KIT — the thirteen workplaces' own art, as data.

   Generated from the supplied overlay packs (Parts 1-3). Each category
   has a crown (its main plate), tool fragments (art tiles; the words
   are real HTML), an input rim and a frame overlay. Art is decoration
   only: pointer-events none, aria-hidden, never carrying text. Which
   fragment of the mosaic wears which kit is the map below. */

export const KIT_BASE = "/crystal-kit";

export type KitId =
  | "mirror" | "hyperx" | "manifest" | "scopes" | "akashic" | "books" | "codex"
  | "indream" | "aether-music" | "gathering" | "invent" | "my-space" | "quantum" | "interplanetary";

export interface KitTool {
  n: number;
  id: string;
  label: string;
  summary: string;
  w: number;
  h: number;
  widths: number[];
}

export interface Kit {
  name: string;
  accent: string;
  /** the category's own deep background colour: it fills the whole crystal around the reading plate */
  outer: string;
  theme: string;
  plate: string;
  layout: "conversation" | "canvas" | "reader";
  crown: { w: number; h: number; widths: number[] };
  input: { w: number; h: number; widths: number[] };
  overlay: { w: number; h: number };
  tools: KitTool[];
  /** the tools are finished jewels (art is the piece itself; a tool is an action on the open workplace) */
  art?: boolean;
  /** how its jewels interlock with the working plate (art kits): a sanctuary, a library spine, a studio band */
  arrange?: "flank" | "spine" | "band" | "orbit" | "lab" | "gallery" | "compass";
}

export const KITS: Record<KitId, Kit> = {
  "hyperx": {
    name: "HyperX",
    outer: "#2a2250",
    accent: "#d5a7ff",
    theme: "amethyst gold",
    plate: "Transmission",
    layout: "conversation",
    crown: { w: 501, h: 245, widths: [240, 480] },
    input: { w: 745, h: 158, widths: [240, 480, 720] },
    overlay: { w: 362, h: 342 },
    tools: [
      { n: 1, id: "question", label: "Question", summary: "Sharpen the inquiry", w: 689, h: 272, widths: [240, 480] },
      { n: 2, id: "evidence", label: "Evidence", summary: "Gather and classify evidence", w: 706, h: 240, widths: [240, 480] },
      { n: 3, id: "hypotheses", label: "Hypotheses", summary: "Compare competing explanations", w: 711, h: 235, widths: [240, 480] },
      { n: 4, id: "counterarguments", label: "Counterarguments", summary: "Explore strongest objections", w: 722, h: 255, widths: [240, 480, 720] },
      { n: 5, id: "experiments", label: "Experiments", summary: "Propose ways to test", w: 728, h: 250, widths: [240, 480, 720] },
      { n: 6, id: "trail", label: "Research trail", summary: "Review findings and provenance", w: 726, h: 232, widths: [240, 480, 720] },
    ],
  },
  "manifest": {
    name: "Manifest",
    outer: "#2b2a4d",
    accent: "#ffd28c",
    theme: "amber emerald",
    plate: "Intention and choices",
    layout: "canvas",
    arrange: "compass",
    crown: { w: 497, h: 256, widths: [240, 480] },
    input: { w: 745, h: 158, widths: [240, 480, 720] },
    overlay: { w: 507, h: 543 },
    tools: [
      { n: 1, id: "intention", label: "Intention", summary: "Clarify what you want to change", w: 689, h: 272, widths: [240, 480] },
      { n: 2, id: "branches", label: "Branches", summary: "Compare possible choices and consequences", w: 706, h: 240, widths: [240, 480] },
      { n: 3, id: "plan", label: "Action", summary: "Build a practical next-step plan", w: 711, h: 235, widths: [240, 480] },
      { n: 4, id: "reflect", label: "Reflection", summary: "Review experience without promising outcomes", w: 728, h: 250, widths: [240, 480, 720] },
    ],
  },
  "mirror": {
    name: "Mirror",
    outer: "#3a2a52",
    accent: "#bfa2ff",
    theme: "violet pearl",
    plate: "Conversation",
    layout: "conversation",
    crown: { w: 491, h: 255, widths: [240, 480] },
    input: { w: 745, h: 158, widths: [240, 480, 720] },
    overlay: { w: 724, h: 543 },
    tools: [
      { n: 1, id: "send", label: "Transmission", summary: "Read and continue the conversation", w: 689, h: 272, widths: [240, 480] },
      { n: 2, id: "perspective", label: "Perspective", summary: "Explore another interpretation", w: 706, h: 240, widths: [240, 480] },
      { n: 3, id: "list", label: "Memory", summary: "Review explicitly saved context", w: 711, h: 235, widths: [240, 480] },
      { n: 4, id: "route", label: "Create", summary: "Turn an idea into a creative request", w: 728, h: 250, widths: [240, 480, 720] },
      { n: 5, id: "list", label: "Sessions", summary: "Resume a prior conversation", w: 726, h: 232, widths: [240, 480, 720] },
    ],
  },
  "scopes": {
    name: "Scopes",
    outer: "#1f2a4a",
    accent: "#8ec9ff",
    theme: "celestial blue",
    plate: "Perspective studio",
    layout: "conversation",
    crown: { w: 512, h: 245, widths: [240, 480] },
    input: { w: 745, h: 158, widths: [240, 480, 720] },
    overlay: { w: 521, h: 543 },
    tools: [
      { n: 1, id: "select", label: "Select scope", summary: "Choose the analytical lens", w: 689, h: 272, widths: [240, 480] },
      { n: 2, id: "compare", label: "Compare", summary: "Compare perspectives", w: 706, h: 240, widths: [240, 480] },
      { n: 3, id: "sources", label: "Sources", summary: "Review supporting evidence", w: 711, h: 235, widths: [240, 480] },
      { n: 4, id: "synthesize", label: "Synthesis", summary: "Bring perspectives together", w: 728, h: 250, widths: [240, 480, 720] },
    ],
  },
  "akashic": {
    name: "Akashic",
    outer: "#302541",
    accent: "#f0d9bd",
    theme: "luminous ivory",
    plate: "Reflection and journal",
    layout: "reader",
    crown: { w: 512, h: 255, widths: [240, 480] },
    input: { w: 745, h: 158, widths: [240, 480, 720] },
    overlay: { w: 507, h: 543 },
    art: true,
    arrange: "flank",
    tools: [
      { n: 1, id: "visualize", label: "Visualize", summary: "Receive an image of this record", w: 356, h: 344, widths: [160, 240, 320, 356] },
      { n: 2, id: "copy", label: "Copy", summary: "Copy this record", w: 356, h: 334, widths: [160, 240, 320, 356] },
      { n: 3, id: "share", label: "Share", summary: "Share this record", w: 355, h: 344, widths: [160, 240, 320, 355] },
      { n: 4, id: "listen", label: "Listen", summary: "Hear the Librarian read", w: 354, h: 348, widths: [160, 240, 320, 354] },
    ],
  },
  "books": {
    name: "Books",
    outer: "#2e1c2c",
    accent: "#ffd798",
    theme: "antique amber",
    plate: "Book studio",
    layout: "reader",
    crown: { w: 506, h: 243, widths: [240, 480] },
    input: { w: 745, h: 158, widths: [240, 480, 720] },
    overlay: { w: 529, h: 543 },
    art: true,
    arrange: "spine",
    tools: [
      { n: 1, id: "reader", label: "Reader", summary: "Read the open book", w: 357, h: 352, widths: [160, 240, 320, 357] },
      { n: 2, id: "create-book", label: "Create book", summary: "Begin a new book", w: 352, h: 343, widths: [160, 240, 320, 352] },
      { n: 3, id: "library", label: "Library", summary: "Your books", w: 350, h: 351, widths: [160, 240, 320, 350] },
      { n: 4, id: "narration", label: "Narration", summary: "Listen to the book", w: 349, h: 347, widths: [160, 240, 320, 349] },
      { n: 5, id: "structure", label: "Structure", summary: "The book's chapters", w: 706, h: 240, widths: [160, 240, 320, 480, 706] },
      { n: 6, id: "progress", label: "Progress", summary: "How the book is coming", w: 726, h: 232, widths: [160, 240, 320, 480, 720, 726] },
    ],
  },
  "codex": {
    name: "Codex Exobiologica",
    outer: "#12342e",
    accent: "#8debc7",
    theme: "emerald sapphire",
    plate: "Species explorer",
    layout: "canvas",
    crown: { w: 508, h: 233, widths: [240, 480] },
    input: { w: 745, h: 158, widths: [240, 480, 720] },
    overlay: { w: 507, h: 543 },
    tools: [
      { n: 1, id: "list", label: "Species", summary: "Browse existing civilization profiles", w: 689, h: 272, widths: [240, 480] },
      { n: 2, id: "world", label: "World", summary: "View the selected world and images", w: 706, h: 240, widths: [240, 480] },
      { n: 3, id: "technology", label: "Technology", summary: "Explore fictional technology", w: 711, h: 235, widths: [240, 480] },
      { n: 4, id: "life", label: "Life", summary: "Explore fictional daily life", w: 728, h: 250, widths: [240, 480, 720] },
      { n: 5, id: "search", label: "Search", summary: "Search canonical records", w: 726, h: 232, widths: [240, 480, 720] },
    ],
  },
  "indream": {
    name: "ArtX · InDream",
    outer: "#2a2350",
    accent: "#d3b7ff",
    theme: "moonlit lilac gilt",
    plate: "Atelier",
    layout: "canvas",
    crown: { w: 505, h: 245, widths: [240, 480] },
    input: { w: 745, h: 158, widths: [240, 480, 720] },
    overlay: { w: 514, h: 543 },
    /* the atelier hangs its six windows like framed studies along a picture rail */
    arrange: "gallery",
    tools: [
      { n: 1, id: "planetary", label: "Planetary canvases", summary: "The palettes, weathers and lights of other worlds", w: 689, h: 272, widths: [240, 480] },
      { n: 2, id: "inner", label: "Inner gallery", summary: "Your own symbols, dreams and series", w: 706, h: 240, widths: [240, 480] },
      { n: 3, id: "livinglight", label: "Living light", summary: "Bioluminescence, cymatics, gardens as paintings", w: 711, h: 235, widths: [240, 480] },
      { n: 4, id: "xenomedia", label: "Impossible media", summary: "Materials that do not exist, and their honest cousins", w: 728, h: 250, widths: [240, 480, 720] },
      { n: 5, id: "multi", label: "Higher forms", summary: "Four-space sculpture and non-Euclidean rooms", w: 726, h: 232, widths: [240, 480, 720] },
      { n: 6, id: "interdimensional", label: "Thresholds", summary: "Art made across the veil", w: 726, h: 232, widths: [240, 480, 720] },
    ],
  },
  "aether-music": {
    name: "Aether Music",
    outer: "#301b40",
    accent: "#f2a2ff",
    theme: "orchid rose",
    plate: "Composition studio",
    layout: "canvas",
    crown: { w: 506, h: 244, widths: [240, 480] },
    input: { w: 745, h: 158, widths: [240, 480, 720] },
    overlay: { w: 500, h: 543 },
    art: true,
    arrange: "band",
    tools: [
      { n: 1, id: "compose", label: "Compose", summary: "Create a new piece", w: 349, h: 348, widths: [160, 240, 320, 349] },
      { n: 2, id: "studio", label: "Track details", summary: "Look closer at a track", w: 355, h: 344, widths: [160, 240, 320, 355] },
      { n: 3, id: "library", label: "Library", summary: "Your songs and playlists", w: 357, h: 349, widths: [160, 240, 320, 357] },
      { n: 4, id: "player", label: "Player", summary: "Play and listen", w: 358, h: 349, widths: [160, 240, 320, 358] },
      { n: 5, id: "export", label: "Export", summary: "Take a track with you", w: 728, h: 250, widths: [160, 240, 320, 480, 720, 728] },
    ],
  },
  "gathering": {
    name: "Gathering",
    outer: "#3b2a22",
    accent: "#b9e5a1",
    theme: "garden gold",
    plate: "Co-creation room",
    layout: "canvas",
    crown: { w: 508, h: 245, widths: [240, 480] },
    input: { w: 745, h: 158, widths: [240, 480, 720] },
    overlay: { w: 333, h: 370 },
    tools: [
      { n: 1, id: "list", label: "Rooms", summary: "Browse accessible rooms", w: 689, h: 272, widths: [240, 480] },
      { n: 2, id: "create", label: "Co-create", summary: "Open a collaborative workspace", w: 706, h: 240, widths: [240, 480] },
      { n: 3, id: "contributions", label: "Contributions", summary: "Review shared contributions", w: 711, h: 235, widths: [240, 480] },
      { n: 4, id: "permissions", label: "Permissions", summary: "Manage visibility and membership", w: 728, h: 250, widths: [240, 480, 720] },
    ],
  },
  "invent": {
    name: "Invent",
    outer: "#14202f",
    accent: "#ffc18a",
    theme: "copper brass electric blue",
    plate: "Invention canvas",
    layout: "canvas",
    crown: { w: 499, h: 241, widths: [240, 480] },
    input: { w: 745, h: 158, widths: [240, 480, 720] },
    overlay: { w: 456, h: 543 },
    /* a Tesla-inspired laboratory: a wide drafting table and a coil of stations beside it */
    arrange: "lab",
    tools: [
      { n: 1, id: "bench", label: "The bench", summary: "Think the invention through on the canvas", w: 689, h: 272, widths: [240, 480] },
      { n: 2, id: "archive", label: "Blueprints", summary: "Every plate you have drawn, to return to", w: 706, h: 240, widths: [240, 480] },
      { n: 3, id: "instruments", label: "Instruments", summary: "Set a laboratory instrument to work", w: 711, h: 235, widths: [240, 480] },
      { n: 4, id: "fresh", label: "New idea", summary: "Begin a fresh canvas", w: 728, h: 250, widths: [240, 480, 720] },
      { n: 5, id: "strike", label: "Strike", summary: "Turn the dials and strike the coil", w: 726, h: 232, widths: [240, 480, 720] },
      { n: 6, id: "publish", label: "Publish", summary: "Carry the finished idea to the hall", w: 726, h: 232, widths: [240, 480, 720] },
    ],
  },
  "interplanetary": {
    name: "Interplanetary",
    outer: "#0d1233",
    accent: "#9fc2ff",
    theme: "sapphire violet gold",
    plate: "Observatory",
    layout: "canvas",
    crown: { w: 512, h: 245, widths: [240, 480] },
    input: { w: 745, h: 158, widths: [240, 480, 720] },
    overlay: { w: 507, h: 543 },
    /* the observatory's own geometry: the plate stands at the centre like a lens, the six views are bodies on either side of it */
    arrange: "orbit",
    tools: [
      { n: 1, id: "civilizations", label: "Civilizations", summary: "Browse the archive of civilization profiles", w: 689, h: 272, widths: [240, 480] },
      { n: 2, id: "worlds", label: "Worlds", summary: "Homeworlds and their skies", w: 706, h: 240, widths: [240, 480] },
      { n: 3, id: "technology", label: "Technology", summary: "Signature technologies, kept apart from real science", w: 711, h: 235, widths: [240, 480] },
      { n: 4, id: "life", label: "Life", summary: "Native life and daily life", w: 728, h: 250, widths: [240, 480, 720] },
      { n: 5, id: "systems", label: "Star systems", summary: "Where the profiles sit among the stars", w: 726, h: 232, widths: [240, 480, 720] },
      { n: 6, id: "discovery", label: "Discovery", summary: "Search, and see what science really knows", w: 726, h: 232, widths: [240, 480, 720] },
    ],
  },
  "my-space": {
    name: "My Space",
    outer: "#2f2840",
    accent: "#e9d7ff",
    theme: "soft pearl",
    plate: "Personal space",
    layout: "reader",
    crown: { w: 512, h: 255, widths: [240, 480] },
    input: { w: 745, h: 158, widths: [240, 480, 720] },
    overlay: { w: 724, h: 543 },
    tools: [
      { n: 1, id: "list", label: "Library", summary: "Browse your saved creations", w: 689, h: 272, widths: [240, 480] },
      { n: 2, id: "profile", label: "Profile", summary: "Manage your profile", w: 706, h: 240, widths: [240, 480] },
      { n: 3, id: "balance", label: "Credits", summary: "Review actual balance and transactions", w: 711, h: 235, widths: [240, 480] },
      { n: 4, id: "preferences", label: "Preferences", summary: "Change language and accessibility", w: 728, h: 250, widths: [240, 480, 720] },
      { n: 5, id: "manage", label: "Subscription", summary: "Manage or cancel subscription easily", w: 726, h: 232, widths: [240, 480, 720] },
      { n: 6, id: "privacy", label: "Privacy", summary: "Manage data and export options", w: 722, h: 255, widths: [240, 480, 720] },
    ],
  },
  "quantum": {
    name: "Quantum",
    outer: "#142a52",
    accent: "#81d7ff",
    theme: "electric sapphire",
    plate: "Exploration laboratory",
    layout: "canvas",
    crown: { w: 499, h: 241, widths: [240, 480] },
    input: { w: 745, h: 158, widths: [240, 480, 720] },
    overlay: { w: 507, h: 543 },
    tools: [
      { n: 1, id: "explain", label: "Concepts", summary: "Explain a quantum concept", w: 689, h: 272, widths: [240, 480] },
      { n: 2, id: "model", label: "Models", summary: "Explore equations and models", w: 706, h: 240, widths: [240, 480] },
      { n: 3, id: "experiment", label: "Experiments", summary: "Investigate published tests", w: 728, h: 250, widths: [240, 480, 720] },
      { n: 4, id: "sources", label: "Sources", summary: "Check evidence and citations", w: 728, h: 250, widths: [240, 480, 720] },
    ],
  },
};

/** which mosaic piece wears which kit (pieces with no kit yet keep their own light) */
export const FRAGMENT_KIT: Partial<Record<string, KitId>> = {
  "mirror-core": "mirror",
  hyperx: "hyperx",
  manifest: "manifest",
  "mirror-os": "manifest",
  interplanetary: "interplanetary",
  "book-waver": "books",
  akashic: "akashic",
  invent: "invent",
  "aether-melody": "aether-music",
  quantum: "quantum",
  artx: "indream",
};

export function kitSrc(kit: KitId, file: string): string {
  return `${KIT_BASE}/${kit}/${file}`;
}

/** an srcset over the WebP widths the pack ships */
export function kitSrcSet(kit: KitId, stem: string, widths: number[]): string {
  return widths.map((w) => `${kitSrc(kit, `${stem}-${w}.webp`)} ${w}w`).join(", ");
}

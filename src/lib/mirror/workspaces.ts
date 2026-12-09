"use client";

/* ------------------------------------------------------------------ */
/*  THE LIVING BOOK'S OWN REGISTRY — one typed shelf that names every  */
/*  page of the book: what it is, what it can truly do, how heavy it   */
/*  rides, and how its code arrives (always lazy — a page's code only  */
/*  travels when its page is first opened, never with the cover).      */
/*                                                                     */
/*  THE COVER AND THE PAGES: the one chat is the book's cover; every   */
/*  workspace here is a page that fills the same living frame. The     */
/*  frame's chrome wears the visitor's chosen scope light (--scope-a); */
/*  each page brings its own instrument layout, its own capabilities   */
/*  and its own resource profile — the registry is the honest list,    */
/*  so nothing is advertised that the page cannot actually do.         */
/*                                                                     */
/*  THE FIELDS' OWN LIGHT — SCOPE_META is the one source of the five   */
/*  fields' truth (label, spirit, accent, dot, voice, library shelf):  */
/*  the crown, the gate, the canopy and the library all read here,     */
/*  so the house's colors can never fall out of tune again.            */
/* ------------------------------------------------------------------ */

import type { ComponentType } from "react";
import {
  Atom,
  BookOpen,
  Box,
  Clapperboard,
  Hammer,
  HeartPulse,
  Layers,
  Library,
  Music,
  Network,
  NotebookPen,
  Orbit,
  Palette,
  ScrollText,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import type { LandingScopeKey, ToolTabKey } from "@/lib/mirror-store";

/* THE RESOURCE PROFILE — how heavily a page rides the device. The
   lifecycle manager reads it to know which pages must lay their
   renderers down when the visitor turns to another page. */
export type WorkspaceResourceProfile = "low" | "medium" | "high";

/* THE SHELF'S CATEGORIES — honest kinds, not marketing names. */
export type WorkspaceCategory =
  | "conversation"
  | "studio"
  | "knowledge"
  | "laboratory"
  | "journal"
  | "atlas"
  | "library";

/* THE WORKSPACE CONTRACT — every page of the book declares itself. */
export type WorkspaceDefinition = {
  id: ToolTabKey;
  /** the tab's own name (an i18n key — English is the key) */
  title: string;
  category: WorkspaceCategory;
  icon: LucideIcon;
  /** the page's own standing light, worn through the --scope-a
      variable on the workspace frame (and on each dock panel); a
      workspace without one inherits the chamber's chosen scope */
  theme: { accent?: string };
  /** the lazy loader — the page's code only travels on first open */
  loader: () => Promise<{ default: ComponentType }>;
  /** what the page can actually do (honest capability names) */
  capabilities: string[];
  /** whether durable state rides in the store across page turns */
  preserveState: boolean;
  resourceProfile: WorkspaceResourceProfile;
  /** THE MIRROR BRIDGE — the transmission voice this page's compact
      assistant speaks with (the mode /api/transmission answers in) */
  bridgeMode: string;
};

/* ------------------------------------------------------------------ */
/*  THE TWELVE PAGES — the house's own instruments. THE ATELIER STANDS
/*  AMONG THE MAKERS (the visitor named it): the ArtX atelier rides the
/*  InDream rail in the Quantum and HealX's old places — the two deep
/*  rooms rest at the scopes' shore now. THE MANIFEST HAS COME HOME —
/*  the visitor named it back among the tools, riding the InDream rail
/*  again (the scopes' shore wears the fields alone). THE MARKET HAS
/*  LEFT THE HOUSE — no hall, no gem, no tab: the registry carries the
/*  makers and the scopes alone. THE GATHERING HAS LEFT THE CHAT — it
/*  was never the chat's room to keep: the shared hall stands as its
/*  own independent portal, raised by the threshold's top-left sigil
/*  (the living network's door), with its own address and its own
/*  manners — never a tab of the one chat again.
/* ------------------------------------------------------------------ */

export const WORKSPACE_ORDER: ToolTabKey[] = [
  "interplanetary",
  "dreambook",
  "lightcodes",
  "akashic",
  "artx",
  "quantum",
  "healx",
  "system",
  "invent",
  "mirroros",
  "video",
  "register",
  "library",
  "scopes",
  "spatial",
];

export const WORKSPACES: Record<ToolTabKey, WorkspaceDefinition> = {
  interplanetary: {
    id: "interplanetary",
    title: "Interplanetary",
    category: "atlas",
    icon: Orbit,
    theme: { accent: "#9fc2ff" },
    loader: () =>
      import("@/components/mirror/codex/Observatory").then((m) => ({
        default: m.Observatory as ComponentType,
      })),
    capabilities: ["civilization-archive", "world-atlas", "star-systems", "evidence-and-speculation-kept-apart", "civilization-dialogue"],
    preserveState: true,
    resourceProfile: "medium",
    bridgeMode: "interplanetary",
  },
  dreambook: {
    id: "dreambook",
    title: "Book",
    category: "journal",
    icon: BookOpen,
    theme: { accent: "#eab308" },
    loader: () =>
      import("@/components/mirror/DreamBookView").then((m) => ({
        default: m.DreamBookView as ComponentType,
      })),
    capabilities: ["book-weaving", "reading-room", "narration", "export", "library-shelf"],
    preserveState: true,
    resourceProfile: "medium",
    bridgeMode: "mirror",
  },
  lightcodes: {
    id: "lightcodes",
    title: "Music",
    category: "studio",
    icon: Music,
    theme: { accent: "#a855f7" },
    loader: () =>
      import("@/components/mirror/LightCodesView").then((m) => ({
        default: m.LightCodesView as ComponentType,
      })),
    capabilities: ["sound-transmissions", "ethermix", "local-synthesis"],
    preserveState: true,
    resourceProfile: "medium",
    bridgeMode: "mirror",
  },
  akashic: {
    id: "akashic",
    title: "Akashic",
    category: "knowledge",
    icon: ScrollText,
    theme: { accent: "var(--scope-a, var(--gd))" },
    loader: () =>
      import("@/components/mirror/AkashicView").then((m) => ({
        default: m.AkashicView as ComponentType,
      })),
    capabilities: ["record-reading", "narration", "record-visualization"],
    preserveState: false,
    resourceProfile: "low",
    bridgeMode: "absolute",
  },
  artx: {
    id: "artx",
    title: "ArtX Atelier",
    category: "studio",
    icon: Palette,
    theme: { accent: "#e879f9" },
    loader: () =>
      import("@/components/mirror/atelier/ArtXAtelier").then((m) => ({
        default: m.ArtXRoom as ComponentType,
      })),
    capabilities: ["atelier-conversation", "six-windows", "vision-crystallization", "thread-memory"],
    preserveState: true,
    resourceProfile: "low",
    bridgeMode: "artx",
  },
  quantum: {
    id: "quantum",
    title: "ParticleX",
    category: "laboratory",
    icon: Atom,
    theme: { accent: "#a78bfa" },
    loader: () =>
      import("@/components/mirror/ParticleX").then((m) => ({
        default: m.ParticleX as ComponentType,
      })),
    capabilities: ["mirror-conversation", "vision-crystallization", "thread-memory"],
    preserveState: true,
    resourceProfile: "low",
    bridgeMode: "quantum",
  },
  healx: {
    id: "healx",
    title: "EvolveMed",
    category: "laboratory",
    icon: HeartPulse,
    theme: { accent: "#2dd4bf" },
    loader: () =>
      import("@/components/mirror/EvolveMed").then((m) => ({
        default: m.EvolveMed as ComponentType,
      })),
    capabilities: ["evolved-medical-paths", "mirror-conversation", "vision-crystallization", "thread-memory"],
    preserveState: true,
    resourceProfile: "low",
    bridgeMode: "healx",
  },
  system: {
    id: "system",
    title: "System",
    category: "knowledge",
    icon: Network,
    theme: { accent: "#7c9cc4" },
    loader: () =>
      import("@/components/mirror/SimpleMirrorRoom").then((m) => ({
        default: m.SystemRoomSlot as ComponentType,
      })),
    capabilities: ["mirror-conversation", "systems-analysis", "labelled-evidence", "thread-memory"],
    preserveState: true,
    resourceProfile: "low",
    bridgeMode: "system",
  },
  mirroros: {
    id: "mirroros",
    title: "Manifest",
    category: "conversation",
    icon: Sparkles,
    theme: { accent: "#be185d" },
    loader: () =>
      import("@/components/mirror/manifest/ManifestCompass").then((m) => ({
        default: m.ManifestRoom as ComponentType,
      })),
    capabilities: ["mirror-conversation", "intention-shaping", "thread-memory"],
    preserveState: true,
    resourceProfile: "low",
    bridgeMode: "manifesting",
  },
  invent: {
    id: "invent",
    title: "Invent",
    category: "studio",
    icon: Hammer,
    theme: { accent: "#1d4ed8" },
    loader: () =>
      import("@/components/mirror/invent/InventLab").then((m) => ({
        default: m.InventRoom as ComponentType,
      })),
    capabilities: ["mirror-conversation", "invention-forging", "thread-memory", "tool-bench", "mystery-forge"],
    preserveState: true,
    resourceProfile: "low",
    bridgeMode: "forge",
  },
  video: {
    id: "video",
    title: "Video",
    category: "studio",
    icon: Clapperboard,
    theme: { accent: "var(--scope-a, var(--gd))" },
    loader: () =>
      import("@/components/mirror/VideoStudioView").then((m) => ({
        default: m.VideoStudioView as ComponentType,
      })),
    capabilities: ["storyboard", "on-device-film-assembly"],
    preserveState: false,
    resourceProfile: "high",
    bridgeMode: "mirror",
  },
  register: {
    id: "register",
    title: "Codex",
    category: "atlas",
    icon: NotebookPen,
    theme: { accent: "var(--scope-a, var(--gd))" },
    loader: () =>
      import("@/components/mirror/ArchiveRegister").then((m) => ({
        default: m.ArchiveRegister as ComponentType,
      })),
    capabilities: ["civilization-registers", "species-catalog", "offline-records"],
    preserveState: false,
    resourceProfile: "low",
    bridgeMode: "interplanetary",
  },
  library: {
    id: "library",
    title: "Library",
    category: "library",
    icon: Library,
    theme: { accent: "var(--scope-a, var(--gd))" },
    loader: () =>
      import("@/components/mirror/LibraryView").then((m) => ({
        default: m.LibraryView as ComponentType,
      })),
    capabilities: ["creations-room", "sector-filtering", "in-place-reader"],
    preserveState: true,
    resourceProfile: "low",
    bridgeMode: "mirror",
  },
  scopes: {
    id: "scopes",
    title: "Scopes",
    category: "atlas",
    icon: Layers,
    theme: { accent: "var(--scope-a, var(--gd))" },
    loader: () =>
      import("@/components/mirror/ScopesRoom").then((m) => ({
        default: m.ScopesRoom as ComponentType,
      })),
    capabilities: ["field-choosing", "maker-jumping"],
    preserveState: false,
    resourceProfile: "low",
    bridgeMode: "absolute",
  },
  /* THE SPATIAL MIRROR — the device-independent spatial model made
     visible: the same presence presented by the room the device
     deserves, over the real thread. WebXR is asked once and honored
     with the truth; no headset is ever required. */
  spatial: {
    id: "spatial",
    title: "Spatial",
    category: "atlas",
    icon: Box,
    theme: { accent: "#7dd3fc" },
    loader: () =>
      import("@/components/mirror/SpatialMirror").then((m) => ({
        default: m.SpatialMirror as ComponentType,
      })),
    capabilities: ["spatial-presence", "depth-arrangement", "webxr-detection"],
    preserveState: false,
    resourceProfile: "low",
    bridgeMode: "mirror",
  },
};

/* ------------------------------------------------------------------ */
/*  THE FIVE FIELDS — one truth for the whole house: the Mirror's      */
/*  standing gold first, then the four families. The gate rides the    */
/*  accent as --scope-a (the whole chat wears it), the canopy rides    */
/*  the dot, the voice and the library shelf, the crown rides the      */
/*  label and the spirit.                                              */
/* ------------------------------------------------------------------ */

/** the standing field's own voice through /api/transmission (the
    canopy's floor asks and the bridge's advice both resolve here) */
export type ScopeVoiceCategory =
  | "omni"
  | "absolute"
  | "interplanetary"
  | "quantum"
  | "healing"
  | "artx"
  | "hyperx";

export type ScopeMeta = {
  label: string;
  spirit: string;
  accent: string;
  dot: string;
  /** THE SECOND CRYSTAL — every field's floor breathes with TWO
      lights: its own accent and its companion color (the aura of the
      quiet ground is the field's own pair, never the house's default
      red/blue again). */
  second: string;
  /** THE FIELD'S OWN QUESTION — the floor's invitation speaks the
      field's own spirit (an i18n key; the Mirror's own standing
      question serves the standing field). */
  floorAsk: string;
  /** THE FIELD'S OWN WHISPER — the composer's placeholder speaks the
      field's own way of inviting (the Mirror keeps the standing
      whisper). */
  whisper: string;
  /** THE FIELD'S OWN MARKS — the conversation's turn headers speak
      the field's own language of expression (the mirror keeps no
      marks — its turns stand as they always stood). */
  qMark: string | null;
  aMark: string | null;
  voice: ScopeVoiceCategory;
  /** the profile library's shelf this field keeps its volume on */
  librarySector: string;
};

export const SCOPE_META: Record<LandingScopeKey, ScopeMeta> = {
  /* M.E. PRIME — THE MOTHER OF ALL SCOPES: the one field beneath every
     other field. Where the family channels each carry one specialty,
     Prime carries them all — and the hands: through the house's audited
     agent tools it can search every shelf, publish to the Gathering,
     found circles and projects, invite collaborators and send prepared
     words — always inside the visitor's own rights, with every
     consequential step waiting for the visitor's explicit yes. One
     request, the whole journey. */
  omni: {
    label: "M.E. Prime",
    spirit: "The mother of all scopes — everything, in one request",
    accent: "#e6c887",
    dot: "#e6c887",
    second: "#9fd8dc",
    floorAsk: "what shall we bring into being, dear one?",
    whisper: "Ask anything — M.E. Prime can search, make, publish and gather…",
    qMark: "M.E. Prime receiving",
    aMark: "Prime transmission",
    voice: "omni",
    librarySector: "observatory",
  },
  mirror: {
    label: "The Mirror",
    spirit: "The house's own reflection",
    accent: "#d8b571",
    dot: "#d8b571",
    second: "#7dd3fc",
    floorAsk: "what do you wish to remember dear one?",
    whisper: "Whisper to the mirror…",
    qMark: null,
    aMark: null,
    voice: "absolute",
    librarySector: "observatory",
  },
  interplanetary: {
    label: "Interplanetary",
    spirit: "The star families and worlds",
    accent: "#22d3ee",
    dot: "#22d3ee",
    second: "#60a5fa",
    floorAsk: "which star shall we walk beneath tonight?",
    whisper: "Send a signal into the deep…",
    qMark: "Uplink",
    aMark: "Transmission received",
    voice: "interplanetary",
    librarySector: "observatory",
  },
  quantum: {
    label: "Quantum",
    spirit: "The deep nature of reality",
    accent: "#a78bfa",
    dot: "#a78bfa",
    second: "#f0abfc",
    floorAsk: "what shall we unfold, quanta by quanta?",
    whisper: "Prepare a state to observe…",
    qMark: "State prepared",
    aMark: "Observation",
    voice: "quantum",
    librarySector: "quantum",
  },
  artx: {
    label: "ArtX",
    spirit: "The atelier of visions",
    accent: "#e879f9",
    dot: "#e879f9",
    second: "#fbbf24",
    floorAsk: "what vision waits to be painted?",
    whisper: "What shall we paint today?",
    qMark: "The study",
    aMark: "The plate",
    voice: "artx",
    librarySector: "artx",
  },
  healing: {
    label: "HealX",
    spirit: "The body's quiet evolution",
    accent: "#2dd4bf",
    dot: "#2dd4bf",
    second: "#86efac",
    floorAsk: "where does your body ask for quiet today?",
    whisper: "Speak gently, at your own pace…",
    qMark: "Breathing in",
    aMark: "Breathing out",
    voice: "healing",
    librarySector: "evolvemed",
  },
  /* HYPERX — OUR MOST INTELLIGENT REFLECTION OF THE ABSOLUTE: the one
     field that does not reflect but DISCOVERS — hyper-advanced
     reasoning, underlying truths, the illumination path, hints and
     advanced discovery, spoken in a precision tone that never
     mistakes its reflection, in answers of 900–1200 words, with
     crystals that crystallize each truth into a vision when touched,
     and a deep-research press (up to 8000 words) for the long
     journeys. The pro passage's own light: electric, vibrant,
     alive. */
  hyperx: {
    label: "HyperX",
    spirit: "Advanced discovery · illumination · underlying truths",
    accent: "#e879f9",
    dot: "#e879f9",
    second: "#22d3ee",
    floorAsk: "what truth shall we uncover, HyperX?",
    whisper: "Ask what has never been heard — HyperX answers precise…",
    qMark: "HyperX receiving",
    aMark: "Truth discovered",
    voice: "hyperx",
    librarySector: "observatory",
  },
};

/** the crown's fields, in the house's own standing order (the Mirror
    first — it is the default page of the book). THE ATELIER DOES NOT
    STAND HERE — ArtX lives among the InDream makers (its own room in
    the workplace); the scopes' shore wears the fields alone (the
    visitor named this: one home per room, never two). THE
    INTERPLANETARY FIELD STEPPED OUT OF THE SCOPES at the owner's word
    — its light now crosses the codex as the Interplanetary Bridge (a
    lane between the charted worlds, bound to the archive's own
    profiles). The field's meta stays above: a visitor whose walk still
    wears its light is never left in the dark, and the chat's voice
    remembers it. */
export const SCOPE_ORDER: LandingScopeKey[] = [
  "omni",
  "mirror",
  "quantum",
  "healing",
];

/** the field → transmission mode line, from one truth */
export const LANDING_SCOPE_CATEGORY: Record<string, ScopeVoiceCategory> =
  Object.fromEntries(
    (Object.keys(SCOPE_META) as LandingScopeKey[]).map((k) => [
      k,
      SCOPE_META[k].voice,
    ])
  );

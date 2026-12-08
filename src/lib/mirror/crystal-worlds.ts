/* THE CRYSTAL WORLDS — rooms whose crystal IS the interface.

   A world is data: its palette, its crown, its rim and the large irregular jewels that are the room's real tool buttons. Each jewel names the
   room's own existing chamber it opens (resolved in the host, never invented here). A mosaic piece listed here is entered as a full-viewport
   world instead of being laid inside the plain workspace plate. Art is decoration only (aria-hidden); every label is real HTML. */

export const WORLD_BASE = "/crystal-world";

export interface WorldJewel {
  /** the room's own chamber id (what the host opens) */
  id: string;
  /** the visible name (an i18n key) */
  label: string;
  /** file in the world's folder */
  art: string;
  /** natural size of the art */
  w: number;
  h: number;
}

export interface CrystalWorldDef {
  id: string;
  title: string;
  kicker: string;
  /** deep colour of the world (dark mode) and its light (pearl mode) */
  base: string;
  accent: string;
  dir: string;
  crown: { file: string; w: number; h: number };
  jewels: WorldJewel[];
  /** the room's own empty state: a short welcome and a pool of contextual first questions (the room's real engine answers them) */
  welcome?: { title: string; lede: string; ask: string[] };
}

/** keyed by the mosaic piece's id */
export const CRYSTAL_WORLDS: Record<string, CrystalWorldDef> = {
  healing: {
    id: "healing",
    title: "HealX",
    kicker: "Wellbeing, breath and rest",
    base: "#18332c",
    accent: "#b9dfba",
    dir: "healx",
    crown: { file: "crown.webp", w: 362, h: 343 },
    welcome: {
      title: "A quiet place to begin",
      lede: "Talk through what you are carrying, or open an instrument — breath, body, rest, journal. Support and reflection, not medical advice or treatment.",
      ask: [
        "I feel overwhelmed today — can you help me slow down?",
        "Guide me through a short grounding practice.",
        "I am having trouble sleeping — what gentle habits might help?",
        "Help me notice what my body is telling me right now.",
        "How can I set a small, kind intention for the day?",
        "Help me write down how this week has felt.",
      ],
    },
    /* the five places HealX really has: the conversation and the lab's own instruments (breath pacer, body compass + heatmap, coherence oscillator, care log + day-log correlator) */
    jewels: [
      { id: "chat", label: "Reflect", art: "01-reflect.webp", w: 339, h: 212 },
      { id: "breathing", label: "Breathing", art: "02-breathing.webp", w: 295, h: 210 },
      { id: "body", label: "Body", art: "03-body.webp", w: 314, h: 205 },
      { id: "rest", label: "Rest", art: "04-rest.webp", w: 318, h: 203 },
      { id: "journal", label: "Journal", art: "05-journal.webp", w: 315, h: 204 },
    ],
  },
  particlex: {
    id: "particlex",
    title: "ParticleX",
    kicker: "Particle observation laboratory",
    base: "#1c2340",
    accent: "#c1caff",
    dir: "particlex",
    crown: { file: "crown.webp", w: 362, h: 339 },
    welcome: {
      title: "Observe, measure, question",
      lede: "Ask about particles, forces, detectors and the models that describe them — answers separate what is measured from what is modelled.",
      ask: [
        "How do particle detectors tell different particles apart?",
        "What does a scattering experiment actually measure?",
        "Which assumptions sit underneath the Standard Model?",
        "What is the difference between a measurement and a model prediction?",
        "How is a discovery claimed, and what does five sigma mean?",
        "What can neutrino oscillations tell us that other probes cannot?",
        "Where do the Standard Model's known gaps lie?",
        "How does a cloud chamber make particle tracks visible?",
      ],
    },
    /* the five chambers ParticleX really has: the core conversation and its four places (Bio Mechanics, Scopes, Tools, Codex) */
    jewels: [
      { id: "chat", label: "The Core", art: "01-observe.webp", w: 374, h: 241 },
      { id: "scopes", label: "Scopes", art: "02-chambers.webp", w: 397, h: 217 },
      { id: "tools", label: "Tools", art: "03-experiments.webp", w: 334, h: 205 },
      { id: "biomech", label: "Bio Mechanics", art: "04-models.webp", w: 389, h: 248 },
      { id: "codex", label: "Codex", art: "05-sources.webp", w: 391, h: 227 },
    ],
  },
  evolvemed: {
    id: "evolvemed",
    title: "EvolveMed",
    kicker: "Biology, medicine and research",
    base: "#172c38",
    accent: "#a5dbed",
    dir: "evolvemed",
    crown: { file: "crown.webp", w: 362, h: 347 },
    welcome: {
      title: "Biology, medicine and evidence",
      lede: "Ask about biological mechanisms, the immune system or clinical evidence — what is established is kept apart from what is hypothesised. General information, not medical advice.",
      ask: [
        "How does the immune system recognise a new pathogen?",
        "How strong is the clinical evidence behind a typical new therapy?",
        "What biological mechanisms link sleep and memory?",
        "How do vaccines train immunity without causing the disease?",
        "What is the difference between correlation and mechanism in medical studies?",
        "How do CRISPR-based therapies work, and what are their limits?",
        "What does the gut microbiome actually do, as far as we know?",
        "How is a drug's dose and safety established in trials?",
      ],
    },
    /* the four chambers EvolveMed really has: the Nexus conversation and its three places (Vectors, Instruments, Codex) — the kit's fifth jewel has no engine, so it stays out */
    jewels: [
      { id: "chat", label: "The Nexus", art: "01-explore.webp", w: 327, h: 201 },
      { id: "vectors", label: "Vectors", art: "02-chambers.webp", w: 330, h: 208 },
      { id: "instruments", label: "Instruments", art: "04-models.webp", w: 334, h: 207 },
      { id: "codex", label: "Codex", art: "03-evidence.webp", w: 313, h: 209 },
    ],
  },
};

/** THE SYSTEM — a tab-only room (no mosaic piece). One honest tool today: the existing systems transmission. The package's other four jewels stay hidden until their workflows exist. */
export const SYSTEM_WORLD: CrystalWorldDef = {
  id: "system",
  title: "System",
  kicker: "How institutions and societies work",
  base: "#2e293b",
  accent: "#e7cfaa",
  dir: "system",
  crown: { file: "crown.webp", w: 362, h: 362 },
  jewels: [{ id: "explore", label: "Explore", art: "01-explore.webp", w: 362, h: 362 }],
};

export function worldFor(fragmentId: string | null | undefined): CrystalWorldDef | null {
  return fragmentId ? CRYSTAL_WORLDS[fragmentId] ?? null : null;
}

export const worldArt = (def: CrystalWorldDef, file: string) => `${WORLD_BASE}/${def.dir}/${file}`;
export const sharedArt = (file: string) => `${WORLD_BASE}/shared/${file}`;

/** the active room's atmosphere: one variant per viewport shape (loaded by CSS media queries, only for the room that is open) */
export function worldBg(id: string): Record<string, string> {
  const b = `${WORLD_BASE}/bg/${id}`;
  return { "--cw-bg-l": `url(${b}/landscape.webp)`, "--cw-bg-t": `url(${b}/tablet.webp)`, "--cw-bg-p": `url(${b}/portrait.webp)`, "--cw-bg-u": `url(${b}/ultrawide.webp)` };
}

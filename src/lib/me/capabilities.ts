/* ================================================================== */
/*  THE CAPABILITY REGISTRY — what M.E. can do, declared honestly.     */
/*                                                                     */
/*  Two families live here:                                            */
/*                                                                     */
/*  1. THE ROOM CAPABILITIES — declarations that map the EXISTING      */
/*     rooms of the laboratory into the runtime's vocabulary. They     */
/*     are mappings, never rewrites: the rooms keep their own routes,  */
/*     their own meters, their own voices. A room capability's         */
/*     contract below describes truthfully what that room's route      */
/*     actually accepts and returns (read from the living code).       */
/*                                                                     */
/*  2. THE RUNTIME CAPABILITIES (me.*) — the things the orchestration  */
/*     core executes itself, through the tool registry and the         */
/*     provider atelier.                                               */
/*                                                                     */
/*  New capabilities register without rewriting anything:              */
/*  `registerCapability({...})`. Availability is honest — a disabled   */
/*  capability never passes the orchestration gate.                    */
/* ================================================================== */

export type ProviderKindName = "text" | "image" | "audio" | "transcription";

export interface CapabilityManifest {
  id: string;
  version: string;
  description: string;
  /** JSON-schema-lite: the family and named fields, honest but light. */
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  permissions: string[];
  /** Which provider kind serves this capability (null = tool-mediated). */
  providerKind?: ProviderKindName | null;
  availability: "available" | "experimental" | "disabled";
  /** How failures behave — plain words, no surprises. */
  failureHandling: string;
  /** The existing view key of the room this capability maps to. */
  room?: string;
}

const ROOM_FAIL =
  "fail fast — the room's own surface remains the only executor; the runtime records the attempt, never proxies the room";
const ME_FAIL =
  "fail fast — the task is marked failed with the error recorded, events emitted (agent.task.failed); nothing retries silently";

/* ------------------- the room capabilities ------------------------- */
/*  Input contracts below are read from the living routes:             */
/*  /api/akashic/chat, /api/dream-book, /api/artx, /api/light-codes/   */
/*  generate, /api/invent-tool, /api/manifest, /api/particlex,         */
/*  /api/evolve-med, /api/remedy, /api/transmission.                   */

const LANGUAGES = ["en", "sq", "it", "el", "de", "fr", "es", "tr"];

export const CAPABILITIES: CapabilityManifest[] = [
  {
    id: "akashic.channel",
    version: "1.0.0",
    description:
      "The seeker's own Akashic record: the Librarian opens the seeker's OWN volume and inscribes the trajectory of their personal timeline from the live conversation (title, era, long record, unsigned seal). Served by the Akashic room's own route; this entry maps it into the registry.",
    inputSchema: {
      type: "object",
      properties: {
        question: { type: "string", required: true, maxLength: 1000 },
        transmission: { type: "string", maxLength: 6000 },
        prior: { type: "array", items: { type: "object", properties: { q: { type: "string" }, t: { type: "string" } } } },
        language: { type: "string", enum: LANGUAGES },
      },
    },
    outputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        era: { type: "string" },
        record: { type: "string" },
        seal: { type: "string" },
      },
    },
    permissions: ["room.surface", "meter:akashic"],
    providerKind: "text",
    availability: "available",
    failureHandling: ROOM_FAIL,
    room: "akashic",
  },
  {
    id: "dreambook.weave",
    version: "1.0.0",
    description:
      "The Dream Book atelier: weaves and continues personal books — charter, ground, ledger and page weaving across levels, resumed by bookId. Served by the Dream Book room's own route; this entry maps it into the registry.",
    inputSchema: {
      type: "object",
      properties: {
        bookId: { type: "string" },
        charter: { type: "string" },
        ground: { type: "string" },
        level: { type: "string" },
        pageNumber: { type: "number" },
        bookConfig: { type: "object" },
        bookMeta: { type: "object" },
        bookPages: { type: "array" },
        ledger: { type: "array" },
        config: { type: "object" },
        language: { type: "string", enum: LANGUAGES },
      },
    },
    outputSchema: {
      type: "object",
      properties: { page: { type: "object" }, book: { type: "object" }, meta: { type: "object" } },
    },
    permissions: ["room.surface", "meter:dream_book"],
    providerKind: "text",
    availability: "available",
    failureHandling: ROOM_FAIL,
    room: "dreambook",
  },
  {
    id: "artx.generate",
    version: "1.0.0",
    description:
      "Art X, the atelier: art direction for a chosen window — concept, lyric, poem, and a ready-to-paste image prompt paragraph with variation switches. Served by the Art X room's own route; this entry maps it into the registry.",
    inputSchema: {
      type: "object",
      properties: {
        window: { type: "string", description: "a named atelier window" },
        history: { type: "array", items: { type: "object" } },
        language: { type: "string", enum: LANGUAGES },
      },
    },
    outputSchema: {
      type: "object",
      properties: { sections: { type: "array" }, prompt: { type: "string" } },
    },
    permissions: ["room.surface", "meter:art_x"],
    providerKind: "text",
    availability: "available",
    failureHandling: ROOM_FAIL,
    room: "artx",
  },
  {
    id: "lightcodes.generate",
    version: "1.0.0",
    description:
      "Light Codes: generates a light-code artifact from a mode, an intention and a shape (energy, light, familiarity, structure, time feel, voice) — text first, with the room's own voice pipeline when asked. Served by the Light Codes room's own route; this entry maps it into the registry.",
    inputSchema: {
      type: "object",
      properties: {
        mode: { type: "string" },
        intention: { type: "string" },
        civilization: { type: "string" },
        shape: {
          type: "object",
          properties: {
            energy: { type: "number" },
            light: { type: "number" },
            familiarity: { type: "number" },
            structure: { type: "number" },
            timeFeel: { type: "string" },
            voice: { type: "string" },
          },
        },
      },
    },
    outputSchema: {
      type: "object",
      properties: { code: { type: "string" }, title: { type: "string" }, meta: { type: "object" } },
    },
    permissions: ["room.surface", "meter:light_codes"],
    providerKind: "text",
    availability: "available",
    failureHandling: ROOM_FAIL,
    room: "lightcodes",
  },
  {
    id: "invent.forge",
    version: "1.0.0",
    description:
      "The Forge: names a tool and an input and strikes an invention — mechanism, materials, first build. Served by the Forge room's own route; this entry maps it into the registry.",
    inputSchema: {
      type: "object",
      properties: {
        tool: { type: "string" },
        input: { type: "string", required: true },
        language: { type: "string", enum: LANGUAGES },
      },
    },
    outputSchema: { type: "object", properties: { text: { type: "string" } } },
    permissions: ["room.surface", "meter:invent"],
    providerKind: "text",
    availability: "available",
    failureHandling: ROOM_FAIL,
    room: "invent",
  },
  {
    id: "manifest.ritual",
    version: "1.0.0",
    description:
      "The Mirror OS ritual: turns an emotion and its intensity into a working ritual — steps, timing, the seal. Served by the Mirror OS manifest route; this entry maps it into the registry.",
    inputSchema: {
      type: "object",
      properties: {
        emotion: { type: "string", required: true },
        intensity: { type: "number", minimum: 1, maximum: 10 },
        language: { type: "string", enum: LANGUAGES },
      },
    },
    outputSchema: { type: "object", properties: { ritual: { type: "string" } } },
    permissions: ["room.surface", "meter:manifest"],
    providerKind: "text",
    availability: "available",
    failureHandling: ROOM_FAIL,
    room: "mirroros",
  },
  {
    id: "quantum.reveal",
    version: "1.0.0",
    description:
      "ParticleX revelation instruments: the formula loom, the perception glass, the frequency wheel, the parallel catalog and the deep lab pages — each derives the hidden machinery of a named scope. Served by the ParticleX room's own route; this entry maps it into the registry.",
    inputSchema: {
      type: "object",
      properties: {
        tool: { type: "string", description: "formula | perception | frequency | catalog | lab page id" },
        scope: { type: "string", required: true },
        fusion: { type: "string" },
        history: { type: "array", items: { type: "object" } },
        trim: { type: "boolean" },
        language: { type: "string", enum: LANGUAGES },
      },
    },
    outputSchema: {
      type: "object",
      properties: {
        revelation: { type: "string" },
        sections: { type: "array" },
        formulas: { type: "array" },
        seal: { type: "string" },
      },
    },
    permissions: ["room.surface", "meter:quantum"],
    providerKind: "text",
    availability: "available",
    failureHandling: ROOM_FAIL,
    room: "particlex",
  },
  {
    id: "particlex.explore",
    version: "1.0.0",
    description:
      "ParticleX free exploration: open-scope inquiry through the quantum instruments without a fixed tool — the visitor names a scope and the room explores it. Served by the ParticleX room's own route; this entry maps it into the registry.",
    inputSchema: {
      type: "object",
      properties: {
        tool: { type: "string" },
        scope: { type: "string", required: true },
        language: { type: "string", enum: LANGUAGES },
      },
    },
    outputSchema: {
      type: "object",
      properties: { revelation: { type: "string" }, sections: { type: "array" } },
    },
    permissions: ["room.surface", "meter:quantum"],
    providerKind: "text",
    availability: "available",
    failureHandling: ROOM_FAIL,
    room: "particlex",
  },
  {
    id: "evolvemed.study",
    version: "1.0.0",
    description:
      "EvolveMed, the study hall: builds study modules for a scope — mechanisms first, then one gentle line of meaning; lab pages extend the instruments. Served by the EvolveMed room's own route; this entry maps it into the registry.",
    inputSchema: {
      type: "object",
      properties: {
        tool: { type: "string" },
        scope: { type: "string", required: true },
        fusion: { type: "string" },
        history: { type: "array", items: { type: "object" } },
        trim: { type: "boolean" },
        language: { type: "string", enum: LANGUAGES },
      },
    },
    outputSchema: {
      type: "object",
      properties: { sections: { type: "array" }, study: { type: "object" } },
    },
    permissions: ["room.surface", "meter:evolvemed"],
    providerKind: "text",
    availability: "available",
    failureHandling: ROOM_FAIL,
    room: "evolvemed",
  },
  {
    id: "remedy.compose",
    version: "1.0.0",
    description:
      "The remedy layer of the transmission hall: composes a gentle remedy for the moment the seeker is living — education and reflection, never diagnosis, never dosage. Served by the remedy route inside the transmission hall; this entry maps it into the registry.",
    inputSchema: {
      type: "object",
      properties: { language: { type: "string", enum: LANGUAGES } },
    },
    outputSchema: { type: "object", properties: { remedy: { type: "string" } } },
    permissions: ["room.surface", "meter:remedy"],
    providerKind: "text",
    availability: "available",
    failureHandling: ROOM_FAIL,
    room: "transmission",
  },
  {
    id: "mirror.transmit",
    version: "1.0.0",
    description:
      "The Mirror's own transmission: the live conversational voice of the Mirror Entity in the transmission hall, by mode. Served by the transmission route; this entry maps it into the registry.",
    inputSchema: {
      type: "object",
      properties: {
        mode: { type: "string" },
        language: { type: "string", enum: LANGUAGES },
      },
    },
    outputSchema: { type: "object", properties: { reply: { type: "string" } } },
    permissions: ["room.surface", "meter:chat"],
    providerKind: "text",
    availability: "available",
    failureHandling: ROOM_FAIL,
    room: "transmission",
  },

  /* ------------------- the runtime capabilities -------------------- */

  {
    id: "me.orchestrate",
    version: "1.0.0",
    description:
      "Plan + execute a single registered tool through the orchestration core. The requested tool must appear in the acting agent's own tool list AND pass the tool authorization gate — an agent never gains powers its manifest does not carry.",
    inputSchema: {
      type: "object",
      properties: {
        tool: { type: "string", required: true, description: "a registered tool id" },
        input: { type: "object", description: "the tool's own input contract" },
      },
    },
    outputSchema: { type: "object", description: "the executed tool's validated output" },
    permissions: ["tools:invoke"],
    providerKind: null,
    availability: "available",
    failureHandling: ME_FAIL,
  },
  {
    id: "me.recall",
    version: "1.0.0",
    description:
      "Query the caller's OWN authorized memory across the five domains — owner-bound, expiring rows never answer, at most 20 items.",
    inputSchema: {
      type: "object",
      properties: {
        domain: { type: "string", enum: ["personal", "conversation", "project", "community", "public"] },
        scopeKey: { type: "string" },
        q: { type: "string" },
        limit: { type: "number", maximum: 20 },
      },
    },
    outputSchema: {
      type: "object",
      properties: { items: { type: "array", items: { type: "object" } } },
    },
    permissions: ["memory:own:read"],
    providerKind: null,
    availability: "available",
    failureHandling: ME_FAIL,
  },
  {
    id: "me.remember",
    version: "1.0.0",
    description:
      "Store a memory to the caller's OWN shelf — personal, conversation or project domains only; community/public are read-only placeholders; 2000-char limit; 40 items per domain (the oldest step aside).",
    inputSchema: {
      type: "object",
      properties: {
        domain: { type: "string", enum: ["personal", "conversation", "project"], required: true },
        content: { type: "string", required: true, maxLength: 2000 },
        scopeKey: { type: "string" },
        sourceRef: { type: "string" },
        weight: { type: "number", minimum: 1, maximum: 9 },
        ttlHours: { type: "number" },
      },
    },
    outputSchema: {
      type: "object",
      properties: { item: { type: "object" } },
    },
    permissions: ["memory:own:write"],
    providerKind: null,
    availability: "available",
    failureHandling: ME_FAIL,
  },
  {
    id: "me.search_gathering",
    version: "1.0.0",
    description:
      "Search the Gathering's public surfaces — published creations, people, circles, projects and knowledge — through the read-only discovery tools. Only public, active rows ever answer; private life is never exposed.",
    inputSchema: {
      type: "object",
      properties: {
        scopes: {
          type: "array",
          items: { type: "string", enum: ["creations", "knowledge", "people", "circles", "projects"] },
          description: "which surfaces to search; default [\"creations\"]",
        },
        q: { type: "string" },
        kind: { type: "string" },
        topic: { type: "string" },
        lookingFor: { type: "boolean" },
        limit: { type: "number", maximum: 20 },
      },
    },
    outputSchema: {
      type: "object",
      properties: {
        scopes: { type: "object", description: "per-scope tool outcomes" },
      },
    },
    permissions: ["gathering:read:public"],
    providerKind: null,
    availability: "available",
    failureHandling: ME_FAIL,
  },
  {
    id: "me.summarize",
    version: "1.0.0",
    description:
      "Summarize authorized text the caller supplies — faithful, no invention, length-bounded — through the provider atelier's text kind.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", required: true, maxLength: 20000 },
        maxWords: { type: "number", minimum: 40, maximum: 400 },
      },
    },
    outputSchema: {
      type: "object",
      properties: { summary: { type: "string" }, originalChars: { type: "number" } },
    },
    permissions: ["provider:text"],
    providerKind: "text",
    availability: "available",
    failureHandling: ME_FAIL,
  },
];

const capabilityRegistry = new Map<string, CapabilityManifest>();
for (const cap of CAPABILITIES) {
  capabilityRegistry.set(cap.id, cap);
}

export function getCapability(id: string): CapabilityManifest | undefined {
  return capabilityRegistry.get(id);
}

export function listCapabilities(): CapabilityManifest[] {
  return Array.from(capabilityRegistry.values());
}

/** New capabilities enter without rewriting anything. */
export function registerCapability(cap: CapabilityManifest): void {
  capabilityRegistry.set(cap.id, cap);
}

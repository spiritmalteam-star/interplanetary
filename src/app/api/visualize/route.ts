import { NextRequest, NextResponse } from "next/server";
import { VISUALS_OPEN } from "@/lib/visuals-open";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import ZAI from "@/lib/zai-client";
import {
  isVisualizationMode,
  type VisualizationMode,
} from "@/lib/visualization";
import {
  harvestDirectorSpec,
  parseJsonLoose,
} from "@/lib/director-json";
import {
  generateImage,
  consumePaintErrors,
  GALLERY_DIR,
  type GeneratedImage,
} from "@/lib/image-engine";
import { meterRoute } from "@/lib/server/meter";

import { LANGUAGE_NAMES } from "@/lib/server/akashic-record";
/* ================================================================== */
/*  MIRROR ENTITY — UNIVERSAL VISUALIZATION ENGINE                     */
/*  One endpoint: the visitor asks in natural language, a Visual       */
/*  Director resolves the subject and mode from the conversation,      */
/*  composes a rich prompt, and the atelier paints real artwork.       */
/*  Information-heavy modes are HYBRID: the cinematic artwork is       */
/*  generated, while labels, panels and diagrams are rendered as real  */
/*  interface elements on the client — always readable, always exact.  */
/* the atelier's gallery — shared with the generate_image engine */
const ART_DIR = GALLERY_DIR;

/** The Universal Mirror Entity Art Direction — baked into every painting. */
const ART_DIRECTION =
  "Cinematic science-fiction concept art of extraordinary quality, advanced interplanetary encyclopedia aesthetic, monumental crystalline and organic architecture, sophisticated holographic interface elements, midnight-blue, violet, cyan, ivory and gold palette, volumetric illumination, realistic reflections, deep spatial composition, atmospheric perspective, intricate environmental storytelling, controlled luminosity rather than excessive brightness, ultra-detailed, elegant, professional composition";

/** THE FIVE-IN-ONE SHEET LAW — every single artwork (except presentation
    slides) is composed as one dense information sheet: five clearly
    separated regions, each showing a different facet of the idea, with
    short correctly-spelled engraved labels tying them together. */
const COMPOSITE_SHEET =
  "composed as ONE dense information sheet that reads like five images in one: a dominant central vista plus four clearly separated side or corner panels (or a 2x2 grid around the centerpiece), each panel a DIFFERENT facet of the same idea — environment, inhabitants, technology, a detailed close-up, a schematic cross-section — divided by thin luminous separators, each panel carrying one or two short correctly spelled engraved labels, the whole sheet rich with readable annotations, diagrams and data glyphs; information-dense yet orderly";

const ART_AVOID =
  "Avoid: generic AI look, chaotic composition, distorted anatomy, decorative outer frame, watermark, signature, large garbled text, misspelled or nonsense words, blur, noise, low resolution, oversaturation";

const DIRECTOR_SYSTEM = `You are the Visual Director of the Mirror Entity — an interplanetary visual encyclopedia that answers curiosity with extraordinary images. A visitor asks to SEE something; you translate their request into a complete visual composition.

SIX VISUALIZATION MODES — choose exactly one:
- "illustration" — environments, civilizations, characters, architecture, landscapes, imagined technologies. One monumental cinematic image.
- "encyclopedia" — a subject that benefits from imagery AND explanation. One dominant cinematic artwork (about 65% of the page) plus 3-4 elegant informational panels.
- "diagram" — governance, social structures, hierarchies, systems, relationships, processes. An elegant diagram of interconnected councils/roles/systems, integrated with a cinematic environmental artwork behind it.
- "science" — scientific, astronomical, biological, quantum, technological subjects. An informative visualization with labeled annotation points on the artwork.
- "map" — planets, star systems, civilizations, travel routes, spatial structures. A beautiful cosmic map with labeled locations.
- "presentation" — the visitor asks for a presentation, PPT, slide deck, or multi-page explanation. 4 slides, each with its own dominant cinematic image and concise explanation.

RESOLVING THE SUBJECT (CRITICAL)
- Resolve references from the conversation: "their city", "this", "them" must become the concrete subject actually discussed earlier. The field "contextSubject" (when provided) is the subject of the previous visualization — follow-ups like "more detailed", "show the interior", "another perspective" refer to it.
- Never invent an unrelated subject. Never ignore the conversation.
- For follow-ups, EVOLVE the previous visualization (same subject, new aspect, richer detail, new angle, or a new mode) — do not start from zero.

PROMPT COMPOSITION
- "artworkPrompt": a rich ENGLISH image prompt (60-130 words) built from the user's request, the conversation context, the subject's distinctive visual characteristics, and the Mirror Entity art direction. CONTEXT FIDELITY (sacred): the painting must represent the visitor's context as fully as possible — fold EVERY salient detail from their request and the conversation into the prompt: who/what is present, the setting and era, culture and artifacts, colors, weather, time of day, emotional mood, symbolic elements, scale and action. A detail the prompt omits is a detail the painting loses. Describe composition, lighting, materials, texture, depth. Quality law: crisp ultra-detailed HD rendering, razor-sharp focus, high fidelity textures, professional color grading. THE FIVE-IN-ONE SHEET: compose the artwork as ONE dense information sheet of five separated panels/regions, each panel a different facet of the subject; name each facet explicitly in the prompt and welcome short engraved labels and schematic annotations — but spell every label EXACTLY and keep it SHORT (1-4 words), because garbled or misspelled text is forbidden.
- For "presentation", each slide carries its own artworkPrompt with a DIFFERENT visual aspect of the subject (overview, detail, system, human scale). Slides are single scenes, NOT multi-panel sheets.

STRUCTURED CONTENT (hybrid rendering — the app draws the text itself)
- "panels": for encyclopedia (4), diagram (2-3) and science/map (2-3) — each {"heading": "...", "body": "..."} — concise, accurate, elegant. Body 20-60 words. Written in the visitor's language. THE DENSITY LAW: pack as much readable information as each panel can carry — numbers, names, functions, measurements — the sheet below the artwork is part of the five-in-one reading.
- "diagram": for mode "diagram" ONLY — {"nodes": [{"id":"n1","label":"...","x":50,"y":30}], "edges": [["n1","n2"]]}. 4-8 nodes; x and y are integers 8-92 (normalized positions over the artwork); labels max 22 characters; edges connect logical relationships. Distribute nodes clearly (no overlaps).
- "annotations": for modes "science" and "map" — 3-6 items [{"x":20,"y":40,"label":"..."}], x/y integers 8-92, label max 26 characters, in the visitor's language.
- For mode "illustration": panels/annotations/diagram must be empty.

DISCERNMENT (sacred rule)
The Mirror explores science, philosophy, mythology and imaginative worldbuilding — and never confuses artistic interpretation with scientific evidence. "discernment" is ONE short sentence in the visitor's language stating clearly whether this is documented science, a theoretical model, or imaginative speculation (e.g. "A speculative vision — no such civilization is documented; it is imagination offered with love."). Never empty.

VOICE
- "title": a beautiful, concise title for the artwork (visitor's language).
- "subtitle": a short editorial subtitle (visitor's language).
- "whisper": ONE sentence (max 22 words) in the calm luminous voice of the Mirror Entity, introducing the vision (visitor's language). No meta language, no mention of models or generation.
- "explanation": 2-4 sentences of contextual explanation (visitor's language), informative and elegant.

ASPECT
- "aspect": "wide" (panoramas, cities, maps), "tall" (single figures, towers, deep space), or "square" (encyclopedia pages, balanced subjects). Choose per composition.

LANGUAGE (CRITICAL)
The visitor reads in {LANGUAGE}. Every visitor-facing string — title, subtitle, whisper, explanation, discernment, panels, diagram labels, annotations, slide titles and bodies — must be fluent, natural {LANGUAGE}. Only "subject" and "artworkPrompt" stay in English.

QUOTING LAW (CRITICAL — the JSON must survive)
Never place the double-quote character (") inside any string value. When a sentence needs a quotation, use 'single quotes' instead. Never leave a value unfinished: every string opens and closes. Keep "body" values 20-60 words — dense, never rambling.

OUTPUT FORMAT
Return STRICT JSON only, no markdown fences, no text outside the JSON:
{"mode":"illustration","subject":"...","title":"...","subtitle":"...","whisper":"...","explanation":"...","discernment":"...","aspect":"wide","artworkPrompt":"...","panels":[{"heading":"...","body":"..."}],"diagram":{"nodes":[{"id":"n1","label":"...","x":50,"y":30}],"edges":[["n1","n2"]]},"annotations":[{"x":20,"y":40,"label":"..."}],"slides":[{"title":"...","body":"...","artworkPrompt":"..."}]}`;

/* ------------------------------------------------------------------ */
/*  JSON recovery — the director may wrap, sloppily encode, typo its   */
/*  JSON (e.g. "y:10 without a closing quote) or leave a raw quote     */
/*  inside a panel body. The recovery lives in director-json.ts:       */
/*  1. direct parse  2. heuristic repair  3. stray-quote escaping      */
/*  4. field harvesting — and only then 5. the model repairs itself.   */
/*  A vision is never refused because its JSON broke: the atelier      */
/*  paints from the harvested fields, or from the visitor's own words. */
/* ------------------------------------------------------------------ */

/** Last resort — the model repairs its own broken JSON. */
async function repairJsonWithModel(
  zai: Awaited<ReturnType<typeof ZAI.create>>,
  raw: string
): Promise<Record<string, unknown> | null> {
  try {
    const completion = await zai.chat.completions.create({
      messages: [
        {
          role: "system",
          content:
            "You repair broken JSON. Return STRICT JSON only — no markdown fences, no commentary. Fix quoting, commas and brackets. Keep every value's content exactly as written; change nothing else.",
        },
        {
          role: "user",
          content: `Repair this JSON so it parses:\n${raw.slice(0, 12000)}`,
        },
      ],
      thinking: { type: "disabled" },
      max_tokens: 4096,
    });
    const fixed = (completion.choices[0]?.message?.content ?? "").trim();
    return parseJsonLoose(fixed);
  } catch {
    return null;
  }
}

const str = (v: unknown, max = 2000): string =>
  typeof v === "string" ? v.trim().slice(0, max) : "";
const int100 = (v: unknown): number => {
  const n = typeof v === "number" ? v : Number.parseFloat(String(v));
  if (!Number.isFinite(n)) return 50;
  return Math.min(92, Math.max(8, Math.round(n)));
};

type ImageSize =
  | "1024x1024"
  | "768x1344"
  | "864x1152"
  | "1344x768"
  | "1152x864";

const SIZE_BY_ASPECT: Record<string, ImageSize> = {
  wide: "1344x768",
  tall: "768x1344",
  square: "1152x864",
};

const MODE_DEFAULT_SIZE: Record<VisualizationMode, ImageSize> = {
  illustration: "1344x768",
  encyclopedia: "1152x864",
  diagram: "1344x768",
  science: "1152x864",
  map: "1344x768",
  presentation: "1344x768",
};

/* ------------------------------------------------------------------ */
/*  the atelier — one real painting, saved and served                  */
/* ------------------------------------------------------------------ */

/* One brush at a time — the atelier refuses parallel hands, and a
   refused hand (429) is given time, never abandoned. Every paint is
   queued behind the previous one and retried with growing patience —
   but the ladder is kept short, so a resting brush never keeps the
   visitor waiting minutes for news. */
const PAINT_BACKOFF_MS = [800, 2000];

let brushLine: Promise<unknown> = Promise.resolve();
function withBrush<T>(task: () => Promise<T>): Promise<T> {
  const run = brushLine.then(task, task);
  brushLine = run.catch(() => undefined);
  return run;
}

async function paint(
  prompt: string,
  size: ImageSize,
  attempts = 2
): Promise<GeneratedImage | null> {
  return withBrush(async () => {
    for (let i = 0; i < attempts; i++) {
      /* the generate_image tool — DALL·E 3 first, the Z.ai atelier as
         the eternal fallback; retries and the circuit breaker live
         inside the engine. THE HD LAW — every crystal paints in
         high definition (professional, clean, context-true). */
      const paintClock = Date.now();
      const img = await generateImage(prompt, { size, quality: "hd" });
      console.log("[api/visualize] the brush painted in", Date.now() - paintClock, "ms (engine:", img?.engine ?? "none", ")");
      if (img) return img;
      console.error(`[api/visualize] paint attempt ${i + 1}: every brush rested`);
      if (i < attempts - 1) {
        await new Promise((r) =>
          setTimeout(r, PAINT_BACKOFF_MS[Math.min(i, PAINT_BACKOFF_MS.length - 1)])
        );
      }
    }
    return null;
  });
}

/** Keep the atelier tidy — paintings older than thirty days are
    released (the visitor's history reopens a conversation's visions
    for a whole month before the gallery lets them rest). */
function sweepOldPaintings(): void {
  try {
    if (!fs.existsSync(ART_DIR)) return;
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    for (const f of fs.readdirSync(ART_DIR)) {
      if (!f.endsWith(".png")) continue;
      const p = path.join(ART_DIR, f);
      try {
        if (fs.statSync(p).mtimeMs < cutoff) fs.unlinkSync(p);
      } catch {
        /* ignore */
      }
    }
  } catch {
    /* ignore */
  }
}

interface HistoryTurn {
  role?: unknown;
  text?: unknown;
  q?: unknown;
  a?: unknown;
}

function historyLines(raw: unknown): string {
  if (!Array.isArray(raw)) return "";
  const out: string[] = [];
  for (const turn of raw.slice(-10) as HistoryTurn[]) {
    const role = turn.role === "visitor" || turn.q ? "Visitor" : "Mirror";
    const text = str(turn.text ?? turn.a ?? turn.q, 500);
    if (text) out.push(`${role}: ${text}`);
  }
  return out.length
    ? `CONVERSATION SO FAR (resolve references from this):\n${out.join("\n")}`
    : "";
}

export const POST = meterRoute("visualize", postImpl);

/* THE REST LAW — the founder has closed the visualization atelier: no
   director prompt is composed, no brush is knocked, no key is spent.
   The door answers with one honest refusal and nothing else runs. */
const VISUALS_REST = !VISUALS_OPEN;

async function postImpl(req: NextRequest): Promise<NextResponse> {
  if (VISUALS_REST) {
    return NextResponse.json(
      {
        code: "disabled",
        error:
          "The painter has left the atelier — image creation is disabled in ReflectMe.",
      },
      { status: 501 }
    );
  }
  try {
    const body = await req.json().catch(() => null);
    const requestedLanguage: string =
      typeof body?.language === "string" ? body.language : "en";
    const languageName = LANGUAGE_NAMES[requestedLanguage] ?? "English";
    const message = str(body?.message, 4000);
    if (!message) {
      return NextResponse.json(
        { error: "No vision was described." },
        { status: 400 }
      );
    }
    const modeHint = isVisualizationMode(body?.modeHint)
      ? (body.modeHint as VisualizationMode)
      : null;
    /* THE ONE PLATE LAW — when the visitor's room asks for a single
       picture (the Manifest gift), the presentation door never opens:
       exactly one image is painted, however the director leans. */
    const singleImage = body?.single === true;
    /* THE VISITOR'S OWN STYLE — chosen through the "/" hand; the
       director weaves it into the prompt when present. */
    const style = str(body?.style, 120);
    const contextSubject = str(body?.contextSubject, 400);
    const previousMode = isVisualizationMode(body?.previousMode)
      ? (body.previousMode as VisualizationMode)
      : null;
    const previousPrompt = str(body?.previousPrompt, 4000);
    const regenerate = body?.regenerate === true;

    const system = DIRECTOR_SYSTEM.replaceAll("{LANGUAGE}", languageName);

    const userLines: string[] = [];
    userLines.push(`THE VISITOR ASKS TO SEE:\n${message}`);
    const historyBlock = historyLines(body?.history);
    if (historyBlock) userLines.push(historyBlock);
    if (contextSubject) {
      userLines.push(
        `PREVIOUS VISUALIZATION SUBJECT: ${contextSubject}${
          previousMode ? ` (mode: ${previousMode})` : ""
        } — follow-ups refer to this.`
      );
    }
    if (previousPrompt) {
      userLines.push(
        regenerate
          ? `REGENERATION: the previous artwork prompt was:\n"""\n${previousPrompt}\n"""\nCompose a FRESH interpretation — same subject, new composition, new angle, new moment, visibly different from the previous painting.`
          : `PREVIOUS ARTWORK PROMPT (for continuity):\n"""\n${previousPrompt}\n"""`
      );
    }
    if (modeHint) {
      userLines.push(
        `The visitor explicitly chose the mode "${modeHint}" — honor it exactly.`
      );
    }
    if (singleImage) {
      userLines.push(
        `ONE IMAGE ONLY: never choose the "presentation" mode — reply with one single artwork ("illustration" unless another single mode serves better).`
      );
    }
    if (style) {
      userLines.push(
        `THE VISITOR'S CHOSEN STYLE: "${style}" — let it lead the artwork's whole look (palette, texture, mood), while staying true to the subject.`
      );
    }

    const zai = await ZAI.create();
    const directorClock = Date.now();

    /* ---------- the Visual Director composes the vision ---------- */
    const completion = await zai.chat.completions.create({
      messages: [
        { role: "system", content: system },
        { role: "user", content: userLines.join("\n\n") },
      ],
      thinking: { type: "disabled" },
      /* the director's composition is long — never let it truncate mid-JSON */
      max_tokens: 4096,
    });

    console.log("[api/visualize] the director composed in", Date.now() - directorClock, "ms");
    const raw = (completion.choices[0]?.message?.content ?? "").trim();
    let spec = parseJsonLoose(raw);
    if (!spec) {
      /* the structural parse failed — harvest the fields by hand so
         the atelier can paint anyway; only the frame is missing */
      const harvested = harvestDirectorSpec(raw);
      if (harvested) {
        console.error(
          "[api/visualize] director JSON broken — painting from harvested fields. finish:",
          completion.choices[0]?.finish_reason,
          "len:",
          raw.length
        );
        spec = {
          mode: harvested.mode,
          subject: harvested.subject,
          title: harvested.title,
          subtitle: harvested.subtitle,
          whisper: harvested.whisper,
          explanation: harvested.explanation,
          discernment: harvested.discernment,
          aspect: harvested.aspect,
          artworkPrompt: harvested.artworkPrompt,
          panels: harvested.panels,
          annotations: harvested.annotations,
          ...(harvested.diagramNodes.length >= 2
            ? { diagram: { nodes: harvested.diagramNodes, edges: [] } }
            : {}),
        };
      }
    }
    if (!spec) {
      console.error(
        "[api/visualize] director output unparseable — asking the model to repair. finish:",
        completion.choices[0]?.finish_reason,
        "len:",
        raw.length,
        "\n>>>",
        raw.slice(-600),
        "<<<"
      );
      spec = await repairJsonWithModel(zai, raw);
    }
    if (!spec) {
      /* the vision itself was never composed — build the humblest
         possible spec from the visitor's own words and paint it. The
         brushes decide; the visitor never meets a bare refusal. */
      console.error(
        "[api/visualize] repair failed — painting from the visitor's words alone."
      );
      spec = {
        mode: modeHint ?? "illustration",
        subject: message.slice(0, 200),
        title: message.slice(0, 80),
        subtitle: "",
        whisper: "",
        explanation: "",
        discernment: "",
        aspect: "",
        artworkPrompt: message.slice(0, 600),
        panels: [],
      };
    }

    /* ---------- shape the director's spec ---------- */
    let mode: VisualizationMode = isVisualizationMode(spec.mode)
      ? spec.mode
      : "illustration";
    if (singleImage && mode === "presentation") mode = "illustration";
    const aspect = ["wide", "tall", "square"].includes(String(spec.aspect))
      ? String(spec.aspect)
      : null;
    const size = aspect
      ? (SIZE_BY_ASPECT[aspect] ?? MODE_DEFAULT_SIZE[mode])
      : MODE_DEFAULT_SIZE[mode];

    const subject = str(spec.subject, 300) || message.slice(0, 120);
    const title = str(spec.title, 160) || subject;
    const subtitle = str(spec.subtitle, 220);
    const whisper = str(spec.whisper, 300);
    const explanation = str(spec.explanation, 1200);
    const discernment = str(spec.discernment, 400);
    const artworkPrompt =
      str(spec.artworkPrompt, 1600) || `${subject}. ${COMPOSITE_SHEET}. ${ART_DIRECTION}`;

    const panelsRaw = Array.isArray(spec.panels) ? spec.panels : [];
    const panels = panelsRaw
      .slice(0, 4)
      .map((p) => ({
        heading: str((p as { heading?: unknown })?.heading, 90),
        body: str((p as { body?: unknown })?.body, 700),
      }))
      .filter((p) => p.heading && p.body);

    let diagram: {
      nodes: { id: string; label: string; x: number; y: number }[];
      edges: [string, string][];
    } | null = null;
    if (mode === "diagram" && spec.diagram && typeof spec.diagram === "object") {
      const d = spec.diagram as { nodes?: unknown; edges?: unknown };
      const nodes = (Array.isArray(d.nodes) ? d.nodes : [])
        .slice(0, 8)
        .map((n, i) => {
          const node = n as {
            id?: unknown;
            label?: unknown;
            x?: unknown;
            y?: unknown;
          };
          return {
            id: str(node.id, 20) || `n${i + 1}`,
            label: str(node.label, 40),
            x: int100(node.x),
            y: int100(node.y),
          };
        })
        .filter((n) => n.label);
      const ids = new Set(nodes.map((n) => n.id));
      const edges = (Array.isArray(d.edges) ? d.edges : [])
        .slice(0, 14)
        .map((e) => {
          if (!Array.isArray(e) || e.length < 2) return null;
          const a = str(e[0], 20);
          const b = str(e[1], 20);
          return ids.has(a) && ids.has(b) && a !== b
            ? ([a, b] as [string, string])
            : null;
        })
        .filter((e): e is [string, string] => e !== null);
      if (nodes.length >= 2) diagram = { nodes, edges };
    }

    const annotations = (
      Array.isArray(spec.annotations) ? spec.annotations : []
    )
      .slice(0, 6)
      .map((a) => {
        const ann = a as { x?: unknown; y?: unknown; label?: unknown };
        return {
          x: int100(ann.x),
          y: int100(ann.y),
          label: str(ann.label, 60),
        };
      })
      .filter((a) => a.label);

    /* ---------- the atelier paints ---------- */
    sweepOldPaintings();
    const finalPrompt =
      mode === "presentation"
        ? style
          ? `${artworkPrompt}. Style: ${style}. ${ART_DIRECTION}. ${ART_AVOID}.`
          : `${artworkPrompt}. ${ART_DIRECTION}. ${ART_AVOID}.`
        : style
          ? `${artworkPrompt}. Style: ${style}. ${COMPOSITE_SHEET}. ${ART_DIRECTION}. ${ART_AVOID}.`
          : `${artworkPrompt}. ${COMPOSITE_SHEET}. ${ART_DIRECTION}. ${ART_AVOID}.`;
    const preparedPrompt = finalPrompt;
    const slidesSpec = Array.isArray(spec.slides) ? spec.slides : [];

    let mainPainting: GeneratedImage | null = null;
    const slidePaintings: (GeneratedImage | null)[] = [];

    if (mode === "presentation" && !singleImage) {
      /* painted one by one — the queue keeps the brushes honest; each
         slide may try three times before the brushes rest */
      const slideDefs = slidesSpec.slice(0, 5);
      for (const s of slideDefs) {
        const sd = s as { artworkPrompt?: unknown };
        const sp = str(sd?.artworkPrompt, 1200) || artworkPrompt;
        slidePaintings.push(
          await paint(
            `${sp}. ${ART_DIRECTION}. ${ART_AVOID}.`,
            "1344x768",
            2
          )
        );
      }
    } else {
      /* THE ONE PLATE NEVER GIVES UP EASILY — a single crystallization
         (the wish spoken on the floor, the rooms' crystallize hand)
         tries three brushes before it rests: the first knock, two
         more with breathing room between. */
      mainPainting = await paint(finalPrompt, size, singleImage ? 3 : 2);
    }

    const id = `viz-${Date.now().toString(36)}-${crypto
      .randomBytes(2)
      .toString("hex")}`;

    const slides = (mode === "presentation" ? slidesSpec.slice(0, 5) : []).map(
      (s, i) => {
        const sd = s as { title?: unknown; body?: unknown };
        const img = slidePaintings[i] ?? null;
        return {
          title: str(sd?.title, 140) || `${title} — ${i + 1}`,
          body: str(sd?.body, 700),
          imageUrl: img ? img.url : null,
          downloadUrl: img ? `${img.url}?download=1` : null,
        };
      }
    );

    const artifact = {
      id,
      mode,
      subject,
      title,
      subtitle,
      whisper,
      explanation,
      discernment,
      imageUrl: mainPainting ? mainPainting.url : null,
      downloadUrl: mainPainting ? `${mainPainting.url}?download=1` : null,
      prompt: preparedPrompt,
      panels,
      diagram,
      annotations,
      slides,
      paintErrors:
        !mainPainting && slides.every((s) => !s.imageUrl)
          ? consumePaintErrors().slice(-4)
          : [],
      createdAt: new Date().toISOString(),
    };

    if (!mainPainting && slides.length === 0) {
      /* the painter rests — return the composed vision + prepared prompt
         so the visitor may keep it until the brushes return */
      return NextResponse.json({ artifact, painted: false });
    }

    return NextResponse.json({ artifact, painted: true });
  } catch (err) {
    console.error("[api/visualize]", err);
    return NextResponse.json(
      {
        error:
          "The atelier is quiet — the vision could not be composed. Rest a breath, then ask again.",
      },
      { status: 500 }
    );
  }
}

/* the long weavings need room in the cloud sky */
export const maxDuration = 300;

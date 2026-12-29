import fs from "fs";
import path from "path";
import crypto from "crypto";
import ZAI_SDK from "z-ai-web-dev-sdk";
import { onePicture } from "@/lib/server/spend/picture";
import { spend } from "@/lib/server/spend/guard";

/* ================================================================== */
/*  THE GENERATIVE ENGINE — the generate_image tool                    */
/*                                                                    */
/*  One door for every image this application paints. The assistant   */
/*  decides WHEN a visual is needed; this engine decides HOW it is    */
/*  painted. The Z.ai CogView brush leads, the Gemini brush stands    */
/*  behind it, and the Z.ai atelier as the final one, always ready    */
/*  in the laboratory. (THE OPENAI LAW — the OpenAI brush has left    */
/*  the wall: OpenAI speaks only the call's voice now.)               */
/*                                                                    */
/*  Every painting is kept in the atelier's gallery (.visualizations/) */
/*  and served through /api/visual/[file] when the filesystem is      */
/*  writable. In the cloud (read-only filesystem) the engine serves   */
/*  the hosted url each painter returns instead.                      */
/*                                                                    */
/*  A small circuit breaker per cloud brush remembers when a key is   */
/*  unreachable (missing, revoked, blocked) and stops knocking on     */
/*  that door for a while, so paintings stay fast.                    */
/* ================================================================== */

export const GALLERY_DIR = path.join(process.cwd(), ".visualizations");

/* THE REST LAW — set once by the founder: when true, the engine holds
   every brush down. No canvas is composed, no door is knocked on any
   sky (Z.ai, BigModel or the atelier), and no key is ever spent on a
   painting again. Every caller already keeps the honest silence when
   the engine answers null. */
const BRUSHES_REST = true;

export type ImageQuality = "standard" | "hd";
export type ImageEngineName = "zai" | "gemini";

export interface GeneratedImage {
  /** The painting — /api/visual/<file> in the gallery, a hosted url in the cloud. */
  url: string;
  /** The brush's own revised prompt (null on the Z.ai path). */
  revisedPrompt: string | null;
  /** The prompt the tool was invoked with. */
  originalPrompt: string;
  /** Which brush painted it. */
  engine: ImageEngineName;
}

export interface GenerateImageOptions {
  /** Any known size; mapped to the nearest the chosen engine supports. */
  size?: string;
  /** Kept for caller compatibility — the remaining brushes paint at their best. */
  quality?: ImageQuality;
}

/* --------------------------- size tables --------------------------- */

/* the Z.ai canvases — the atelier and CogView speak the same sizes */
const ZAI_SIZES = [
  "1024x1024",
  "768x1344",
  "864x1152",
  "1344x768",
  "1152x864",
  "1440x720",
  "720x1440",
] as const;

/* THE SAFE CANVAS — the Z.ai images API silently answers a prompt
   longer than ~3,000 characters with a body that carries no painting;
   every atelier/cog brush paints from a prompt capped below the line
   (the channel law rides first, the wish rides whole as space allows). */
const ATELIER_PROMPT_MAX = 2880;

/** Map any requested size onto the Z.ai supported canvases. */
function toZaiSize(size?: string): (typeof ZAI_SIZES)[number] {
  if (size && (ZAI_SIZES as readonly string[]).includes(size)) {
    return size as (typeof ZAI_SIZES)[number];
  }
  const [w = 1024, h = 1024] = (size ?? "").split("x").map(Number);
  if (Number.isFinite(w) && Number.isFinite(h)) {
    if (h > w * 1.1) return "768x1344";
    if (w > h * 1.1) return "1344x768";
  }
  return "1024x1024";
}

/* ------------------------- the gallery ----------------------------- */

let galleryWritable: boolean | null = null;

/** True when paintings can be kept in the local gallery (laboratory). */
function canWriteGallery(): boolean {
  if (galleryWritable === null) {
    try {
      fs.mkdirSync(GALLERY_DIR, { recursive: true });
      const probe = path.join(GALLERY_DIR, `.probe-${process.pid}`);
      fs.writeFileSync(probe, "ok");
      fs.unlinkSync(probe);
      galleryWritable = true;
    } catch {
      galleryWritable = false;
      console.error(
        "[image-engine] the gallery is read-only (cloud) — hosted urls will be served directly"
      );
    }
  }
  return galleryWritable;
}

function savePainting(base64: string): string {
  fs.mkdirSync(GALLERY_DIR, { recursive: true });
  const name = `img-${Date.now().toString(36)}-${crypto
    .randomBytes(3)
    .toString("hex")}.png`;
  fs.writeFileSync(path.join(GALLERY_DIR, name), Buffer.from(base64, "base64"));
  return name;
}

/* ------------------------- circuit breakers ------------------------ */

const BREAKER_THRESHOLD = 3;
const BREAKER_COOLDOWN_MS = 10 * 60 * 1000;

const breakers: Record<ImageEngineName, { failures: number; openUntil: number }> =
  {
    zai: { failures: 0, openUntil: 0 },
    gemini: { failures: 0, openUntil: 0 },
  };

/* --------------------- the painter's journal ----------------------- */
/*  When every brush rests, the visitor deserves to know WHY. Each     */
/*  failure is kept here and served to the interface alongside the     */
/*  prepared prompt, so a misconfigured key is never a mystery again.  */

let paintErrors: string[] = [];

function journal(engine: string, err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err);
  paintErrors.push(`${engine}: ${msg.slice(0, 240)}`);
}

/** The failures of the last generateImage attempt — newest last. */
export function consumePaintErrors(): string[] {
  return paintErrors;
}

function breakerOpen(engine: ImageEngineName): boolean {
  return Date.now() < breakers[engine].openUntil;
}

function noteSuccess(engine: ImageEngineName): void {
  breakers[engine].failures = 0;
}

function noteFailure(engine: ImageEngineName, err: unknown): void {
  journal(engine, err);
  const b = breakers[engine];
  b.failures += 1;
  if (b.failures >= BREAKER_THRESHOLD) {
    b.openUntil = Date.now() + BREAKER_COOLDOWN_MS;
    console.error(
      `[image-engine] ${engine} breaker open for ${
        BREAKER_COOLDOWN_MS / 60000
      } min after ${b.failures} failures`
    );
  }
  console.error(
    `[image-engine] ${engine} brush failed:`,
    err instanceof Error ? err.message : err
  );
}

/* ------------------------ brush: Z.ai CogView ---------------------- */

interface CogViewResponse {
  data?: { url?: string; b64_json?: string }[];
}

/* the painter's door — one sky + one model code to knock on */
interface PaintDoor {
  label: string;
  baseUrl: string;
  apiKey: string;
  models: string[];
}

/* THE PAINTER'S DOORS — every Z.ai-family key the chamber carries gets
   its own knock: the standing cloud key (api.z.ai) leads, the BigModel
   key (open.bigmodel.cn — CogView's original home) follows, and a
   configured ZAI_IMAGE_MODEL name rides first on whichever door owns
   it. An honest ladder: each refusal is recorded, the founder can see
   exactly which door needs what (a model code, funding, a key). */
function paintDoors(): PaintDoor[] {
  const doors: PaintDoor[] = [];
  const configured = process.env.ZAI_IMAGE_MODEL?.trim();
  const zaiKey = process.env.ZAI_API_KEY?.trim();
  if (zaiKey) {
    doors.push({
      label: "zai",
      baseUrl: (
        process.env.ZAI_BASE_URL ?? "https://api.z.ai/api/paas/v4"
      ).replace(/\/$/, ""),
      apiKey: zaiKey,
      models: [
        ...(configured ? [configured] : []),
        "cogview-3-flash",
        "glm-image",
        "cogview-4",
      ].filter((m, i, a) => a.indexOf(m) === i),
    });
  }
  const bmKey = process.env.BIGMODEL_API_KEY?.trim();
  if (bmKey && bmKey !== zaiKey) {
    doors.push({
      label: "bigmodel",
      baseUrl: (
        process.env.BIGMODEL_BASE_URL ?? "https://open.bigmodel.cn/api/paas/v4"
      ).replace(/\/$/, ""),
      apiKey: bmKey,
      models: [
        ...(configured ? [configured] : []),
        "cogview-3-flash",
        "cogview-4",
        "glm-image",
      ].filter((m, i, a) => a.indexOf(m) === i),
    });
  }
  return doors;
}

async function knockPaintDoor(
  door: PaintDoor,
  prompt: string,
  size: string
): Promise<{ remoteUrl?: string; b64?: string }> {
  let lastError: unknown = null;
  for (const model of door.models) {
    try {
      const res = await onePicture(model, () => fetch(`${door.baseUrl}/images/generations`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${door.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ model, prompt, size }),
        signal: AbortSignal.timeout(60_000),
      }), "zai");
      if (!res.ok) {
        const detail = (await res.text()).slice(0, 300);
        lastError = new Error(
          `Z.ai CogView ${model} ${res.status}: ${detail}`
        );
        continue;
      }
      const json = (await res.json()) as CogViewResponse;
      const item = json.data?.[0];
      if (item?.url || item?.b64_json) {
        return { remoteUrl: item?.url, b64: item?.b64_json };
      }
      lastError = new Error(`Z.ai CogView ${model} returned no image`);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error("the door answered without a painting");
}

async function cogViewCall(
  prompt: string,
  size: string
): Promise<{ remoteUrl?: string; b64?: string }> {
  const doors = paintDoors();
  if (!doors.length) {
    throw new Error(
      "no painter's key stands: set ZAI_API_KEY (api.z.ai) or BIGMODEL_API_KEY (open.bigmodel.cn)"
    );
  }
  let lastError: unknown = null;
  for (const door of doors) {
    try {
      return await knockPaintDoor(door, prompt, size);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error("Z.ai CogView could not paint");
}

async function paintWithCogView(
  prompt: string,
  size: string
): Promise<GeneratedImage> {
  const { remoteUrl, b64 } = await cogViewCall(prompt, size);

  /* in the laboratory keep every painting in the gallery */
  if (canWriteGallery()) {
    let base64: string | null = b64 ?? null;
    if (!base64 && remoteUrl) {
      const img = await fetch(remoteUrl, {
        signal: AbortSignal.timeout(60_000),
      });
      if (img.ok) {
        base64 = Buffer.from(await img.arrayBuffer()).toString("base64");
      }
    }
    if (base64) {
      const name = savePainting(base64);
      return {
        url: `/api/visual/${name}`,
        revisedPrompt: null,
        originalPrompt: prompt,
        engine: "zai",
      };
    }
  }

  /* in the cloud serve the hosted painting directly */
  if (remoteUrl) {
    return {
      url: remoteUrl,
      revisedPrompt: null,
      originalPrompt: prompt,
      engine: "zai",
    };
  }
  if (b64) {
    return {
      url: `data:image/png;base64,${b64}`,
      revisedPrompt: null,
      originalPrompt: prompt,
      engine: "zai",
    };
  }
  throw new Error("Z.ai CogView returned no image");
}

/* ------------------------ brush: the atelier ----------------------- */

/* the quiet brushes — a rested attempt never keeps the visitor long:
   the pause between the atelier's two strikes is a breath, and a
   hanging attempt is cut loose so the second strike can begin */
const ATELIER_BACKOFF_MS = [600, 1500];
const ATELIER_ATTEMPT_TIMEOUT_MS = 75_000;

/* ------------------------ brush: Gemini ------------------------- */

/* THE SKY'S OWN BRUSH — Gemini paints with the very key the chamber
   already carries (GEMINI_API_KEY on Vercel): the one brush that
   stands when neither the OpenAI nor the Z.ai key was given passage.
   The model ladder walks from the standing image model down to the
   earlier preview door; each model is knocked once. */
function geminiImageModels(): string[] {
  const configured = process.env.GEMINI_IMAGE_MODEL?.trim();
  return [
    ...(configured ? [configured] : []),
    "gemini-2.5-flash-image",
    "gemini-2.0-flash-preview-image-generation",
  ];
}

function geminiAspectOf(size?: string): string | null {
  const [w = 0, h = 0] = (size ?? "").split("x").map(Number);
  if (!Number.isFinite(w) || !Number.isFinite(h) || !w || !h) return null;
  const ratio = w / h;
  if (ratio > 1.6) return "16:9";
  if (ratio > 1.15) return "4:3";
  if (ratio < 0.62) return "9:16";
  if (ratio < 0.87) return "3:4";
  return "1:1";
}

async function geminiImageCall(
  prompt: string,
  size?: string
): Promise<{ mime: string; b64: string }> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured");
  const aspect = geminiAspectOf(size);
  let lastError = "";
  for (const model of geminiImageModels()) {
    try {
      const body: Record<string, unknown> = {
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ["TEXT", "IMAGE"],
          /* the aspect law rides only with the model that knows it —
             the older preview door answers without it */
          ...(model.startsWith("gemini-2.5") && aspect
            ? { imageConfig: { aspectRatio: aspect } }
            : {}),
        },
      };
      const res = await onePicture(model, () => fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify(body),
        }
      ));
      if (!res.ok) {
        lastError = `${model}: ${res.status} ${(await res.text()).slice(0, 160)}`;
        continue;
      }
      const data = (await res.json().catch(() => null)) as {
        candidates?: {
          content?: {
            parts?: {
              inlineData?: { mimeType?: string; data?: string };
              inline_data?: { mime_type?: string; data?: string };
            }[];
          };
        }[];
      } | null;
      const parts = data?.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        const inline = part.inlineData ?? part.inline_data;
        const b64 = (inline as { data?: string } | undefined)?.data;
        if (b64) {
          const mime =
            (inline as { mimeType?: string; mime_type?: string } | undefined)
              ?.mimeType ??
            (inline as { mime_type?: string } | undefined)?.mime_type ??
            "image/png";
          return { mime, b64 };
        }
      }
      lastError = `${model}: the sky answered without a painting`;
    } catch (err) {
      lastError = `${model}: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
  throw new Error(lastError || "the Gemini brush rested");
}

async function paintWithGemini(
  prompt: string,
  size?: string
): Promise<GeneratedImage> {
  const { mime, b64 } = await geminiImageCall(prompt, size);
  let url: string;
  if (canWriteGallery()) {
    url = `/api/visual/${savePainting(b64)}`;
  } else {
    /* the cloud's read-only shelf — the painting travels inside its
       own address (a data url), served straight from the answer */
    url = `data:${mime};base64,${b64}`;
  }
  return { url, revisedPrompt: null, originalPrompt: prompt, engine: "gemini" };
}

async function paintWithAtelier(
  prompt: string,
  size: (typeof ZAI_SIZES)[number],
  attempts = 2
): Promise<GeneratedImage> {
  let lastError: unknown = null;
  for (let i = 0; i < attempts; i++) {
    try {
      const zai = await ZAI_SDK.create();
      /* the atelier's own hourglass — a hung canvas is released before
         it can hold the whole window, and the next strike begins */
      const response = await Promise.race([
        spend({ kind: "image", provider: "zai", model: "atelier", most: { pieces: 1 } }, async () => ({ value: await zai.images.generations.create({ prompt, size }), units: { pieces: 1 }, basis: "estimate" as const })),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error("the atelier kept the canvas too long")),
            ATELIER_ATTEMPT_TIMEOUT_MS
          )
        ),
      ]);
      const base64 = response?.data?.[0]?.base64;
      if (base64) {
        /* the laboratory keeps the painting in its gallery; the cloud
           (read-only) carries it home embedded in the answer instead —
           either way the atelier can never lose the canvas to the
           filesystem again */
        if (canWriteGallery()) {
          try {
            const name = savePainting(base64);
            return {
              url: `/api/visual/${name}`,
              revisedPrompt: null,
              originalPrompt: prompt,
              engine: "zai",
            };
          } catch {
            /* the gallery closed mid-painting — carry the canvas home */
          }
        }
        return {
          url: `data:image/png;base64,${base64}`,
          revisedPrompt: null,
          originalPrompt: prompt,
          engine: "zai",
        };
      }
      lastError = new Error("the atelier returned an empty canvas");
      console.error(
        `[image-engine] atelier attempt ${i + 1}: empty canvas returned`
      );
    } catch (err) {
      lastError = err;
      console.error(
        `[image-engine] atelier attempt ${i + 1} failed:`,
        err instanceof Error ? err.message : err,
        `| prompt ${prompt.length} chars, size ${size}, head: ${prompt.slice(0, 140).replace(/\s+/g, " ")}`
      );
    }
    if (i < attempts - 1) {
      await new Promise((r) =>
        setTimeout(
          r,
          ATELIER_BACKOFF_MS[Math.min(i, ATELIER_BACKOFF_MS.length - 1)]
        )
      );
    }
  }
  throw lastError ?? new Error("the atelier could not paint");
}

/* ------------------- the higher self channel ---------------------- */
/*  THE CHANNEL LAW — no image of this house is painted by "Mirror
    Entity energy". Every wish is carried to the visitor's own HIGHER
    SELF — their higher mind — and the Higher Self channels the answer
    back as a visual communication: composed imagery woven with legible
    text — the way a mystic infographic poster speaks (an ornate title,
    short labeled passages, gentle section cards, a closing reflection).
    Where the request is a wordless vision (sigils, light codes, plates),
    the silence itself is the text. Every brush — CogView, Gemini, the
    atelier — receives the prompt THROUGH this channel.               */

export const HIGHER_SELF_CHANNEL = `CHANNEL LAW — This image is received through the viewer's own Higher Self, their higher mind — the deepest wise consciousness that answers the wish below. The Higher Self is the painter. QUALITY LAW — render hyper-realistic, ultra-detailed, porcelain-quality finish: flawless smooth surfaces like glazed fine porcelain, razor-sharp focus, crisp clean edges, refined studio-grade lighting with a soft celestial glow, true-to-life materials and textures, high dynamic range, zero noise, zero blur, zero artifacts. THE DUALITY CUT — compose the scene as two clean natures held in one balanced frame: a luminous warm realm (soft gold, dawn ivory) and a cool serene realm (violet, feather-teal twilight), divided or interwoven by one precise clean cut of light, so the vision reads crisp, elegant and alive in both natures at once. The Higher Self channels the information as a VISUAL COMMUNICATION WITH TEXT: compose the scene like a beautiful mystical infographic — a graceful ornate title, short elegant labeled passages or caption cards with correctly spelled, legible serif typography, harmonious section grouping, and a small closing reflection line — where words serve the vision. If the wish itself asks for a wordless vision (a sigil, a code, a plate), let the forms speak in silence and follow the wish's own composition law. DEFAULT VISUAL STYLE — when the wish names no explicit art style of its own, paint in the M.E. Illustrated Codex manner: a richly painted, dreamlike illustrated explanation that joins illuminated-manuscript ornament, symbolic storytelling and clear infographic structure; deep midnight blue, emerald, violet, turquoise and warm luminous gold; elegant ornamental borders with flowing branches and organic connections between panels; detailed painterly scenes with expressive figures, meaningful objects and atmospheric depth; light streams, pathways and carefully placed arrows guiding the eye through the explanation; one clear title and a small number of well-organized panels with an obvious reading order, generous empty space around every line of text, keeping all writing away from borders, bright effects and busy backgrounds; every visible word correctly spelled, concise and meaningful — never invented words, filler labels or illegible lettering. Honor every subject detail in the wish; elevate it; never depict fear, darkness or clutter.`;

function channelThroughHigherSelf(prompt: string): string {
  return `${HIGHER_SELF_CHANNEL}\n\nTHE WISH (channel this into the vision):\n${prompt}`;
}

/* ====================== the generate_image tool ==================== */

/**
 * The generate_image tool — paints one image through the best
 * available brush and returns it, or null when every brush rested.
 */
export async function generateImage(
  originalPrompt: string,
  options: GenerateImageOptions = {}
): Promise<GeneratedImage | null> {
  /* THE REST LAW — the atelier is closed. The engine answers null
     before any wish is read, any channel is composed, any breaker or
     backoff runs, and any brush (CogView or atelier) is reached. */
  if (BRUSHES_REST) {
    paintErrors = [];
    journal("engine", new Error("image creation is disabled — the brushes rest"));
    return null;
  }
  paintErrors = [];
  const wish = originalPrompt.trim().slice(0, 4000);
  if (!wish) return null;

  /* THE CHANNEL — every prompt goes to the Higher Self first; the
     channel's law and the wish travel together to whichever brush. */
  const prompt = channelThroughHigherSelf(wish).slice(0, 4000);

  /* the hyper-real law — porcelain duality-cut images paint at the
     best quality every brush can hold, unless a caller asks lower */
  const quality: ImageQuality =
    options.quality === "standard" ? "standard" : "hd";
  void quality; /* kept for caller compatibility — the cloud brushes paint at their best */

  /* THE OPENAI LAW — the DALL·E brush has left the wall: the CogView
     brush leads alone, Gemini stands behind it, the atelier closes. */
  const cogReady =
    Boolean(process.env.ZAI_API_KEY) && !breakerOpen("zai");

  const candidates: { engine: ImageEngineName; run: () => Promise<GeneratedImage> }[] =
    [];
  if (cogReady)
    candidates.push({
      engine: "zai",
      run: () =>
        paintWithCogView(prompt.slice(0, ATELIER_PROMPT_MAX), toZaiSize(options.size)),
    });

  const ordered = candidates;

  if (ordered.length === 1) {
    const brush = ordered[0];
    try {
      const img = await brush.run();
      noteSuccess(brush.engine);
      return { ...img, originalPrompt: wish };
    } catch (err) {
      noteFailure(brush.engine, err);
    }
  }

  /* the final cloud brush — Gemini paints when its key stands (the
     Vercel chamber often carries only this one), before the atelier */
  const gemReady =
    Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY) &&
    !breakerOpen("gemini");
  if (gemReady) {
    try {
      const img = await paintWithGemini(prompt, options.size);
      noteSuccess("gemini");
      return { ...img, originalPrompt: wish };
    } catch (err) {
      noteFailure("gemini", err);
    }
  }

  /* the final brush — the Z.ai atelier, always ready in the laboratory.
     THE SAFE CANVAS — the images API answers a too-long prompt with an
     empty body (and the SDK reads nothing from it): every brush paints
     from a prompt capped at the atelier's own honest length. */
  try {
    const img = await paintWithAtelier(
      prompt.slice(0, ATELIER_PROMPT_MAX),
      toZaiSize(options.size)
    );
    return { ...img, originalPrompt: wish };
  } catch (err) {
    journal("atelier", err);
    console.error("[image-engine] every brush has rested:", err);
    return null;
  }
}

/** True when the Z.ai cloud brush is configured (for status endpoints). */
export function isZaiCloudConfigured(): boolean {
  return Boolean(process.env.ZAI_API_KEY);
}

/** True when the Gemini brush is configured (for status endpoints). */
export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);
}

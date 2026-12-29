import { noteAnswered, noteRefusal } from "@/lib/server/house-signals";
import { sliceGrid } from "./illustrate-cut";
import { onePicture } from "./spend/picture";
import { housePictures, housePicturesOn, PAINTER } from "./house-pictures";
import ZAI from "@/lib/zai-client";
import { db } from "@/lib/db";
import { looseObject } from "@/lib/orb/cables";
import { gridFor, paragraphsOf, type Illustration, type IllustrateSize } from "@/lib/mirror/illustrate-shared";

/* ------------------------------------------------------------------ */
/*  THE ILLUSTRATOR (founder, 2026-12-17)                              */
/*  1. the PLANNER reads the finished answer and decides whether        */
/*     pictures would truly help; if so it draws 8 distinct scenes      */
/*     from the answer's meaning and progression, each tied to its      */
/*     paragraph — otherwise nothing is painted and nothing is charged; */
/*  2. the house's painter paints all eight in one run (services/pictures); */
/*     behind it, ONE Gemini request paints them as one grid (4×2),     */
/*     1K by default, 2K when asked;                                    */
/*  3. Sharp cuts the grid into its cells and drops the blank ones.     */
/* ------------------------------------------------------------------ */

export interface Scene {
  p: number;
  scene: string;
  alt: string;
}

const STYLE: Record<string, string> = {
  mirror: "luminous painterly digital art, cinematic soft light, deep indigo, violet and warm gold, ethereal and serene",
  akashic: "ancient luminous archive aesthetic, golden light, starlit indigo, sacred geometry subtly present, painterly",
  healx: "soft healing light, gentle greens and pearl whites, calm organic forms, painterly and tender",
  evolvemed: "clean futuristic biological illustration, glowing cells and fields, teal and silver, precise and wondrous",
  hyperx: "vast cosmic hyper-dimensional vistas, nebulae and luminous structures, deep space palette, cinematic",
  particlex: "quantum-scale wonder, glowing particles and wave fields, electric blues and magentas, dreamlike precision",
  manifest: "radiant dawn light, golden pathways, uplifting and grounded, painterly realism",
  invent: "inventor's workshop concept art, brass, glass and light, technical yet magical",
  book: "storybook illustration, rich painterly detail, warm cinematic light, consistent characters",
};

/** the free models can be slow at busy hours; the words are already on screen, so the pictures may wait */
const PLAN_MS = 60_000;

/** the planner: does this answer want pictures, and which ones? (≈1–3 s, a short JSON answer) */
export async function planScenes(text: string, scope: string | null): Promise<Scene[] | null> {
  const paras = paragraphsOf(text);
  if (paras.length < 2 || text.length < 380) return null; // too short to need pictures
  const numbered = paras.map((p, i) => `[${i}] ${p.slice(0, 900)}`).join("\n\n");
  const system = [
    "You decide whether a written answer would be understood better with illustrations, and if so you design them.",
    "Illustrate ONLY when pictures add real meaning: places, beings, processes, transformations, symbols, scenes, journeys, structures, a story's moments. Do NOT illustrate greetings, short practical replies, lists of steps, pricing, technical instructions, or abstract talk with nothing to see.",
    'If not worth it, answer exactly {"illustrate":false}.',
    'If worth it, answer {"illustrate":true,"scenes":[{"p":<paragraph index>,"scene":"<one vivid concrete visual description, 25–45 words: subject, setting, light, composition>","alt":"<6–12 words saying what it shows>"}, …]} with exactly 8 scenes, in the order of the answer, each from a DIFFERENT moment of its meaning, each tied to the paragraph it illustrates (a paragraph may hold several scenes when the answer has few).',
    "Scenes must be visual only: never ask for words, letters, labels, captions, diagrams with text or user-interface elements. No real people, no famous people, no logos.",
    "Never nudity, sexual content, gore or self-harm; if the answer tells of such things, choose its quiet moments instead.",
    ...(scope === "book" ? ["A character who returns must look the same everywhere: in EVERY scene that shows them, repeat the same short description of their age, hair and clothes instead of a name."] : []),
    "Answer with the JSON object only.",
  ].join("\n");
  try {
    const zai = await ZAI.create();
    /* a planner nobody waits for any more is stopped: left alone it kept a free voice busy while the next question was refused */
    const enough = AbortSignal.timeout(PLAN_MS);
    const done = await Promise.race([
      zai.chat.completions.create({
        messages: [
          { role: "system", content: system },
          { role: "user", content: `THE ANSWER (paragraphs numbered):\n\n${numbered}` },
        ],
        thinking: { type: "disabled" },
        max_tokens: 900,
        temperature: 0.5,
        tier: "lite",
        behind: true,
        signal: enough,
      } as Parameters<typeof zai.chat.completions.create>[0]),
      new Promise<never>((_, no) => setTimeout(() => no(new Error("the planner took too long")), PLAN_MS)),
    ]);
    const o = looseObject(done.choices?.[0]?.message?.content ?? "");
    if (!o || o.illustrate !== true || !Array.isArray(o.scenes)) return null;
    const scenes = (o.scenes as unknown[])
      .map((x) => x as { p?: unknown; scene?: unknown; alt?: unknown })
      .filter((x) => typeof x.scene === "string" && x.scene.trim().length > 8)
      .map((x) => ({
        p: Math.max(0, Math.min(paras.length - 1, Math.round(Number(x.p) || 0))),
        scene: String(x.scene).replace(/\s+/g, " ").slice(0, 400),
        alt: String(x.alt ?? x.scene).replace(/\s+/g, " ").slice(0, 120),
      }))
      .slice(0, 8);
    return scenes.length >= 5 ? scenes : null;
  } catch (err) {
    /* a planner that did not answer is a failure, never "this answer needs no pictures" */
    console.warn("[illustrate] planner rested:", err instanceof Error ? err.message.slice(0, 120) : err);
    throw err;
  }
}

function gridPrompt(scenes: Scene[], scope: string | null): string {
  const { cols, rows } = gridFor(scenes.length);
  const style = STYLE[scope ?? "mirror"] ?? STYLE.mirror;
  const cells = cols * rows;
  const list = scenes.map((s, i) => `${i + 1}. (row ${Math.floor(i / cols) + 1}, column ${(i % cols) + 1}) ${s.scene}`).join("\n");
  return [
    `Create ONE image that is an exact grid of ${cols} columns and ${rows} rows of equal rectangular cells (${cells} cells), divided by perfectly straight, thin, pure black gutters of equal width. Every cell is an independent, complete illustration that stays fully inside its own cell — nothing crosses a gutter, nothing overlaps.`,
    `Shared style for every cell: ${style}.`,
    "Absolutely no text anywhere: no letters, words, numbers, captions, labels, signatures or watermarks. No frames or borders inside the cells.",
    `Cells, left to right, top row first:\n${list}`,
    scenes.length < cells ? `Cells ${scenes.length + 1} to ${cells}: leave completely empty — solid pure black, nothing drawn.` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** ONE request to Gemini for the whole grid */
export async function paintGrid(scenes: Scene[], scope: string | null, size: IllustrateSize, signal: AbortSignal): Promise<{ bytes: Buffer; model: string; usage?: unknown }> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) throw new Error("no image key is configured");
  const { aspect } = gridFor(scenes.length);
  const model =
    size === "2K"
      ? process.env.GEMINI_ILLUSTRATE_2K_MODEL?.trim() || "gemini-3-pro-image-preview"
      : process.env.GEMINI_ILLUSTRATE_MODEL?.trim() || process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-2.5-flash-image";
  const imageConfig: Record<string, string> = { aspectRatio: aspect };
  if (size === "2K") imageConfig.imageSize = "2K";
  const res = await onePicture(model, () => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: gridPrompt(scenes, scope) }] }],
      generationConfig: { responseModalities: ["IMAGE"], imageConfig },
    }),
    signal,
  }));
  if (!res.ok) {
    const refused = new Error(`${model}: ${res.status} ${(await res.text()).slice(0, 160)}`);
    await noteRefusal("gemini", refused);
    throw refused;
  }
  await noteAnswered("gemini");
  const data = (await res.json().catch(() => null)) as { candidates?: { content?: { parts?: { inlineData?: { data?: string } }[] } }[]; usageMetadata?: unknown } | null;
  for (const part of data?.candidates?.[0]?.content?.parts ?? []) {
    const d = part.inlineData?.data;
    if (d) return { bytes: Buffer.from(d, "base64"), model, usage: data?.usageMetadata };
  }
  throw new Error(`${model}: answered without a picture`);
}

/** what the house's own painter is told for one scene: each scene is a whole picture of its own */
export const scenePromptOf = (scene: string, scope: string | null): string =>
  `${scene.replace(/[.\s]+$/, "")}. Style: ${STYLE[scope ?? "mirror"] ?? STYLE.mirror}. A single wordless picture.`;

/** ONE full-size picture from one finished prompt (the Studio's films) */
export async function paintOne(prompt: string, aspect: "16:9" | "9:16", signal: AbortSignal): Promise<{ bytes: Buffer; model: string }> {
  if (housePicturesOn()) {
    try {
      const [own] = await housePictures([prompt], aspect === "16:9" ? 1344 : 752, aspect === "16:9" ? 752 : 1344);
      if (own) return { bytes: own, model: PAINTER };
    } catch (err) {
      console.warn("[illustrate] the house's painter:", err instanceof Error ? err.message.slice(0, 160) : "quiet");
    }
  }
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) throw new Error("no image key is configured");
  const model = process.env.GEMINI_ILLUSTRATE_MODEL?.trim() || process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-2.5-flash-image";
  const res = await onePicture(model, () => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: aspect } } }),
    signal,
  }));
  if (!res.ok) {
    const refused = new Error(`${model}: ${res.status} ${(await res.text()).slice(0, 160)}`);
    await noteRefusal("gemini", refused);
    throw refused;
  }
  await noteAnswered("gemini");
  const data = (await res.json().catch(() => null)) as { candidates?: { content?: { parts?: { inlineData?: { data?: string } }[] } }[] } | null;
  for (const part of data?.candidates?.[0]?.content?.parts ?? []) if (part.inlineData?.data) return { bytes: Buffer.from(part.inlineData.data, "base64"), model };
  throw new Error(`${model}: answered without a picture`);
}

/* ------------------------- the founder's limits ------------------------- */

export interface IllustratePolicy {
  enabled: boolean;
  /** illustrated answers per person per day (0 = no limit) */
  perDay: number;
  /** may members ask for 2K? */
  allow2k: boolean;
}
const POLICY_FALLBACK: IllustratePolicy = { enabled: true, perDay: 40, allow2k: true };

export async function illustratePolicy(): Promise<IllustratePolicy> {
  try {
    const row = await db.platformConfig.findUnique({ where: { key: "illustrate_policy" } });
    const v = (row?.value ?? {}) as Partial<IllustratePolicy>;
    return {
      enabled: typeof v.enabled === "boolean" ? v.enabled : POLICY_FALLBACK.enabled,
      perDay: typeof v.perDay === "number" && v.perDay >= 0 ? Math.floor(v.perDay) : POLICY_FALLBACK.perDay,
      allow2k: typeof v.allow2k === "boolean" ? v.allow2k : POLICY_FALLBACK.allow2k,
    };
  } catch {
    return { ...POLICY_FALLBACK };
  }
}

/** how many illustrated answers this person was charged for today (UTC) */
export async function illustratedToday(userId: string): Promise<number> {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  try {
    /* a returned charge (nothing painted, or a stumble) writes its own positive row — those do not count against the day */
    const where = { userId, actionType: "ILLUSTRATE", createdAt: { gte: since } };
    const [spent, returned] = await Promise.all([
      db.creditLedger.count({ where: { ...where, creditsDeducted: { lt: 0 } } }),
      db.creditLedger.count({ where: { ...where, creditsDeducted: { gt: 0 } } }),
    ]);
    return Math.max(0, spent - returned);
  } catch {
    return 0;
  }
}

/** plan → paint → cut: the finished pictures, each tied to its paragraph (null when the answer needs none) */
export async function illustrate(text: string, scope: string | null, size: IllustrateSize, signal: AbortSignal): Promise<{ images: Illustration[]; model: string; ms: Record<string, number> } | null> {
  const t0 = Date.now();
  const scenes = await planScenes(text, scope);
  const t1 = Date.now();
  if (!scenes) return null;
  if (housePicturesOn()) {
    try {
      const side = size === "2K" ? 1024 : 512; // the eight are painted in one run: small ones take 7 s, not 19
      const own = await housePictures(scenes.map((s) => scenePromptOf(s.scene, scope)), side, side);
      const images = scenes.flatMap((s, i) => (own[i] ? [{ p: s.p, alt: s.alt, src: `data:image/webp;base64,${own[i]!.toString("base64")}` }] : []));
      return { images, model: PAINTER, ms: { plan: t1 - t0, paint: Date.now() - t1 } };
    } catch (err) {
      console.warn("[illustrate] the house's painter:", err instanceof Error ? err.message.slice(0, 160) : "quiet");
      if (signal.aborted) throw err;
    }
  }
  const grid = await paintGrid(scenes, scope, size, signal);
  const t2 = Date.now();
  const cells = await sliceGrid(grid.bytes, scenes.length, gridFor(scenes.length), size === "2K" ? 1000 : 720);
  const t3 = Date.now();
  const images = scenes.flatMap((s, i) => (cells[i] ? [{ p: s.p, alt: s.alt, src: cells[i]! }] : []));
  return { images, model: grid.model, ms: { plan: t1 - t0, paint: t2 - t1, cut: t3 - t2 } };
}

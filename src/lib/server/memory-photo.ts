import { createHmac, timingSafeEqual } from "node:crypto";
import { ensureSteadySecret } from "@/lib/server/access";

/* ------------------------------------------------------------------ */
/*  LIVING MEMORY — THE PHOTOGRAPHS (Route A, 2026-12-16).             */
/*                                                                     */
/*  One world = ONE establishing photograph (the master: it fixes the  */
/*  architecture, proportions, materials and light) and views TURNED   */
/*  FROM IT: the image model is shown the master and asked for the     */
/*  same place from the same spot, turned left or right — so every     */
/*  view inherits the first instead of being invented apart.           */
/*                                                                     */
/*  Only what the Mirror composed may be painted: the composer signs   */
/*  the photographic description it wrote (HMAC, bound to the visitor  */
/*  and an expiry), and this module refuses anything unsigned. The     */
/*  founder's rest law for the general brushes (image-engine.ts) is    */
/*  untouched; this is a separate, switched door (LIVING_PHOTO).       */
/* ------------------------------------------------------------------ */

export interface PhotoSpec { scene: string; left: string; right: string }


const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, " ").replace(/https?:\/\/\S+/gi, "").replace(/\s+/g, " ").trim().slice(0, max) : "");

export function cleanPhotoSpec(raw: unknown): PhotoSpec | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const scene = clean(r.scene, 700);
  if (scene.length < 20) return null;
  return { scene, left: clean(r.left, 240), right: clean(r.right, 240) };
}

const body = (spec: PhotoSpec, user: string, exp: number) => JSON.stringify([spec.scene, spec.left, spec.right, user, exp]);

/** sign a description the Mirror wrote, for this visitor, valid for an hour */
export async function signSpec(spec: PhotoSpec, user: string): Promise<{ spec: PhotoSpec; exp: number; sig: string }> {
  await ensureSteadySecret();
  const exp = Date.now() + 60 * 60 * 1000;
  const sig = createHmac("sha256", `${process.env.AUTH_SECRET ?? ""}:living-photo`).update(body(spec, user, exp)).digest("hex");
  return { spec, exp, sig };
}

export async function verifySpec(spec: PhotoSpec, user: string, exp: number, sig: string): Promise<boolean> {
  if (!Number.isFinite(exp) || exp < Date.now() || typeof sig !== "string" || !/^[0-9a-f]{64}$/.test(sig)) return false;
  await ensureSteadySecret();
  const want = createHmac("sha256", `${process.env.AUTH_SECRET ?? ""}:living-photo`).update(body(spec, user, exp)).digest();
  return timingSafeEqual(want, Buffer.from(sig, "hex"));
}

/* the photographic law every painting carries, whatever the description says */
const STYLE =
  "A real photograph, taken standing at eye level (1.6 m) with a 24 mm lens, natural colour and light, documentary realism, " +
  "deep perspective with clear depth: near details at the sides, the distance toward the centre. " +
  "No text, no lettering on signs, no logos, no watermark, no frame, no border. No one looks into the camera. No real or famous person.";

export function establishPrompt(spec: PhotoSpec): string {
  return `${STYLE}\n\nThe place: ${spec.scene}`;
}

export function turnPrompt(spec: PhotoSpec, side: "left" | "right"): string {
  const what = side === "left" ? spec.left : spec.right;
  return (
    `The photograph given shows one place. Make a second photograph of the SAME place, standing on exactly the same spot, after turning 60 degrees to the ${side}. ` +
    "Keep the same architecture, materials, proportions, light, weather and time of day, so that both photographs belong to one continuous place; " +
    `what was at the ${side} edge of the first photograph now continues toward the centre. ` +
    `${what ? `In this part of the same place, another moment of the same story is happening: ${what}. ` : ""}\n\n${STYLE}`
  );
}

function models(): string[] {
  const configured = process.env.GEMINI_IMAGE_MODEL?.trim();
  return [...(configured ? [configured] : []), "gemini-2.5-flash-image"];
}

/** paint one photograph (optionally from a master photograph); returns a data URL */
export async function paintPhoto(prompt: string, signal: AbortSignal, from?: { mime: string; b64: string }): Promise<{ url: string; model: string; usage?: unknown }> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) throw new Error("no image key is configured");
  let last = "";
  for (const model of models()) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [...(from ? [{ inlineData: { mimeType: from.mime, data: from.b64 } }] : []), { text: prompt }] }],
        generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "16:9" } },
      }),
      signal,
    });
    if (!res.ok) { last = `${model}: ${res.status} ${(await res.text()).slice(0, 160)}`; continue; }
    const data = (await res.json().catch(() => null)) as { candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] } }[]; usageMetadata?: unknown } | null;
    for (const part of data?.candidates?.[0]?.content?.parts ?? []) {
      const d = part.inlineData?.data;
      if (d) return { url: `data:${part.inlineData?.mimeType ?? "image/png"};base64,${d}`, model, usage: data?.usageMetadata };
    }
    last = `${model}: answered without a photograph`;
  }
  throw new Error(last || "no photograph");
}

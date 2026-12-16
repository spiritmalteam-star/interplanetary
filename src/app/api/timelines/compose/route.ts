import { NextRequest, NextResponse } from "next/server";
import ZAI from "@/lib/zai-client";
import { getSessionUser } from "@/lib/server/access";
import { rateLimitShared } from "@/lib/server/rate-limit";
import { timelinesAllowed } from "@/lib/server/timelines-flag";
import { cleanNarration, EFFECTS, KINDS, MATERIALS, CLASSIFICATIONS, validateManifest, type LivingScene } from "@/lib/timelines/manifest";
import { SAMPLE_SCENES } from "@/lib/timelines/samples";

/* ------------------------------------------------------------------ */
/*  POST /api/timelines/compose — the Mirror turns the visitor's       */
/*  Akashic conversation into a MANIFEST (bounded data naming known    */
/*  generators — never code, shaders, links or paths), checked by the  */
/*  strict gate. If it cannot be built, the visitor is told why and a  */
/*  named sample opens instead. One call per composition; walking,     */
/*  time and replay never call anything. No credits are drawn (the     */
/*  prototype introduces no new charges).                              */
/* ------------------------------------------------------------------ */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const EXAMPLE = JSON.stringify(SAMPLE_SCENES.harbor.manifest);

const LAW = `You are the Mirror composing a LIVING MEMORY: a navigable world of ghostlike spatial matter that the house's own engine builds from a MANIFEST. Answer with ONE JSON object only (no prose, no code fences):
{ "manifest": <manifest>, "narration": [{ "at": seconds, "text": string }], "note": string (optional) }

The manifest (version "0.1"), strictly — no other fields:
- version "0.1"; seed integer; title ≤90; userIntent ≤350 (the visitor's request in their words); context ≤500 (what kind of truth this is, honestly);
- classification: ${CLASSIFICATIONS.join(" | ")};
- sceneDuration 20–120; style { background "#080A0F", palette 3–8 "#rrggbb" (pearl, gold, silver/cool, a deep tone), translucency 0–1, echoIntensity 0–1, ambient 0–1 };
- spawn [x, 1.65, z] (eye height above a floor);
- objects 6–40: { id (lowercase, unique), kind: ${KINDS.join(" | ")}, position [x,y,z] metres (y = base), size [width, height, depth], yawDeg, material: ${MATERIALS.join(" | ")}, detail 1–5, repeat? { count ≤24, step [x,y,z] } };
- walkPaths: 1–4 paths of [x, 1.65, z] points over floors;
- tracks: { objectId, effect: ${EFFECTS.join(" | ")}, start, end (seconds), strength 0–1, path [[x,0,z]…] only for walk };
- hotspots ≤6: { objectId, label ≤72, question ≤220 }.

Composition laws:
- Build a COHERENT place for the request: floors under every path; walls, archways and columns lining them; a landmark (dome, tower, vault, gate) in view; figures that walk. Distinct requests need distinct topology — a harbour is not a sanctuary is not a future city.
- Archways: size [span, height, thickness]; yawDeg 90 turns them to open along x. Walls: [thickness or length, height, length or thickness]. Floors carry the walking; water is never walked on.
- Keep within about 40 m of the spawn. Everything in metres, plausible scale.
- Honesty: never present the scene as a record of the past or a prediction of the future. Choose the classification truthfully; say in "context" what is known and what is invented.
- If the request needs something these generators cannot build, compose the closest honest scene and set "note" to one sentence saying what is not yet possible.
- narration: 2–5 short segments within the duration, calm, in the requested language; the first says what kind of truth this is.

An example manifest (a harbour) for the shape only — do not copy its layout for other requests:
${EXAMPLE}`;

const pickSample = (c: string): LivingScene => {
  if (/future|speculat/i.test(c)) return SAMPLE_SCENES.futures;
  if (/symbol|imagin|sanctu|temple|vault/i.test(c)) return SAMPLE_SCENES.sanctuary;
  return SAMPLE_SCENES.harbor;
};

export async function POST(req: NextRequest) {
  if (!(await timelinesAllowed(req))) return NextResponse.json({ error: "Living Memory is not open here." }, { status: 404 });
  const body = (await req.json().catch(() => null)) as { context?: unknown; lang?: unknown } | null;
  const context = typeof body?.context === "string" ? body.context.slice(-5000) : "";
  const lang = typeof body?.lang === "string" ? body.lang.slice(0, 40) : "English";
  const fallback = (reason: string): LivingScene => ({ ...pickSample(context), note: reason });

  const user = await getSessionUser(req).catch(() => null);
  if (!user || user.email.startsWith("anon:")) return NextResponse.json({ scene: fallback("Sign in so the Mirror can compose a memory for you — here is a sample.") });
  const limit = await rateLimitShared(`timelines:compose:${user.id}`, { limit: 12, windowMs: 60 * 60 * 1000 });
  if (!limit.ok) return NextResponse.json({ scene: fallback("The Mirror rests from composing for a little while — here is a sample memory.") });
  if (!context.trim()) return NextResponse.json({ scene: fallback("There was nothing yet to compose from — here is a sample memory.") });

  const started = Date.now();
  try {
    const sky = await ZAI.create();
    const completion = await sky.chat.completions.create({
      messages: [
        { role: "system", content: LAW },
        { role: "user", content: `Language for every word the visitor reads: ${lang}.\n\nThe Akashic conversation:\n${context}\n\nCompose the memory now — one JSON object.` },
      ],
      thinking: { type: "disabled" },
      max_tokens: 6000,
      temperature: 0.6,
    });
    const raw = (completion.choices[0]?.message?.content ?? "").replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
    const a = raw.indexOf("{"), b = raw.lastIndexOf("}");
    const parsed = (a >= 0 && b > a ? JSON.parse(raw.slice(a, b + 1)) : null) as { manifest?: unknown; narration?: unknown; note?: unknown } | null;
    const v = validateManifest(parsed?.manifest);
    console.info(`[timelines/compose] ${v.ok ? "built" : "refused"} in ${Date.now() - started}ms, usage ${JSON.stringify(completion.usage ?? {})}`);
    if (!v.ok) {
      console.warn("[timelines/compose] the manifest did not pass the gate:", v.errors.slice(0, 8).join("; "));
      return NextResponse.json({ scene: fallback(`The Mirror's composition could not be built (${v.errors[0]}). Here is a sample memory instead.`), errors: v.errors.slice(0, 8) });
    }
    const note = typeof parsed?.note === "string" ? parsed.note.replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 300) : "";
    const scene: LivingScene = { origin: "composed", manifest: v.manifest, narration: cleanNarration(parsed?.narration, v.manifest.sceneDuration), ...(note ? { note } : {}) };
    return NextResponse.json({ scene });
  } catch (err) {
    console.error("[timelines/compose] failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ scene: fallback("The Mirror could not compose just now. Here is a sample memory instead.") });
  }
}

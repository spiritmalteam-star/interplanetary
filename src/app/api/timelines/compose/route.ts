import { NextRequest, NextResponse } from "next/server";
import ZAI from "@/lib/zai-client";
import { getSessionUser } from "@/lib/server/access";
import { rateLimitShared } from "@/lib/server/rate-limit";
import { timelinesAllowed } from "@/lib/server/timelines-flag";
import { validateManifest, type LivingScene } from "@/lib/timelines/manifest";
import { ACTIVITIES, ERAS, GROUNDS, LANDMARKS, MOODS, SETTINGS, TIMES, WATERS, cleanPlan, directScene, planFromWords, seedOf, stageSafely } from "@/lib/timelines/director";
import { ARRANGEMENTS, BODIES, CLASSIFICATIONS, MATERIALS, PATTERNS, SHAPES } from "@/lib/timelines/manifest";
import { SAMPLE_SCENES } from "@/lib/timelines/samples";

/* ------------------------------------------------------------------ */
/*  POST /api/timelines/compose — the Mirror reads the visitor's       */
/*  Akashic conversation and writes a short STORY PLAN (where, when,   */
/*  what stands there, who is there and what they do); the house's     */
/*  director stages it as a manifest with its own generators, and the  */
/*  strict gate checks it. Fast (the light rung, a few hundred words   */
/*  of JSON, a hard time limit) and never empty-handed: if the Mirror  */
/*  cannot answer in time, the conversation's own words are read and   */
/*  staged instead — still this story, never a stock sample. No        */
/*  credits are drawn (Akashic is free; the prototype adds no charge). */
/* ------------------------------------------------------------------ */

export const dynamic = "force-dynamic";
export const maxDuration = 45;

const PATIENCE_MS = 24_000;

const LAW = `You are the Mirror, and the ARCHITECT of a world the visitor will walk into. Read the Akashic conversation and imagine the ONE scene it is most about now (the latest subject first). You may use ready-made places, and you may DESIGN NEW STRUCTURES yourself from an alphabet of shapes — anything the story needs, even what no one has built before (floating crystal cities, living architecture, unknown beings). Answer with ONE JSON object only — no prose, no code fences.

{
 "title": "≤60 chars, in the visitor's language", "userIntent": "≤200 chars", "context": "≤240 chars, honest: what is known, what is imagined",
 "classification": ${CLASSIFICATIONS.map((c) => `"${c}"`).join("|")},
 "setting": ${SETTINGS.map((c) => `"${c}"`).join("|")}, "era": ${ERAS.map((c) => `"${c}"`).join("|")}, "time": ${TIMES.map((c) => `"${c}"`).join("|")}, "mood": ${MOODS.map((c) => `"${c}"`).join("|")},
 "ground": optional { "variant": ${GROUNDS.map((c) => `"${c}"`).join("|")}, "relief": 0–10 metres, "color": "#rrggbb", "water": ${WATERS.map((c) => `"${c}"`).join("|")} },
 "palette": optional { "background": "#rrggbb (dark)", "colors": 3–6 "#rrggbb" (light, accent, cool, deep…) },
 "sky": optional { "stars": 0–1, "nebula": "#rrggbb", "nebulaK": 0–1, "aurora": "#rrggbb", "bodies": ≤4 { "kind": "moon"|"sun"|"planet"|"ringed", "azimuth": -180–180 (0 ahead), "elevation": 0–80, "size": 1–40, "color": "#rrggbb" } },
 "forms": optional, ≤8 structures YOU design: { "id": "lowercase-name", "parts": 1–12 letters },
   a letter: { "shape": ${SHAPES.map((c) => `"${c}"`).join("|")}, "at": [x,y,z] metres in the form (y up, base at 0), "size": [w,h,d], "rot": [yaw,pitch,roll] degrees (optional), "material": ${MATERIALS.map((c) => `"${c}"`).join("|")}, "color": "#rrggbb" (optional), "pattern": ${PATTERNS.map((c) => `"${c}"`).join("|")} (optional), "glow": 0–1, "sides": 0 round or 3–12 faceted, "taper": 0 point … 1 straight … 2 flaring (column; sphere: 0.5 = dome; spiral: turns) },
 "landmarks": 2–6, the first is the heart: either a ready place { "type": ${LANDMARKS.map((c) => `"${c}"`).join("|")}, "label", "question" } or one of your forms { "form": "its id", "label", "question", "scale": number or [x,y,z], "lift": metres above the ground (floating), "arrange": { "pattern": ${ARRANGEMENTS.map((c) => `"${c}"`).join("|")}, "count": 1–24, "radius", "spacing", "rise", "turns" } (optional), "motion": "float"|"spin"|"pulse"|"sway" (optional), "motionK": 0–1 },
 "people": 1–4 groups { "role": "≤30 chars", "count": 1–12, "activity": ${ACTIVITIES.map((c) => `"${c}"`).join("|")}, "near": landmark index, "body": ${BODIES.map((c) => `"${c}"`).join("|")} (optional), "color", "glow": 0–1, "height": metres, "question" },
 "narration": 2–4 { "at": seconds 0–50, "text": "≤160 chars" } — the first says plainly what kind of truth this is,
 "note": optional, one sentence if something cannot be shown
}

A form, for the shape of it only (a crystal spire with two halos):
{"id":"spire","parts":[{"shape":"crystal","at":[0,0,0],"size":[3,18,3],"material":"crystal","color":"#A8ECFF","glow":0.4,"sides":6},{"shape":"ring","at":[0,6,0],"size":[8,0.3,8],"rot":[0,12,0],"material":"light","color":"#C9B6FF","glow":0.8},{"shape":"ring","at":[0,11,0],"size":[6,0.3,6],"rot":[40,-15,0],"material":"light","glow":0.8}]}

Laws: design what THIS story needs — a familiar place may use ready places; an unknown civilization, a vision or another world should be built from your own forms, ground, sky and beings. Keep the world within ~45 m of the arrival; forms 2–40 m tall; reuse a form with "arrange" instead of repeating it. Every word the visitor reads is in their language. Never present the scene as a record of the past or a prediction of the future.`;

const firstJson = (raw: string): unknown => {
  const s = raw.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
};

/** the conversation's own words, staged (when the Mirror cannot answer in time) */
function fromWords(context: string, note: string): LivingScene {
  const lastAsk = context.split(/\n\n/).reverse().find((l) => l.startsWith("Visitor:"))?.slice(8).trim() ?? "";
  const plan = planFromWords(context, (lastAsk || "A living memory").slice(0, 60));
  const { manifest, narration } = directScene(plan, seedOf(context));
  const v = validateManifest(manifest);
  return v.ok ? { origin: "composed", manifest: v.manifest, narration, note } : { ...SAMPLE_SCENES.harbor, note };
}

export async function POST(req: NextRequest) {
  if (!(await timelinesAllowed(req))) return NextResponse.json({ error: "Living Memory is not open here." }, { status: 404 });
  const body = (await req.json().catch(() => null)) as { context?: unknown; lang?: unknown } | null;
  const context = typeof body?.context === "string" ? body.context.slice(-5000) : "";
  const lang = typeof body?.lang === "string" ? body.lang.slice(0, 40) : "English";

  const user = await getSessionUser(req).catch(() => null);
  if (!user || user.email.startsWith("anon:")) return NextResponse.json({ scene: { ...SAMPLE_SCENES.harbor, note: "Sign in so the Mirror can compose a memory for you — here is a sample." } });
  if (!context.trim()) return NextResponse.json({ scene: { ...SAMPLE_SCENES.harbor, note: "There was nothing yet to compose from — here is a sample memory." } });
  const limit = await rateLimitShared(`timelines:compose:${user.id}`, { limit: 20, windowMs: 60 * 60 * 1000 });
  if (!limit.ok) return NextResponse.json({ scene: fromWords(context, "The Mirror rests from composing for a little while — this scene was raised from the conversation's own words.") });

  const started = Date.now();
  try {
    const sky = await ZAI.create();
    const done = await Promise.race([
      sky.chat.completions.create({
        messages: [
          { role: "system", content: LAW },
          { role: "user", content: `The visitor's language: ${lang}.\n\nThe Akashic conversation:\n${context}\n\nThe story plan, as one JSON object:` },
        ],
        thinking: { type: "disabled" },
        tier: "lite",
        max_tokens: 3600,
        temperature: 0.5,
      }),
      new Promise<null>((r) => setTimeout(() => r(null), PATIENCE_MS)),
    ]);
    if (!done) {
      console.warn(`[timelines/compose] the Mirror took longer than ${PATIENCE_MS} ms — staged from the words`);
      return NextResponse.json({ scene: fromWords(context, "The Mirror took too long to answer, so this scene was raised from the conversation's own words.") });
    }
    const plan = cleanPlan(firstJson(done.choices[0]?.message?.content ?? ""), context.slice(-300));
    if (!plan) {
      console.warn("[timelines/compose] the plan could not be read — staged from the words");
      return NextResponse.json({ scene: fromWords(context, "This scene was raised from the conversation's own words.") });
    }
    const staged = stageSafely(plan, seedOf(context));
    console.info(`[timelines/compose] ${staged ? "staged" : "refused"} ${plan.setting}/${plan.era}/${plan.time}, ${plan.forms?.length ?? 0} own forms${staged?.dropped.length ? `, left out: ${staged.dropped.join("+")}` : ""} in ${Date.now() - started}ms, usage ${JSON.stringify(done.usage ?? {})}`);
    if (!staged) return NextResponse.json({ scene: fromWords(context, "This scene was raised from the conversation's own words.") });
    if (staged.dropped.length) console.warn("[timelines/compose] parts of the design did not pass the gate:", staged.errors.join("; "));
    const scene: LivingScene = { origin: "composed", manifest: staged.manifest, narration: staged.narration, ...(plan.note ? { note: plan.note } : {}) };
    return NextResponse.json({ scene });
  } catch (err) {
    console.error("[timelines/compose] failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ scene: fromWords(context, "The Mirror could not compose just now, so this scene was raised from the conversation's own words.") });
  }
}

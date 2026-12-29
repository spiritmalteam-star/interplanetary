import { spendingAs } from "@/lib/server/spend/context";
import { NextRequest, NextResponse } from "next/server";
import ZAI from "@/lib/zai-client";
import { getSessionUser } from "@/lib/server/access";
import { rateLimitShared } from "@/lib/server/rate-limit";
import { photoAllowed, timelinesAllowed } from "@/lib/server/timelines-flag";
import { cleanPhotoSpec, signSpec } from "@/lib/server/memory-photo";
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
   a letter: { "shape": ${SHAPES.map((c) => `"${c}"`).join("|")}, "at": [x,y,z] metres in the form (y up, base at 0), "size": [w,h,d], "rot": [yaw,pitch,roll] degrees (optional), "material": ${MATERIALS.map((c) => `"${c}"`).join("|")}, "color": "#rrggbb" (optional), "pattern": ${PATTERNS.map((c) => `"${c}"`).join("|")} (optional), "glow": 0–1, "sides": 0 round or 3–12 faceted, "taper": 0 point … 1 straight … 2 flaring (column; sphere: 0.5 = dome; spiral: turns),
     "profile": lathe → 2–24 [radius, height] pairs rising from the base (balusters, lanterns, vases, moulded columns, domes); sweep → 3–24 [x, y] points of a closed cross-section; extrude → 3–24 [x, y] points of a closed outline in metres (a gable, a facade, an ornament),
     "path": sweep → 2–16 [x, y, z] points the cross-section travels (branches, awnings, rails, aqueducts, vines),
     "openings": block or extrude → up to 8 TRUE openings cut through the depth { "x": centre across, "y": sill height (0 = a door), "w", "h", "arch": true|false } (doors you can walk through, windows with depth) },
 "landmarks": 2–6, the first is the heart: either a ready place { "type": ${LANDMARKS.map((c) => `"${c}"`).join("|")}, "label", "question" } or one of your forms { "form": "its id", "label", "question", "scale": number or [x,y,z], "lift": metres above the ground (floating), "arrange": { "pattern": ${ARRANGEMENTS.map((c) => `"${c}"`).join("|")}, "count": 1–24, "radius", "spacing", "rise", "turns" } (optional), "motion": "float"|"spin"|"pulse"|"sway" (optional), "motionK": 0–1 },
 "people": 1–4 groups { "role": "≤30 chars", "count": 1–12, "activity": ${ACTIVITIES.map((c) => `"${c}"`).join("|")}, "near": landmark index, "body": ${BODIES.map((c) => `"${c}"`).join("|")} (optional), "color", "glow": 0–1, "height": metres, "question" },
 "narration": 2–4 { "at": seconds 0–50, "text": "≤160 chars" } — the first says plainly what kind of truth this is,
 "note": optional, one sentence if something cannot be shown
}

A house front with a real door and two arched windows, for the shape of it only:
{"id":"house-front","parts":[{"shape":"block","at":[0,0,0],"size":[6,6,0.5],"material":"stone","pattern":"courses","openings":[{"x":0,"y":0,"w":1.4,"h":2.4,"arch":true},{"x":-1.8,"y":3.2,"w":0.9,"h":1.4,"arch":true},{"x":1.8,"y":3.2,"w":0.9,"h":1.4,"arch":true}]},{"shape":"lathe","at":[1.2,2.6,0.45],"size":[0.4,0.6,0.4],"material":"light","color":"#E8A35A","glow":0.8,"profile":[[0.05,0],[0.2,0.15],[0.2,0.45],[0.05,0.6]]}]}
A form, for the shape of it only (a crystal spire with two halos):
{"id":"spire","parts":[{"shape":"crystal","at":[0,0,0],"size":[3,18,3],"material":"crystal","color":"#A8ECFF","glow":0.4,"sides":6},{"shape":"ring","at":[0,6,0],"size":[8,0.3,8],"rot":[0,12,0],"material":"light","color":"#C9B6FF","glow":0.8},{"shape":"ring","at":[0,11,0],"size":[6,0.3,6],"rot":[40,-15,0],"material":"light","glow":0.8}]}

Laws: design what THIS story needs — a familiar place may use ready places; an unknown civilization, a vision or another world should be built from your own forms, ground, sky and beings. Keep the world within ~45 m of the arrival; forms 2–40 m tall; reuse a form with "arrange" instead of repeating it. Every word the visitor reads is in their language. Never present the scene as a record of the past or a prediction of the future.`;

/* asked only when photographic memories are open for this visitor (Route A): the one place, described as a photograph */
const PHOTO_LAW = `

Also add "photo", woven from the Mirror's own Akashic channeling in the conversation (its images, beings, places and events — not a generic picture):
{ "scene": "≤600 chars, in English: the HEART of what was channeled, as ONE real photograph would show it from where the visitor arrives — the architecture and its materials, the ground, the light, weather and time of day, the beings or people and what they are doing at that moment, the atmosphere; concrete and visual, taken from the channeling's own imagery; no names of real people, no text on signs",
  "left": "≤240 chars, in English: ANOTHER scene or moment from the same channeling, woven into the same place so that it continues to the left — the same light and materials, a different part of the story",
  "right": "≤240 chars, in English: a third scene or moment from the channeling, continuing to the right in the same place",
  "behind": "≤240 chars, in English: what lies behind the visitor in the same place — a fourth moment or the way they came",
  "ahead": "≤240 chars, in English: what the visitor reaches after walking deeper into the place — where the story leads next" }
Turning around and walking in should feel like moving through the channeled story inside one continuous, richly detailed place.`;

/** a photographic description woven from the plan and the Mirror's last channeled words, when the Mirror wrote none */
function derivedSpec(plan: NonNullable<ReturnType<typeof cleanPlan>>, context: string) {
  const channeled = context.split(/\n\n/).reverse().find((l) => l.startsWith("Mirror:"))?.slice(7).replace(/\s+/g, " ").trim() ?? "";
  const people = plan.people.map((p) => `${p.role} ${p.activity}`).join(", ");
  const places = plan.landmarks.map((l) => l.label).join(", ");
  return cleanPhotoSpec({
    scene: `${plan.title}. A ${plan.setting} place at ${plan.time}, ${plan.mood}. ${places ? `Here: ${places}.` : ""} ${people ? `People: ${people}.` : ""} From the channeled vision: ${channeled.slice(0, 380)}`,
    left: plan.landmarks[1]?.label ? `${plan.landmarks[1].label}, in the same place` : "",
    right: plan.landmarks[2]?.label ? `${plan.landmarks[2].label}, in the same place` : "",
    behind: plan.landmarks[3]?.label ? `${plan.landmarks[3].label}, in the same place` : "",
    ahead: plan.landmarks[4]?.label ?? plan.people[0]?.role ?? "",
  });
}

const firstJson = (raw: string): unknown => {
  const s = raw.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
};

/**
 * the conversation's own words, staged without the Mirror — offered as a clearly labelled SIMPLIFIED preview that the visitor
 * chooses to open (never presented as the Mirror's composition, never opened on their behalf)
 */
function simplified(context: string): LivingScene | null {
  const lastAsk = context.split(/\n\n/).reverse().find((l) => l.startsWith("Visitor:"))?.slice(8).trim() ?? "";
  const plan = planFromWords(context, (lastAsk || "A living memory").slice(0, 60));
  const { manifest, narration } = directScene(plan, seedOf(context));
  const v = validateManifest(manifest);
  return v.ok ? { origin: "simplified", manifest: v.manifest, narration, note: "A simplified preview, raised from the conversation's own words — not composed by the Mirror." } : null;
}

type Reason = "slow" | "unreadable" | "unbuildable" | "error" | "resting";
const failed = (context: string, reason: Reason, message: string) => NextResponse.json({ status: "failed", reason, message, simplified: simplified(context) });

export async function POST(req: NextRequest) {
  spendingAs("timelines_compose");
  if (!(await timelinesAllowed(req))) return NextResponse.json({ error: "Living Memory is not open here." }, { status: 404 });
  const body = (await req.json().catch(() => null)) as { context?: unknown; lang?: unknown } | null;
  const context = typeof body?.context === "string" ? body.context.slice(-5000) : "";
  const lang = typeof body?.lang === "string" ? body.lang.slice(0, 40) : "English";

  // guests (only where the switch admits them) and an empty conversation get a named library sample, labelled as one
  const user = await getSessionUser(req).catch(() => null);
  if (!user || user.email.startsWith("anon:")) return NextResponse.json({ status: "sample", scene: { ...SAMPLE_SCENES.harbor, note: "Sign in so the Mirror can compose a memory for you — here is a sample." } });
  if (!context.trim()) return NextResponse.json({ status: "sample", scene: { ...SAMPLE_SCENES.harbor, note: "There was nothing yet to compose from — here is a sample memory." } });
  const limit = await rateLimitShared(`timelines:compose:${user.id}`, { limit: 20, windowMs: 60 * 60 * 1000 });
  if (!limit.ok) return failed(context, "resting", "The Mirror rests from composing for a little while.");

  const photoOn = await photoAllowed(req);
  const started = Date.now();
  // the deadline stops the upstream call as well (not only our wait for it)
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), PATIENCE_MS);
  try {
    const sky = await ZAI.create();
    const done = await sky.chat.completions.create({
      messages: [
        { role: "system", content: photoOn ? LAW + PHOTO_LAW : LAW },
        { role: "user", content: `The visitor's language: ${lang}.\n\nThe Akashic conversation:\n${context}\n\nThe story plan, as one JSON object:` },
      ],
      thinking: { type: "disabled" },
      tier: "lite",
      max_tokens: 3600,
      temperature: 0.5,
      signal: ctl.signal,
    });
    const raw = firstJson(done.choices[0]?.message?.content ?? "");
    const plan = cleanPlan(raw, context.slice(-300));
    if (!plan) {
      console.warn(`[timelines/compose] origin=failed reason=unreadable in ${Date.now() - started}ms`);
      return failed(context, "unreadable", "The Mirror's design could not be read.");
    }
    const staged = stageSafely(plan, seedOf(context));
    if (!staged) {
      console.warn(`[timelines/compose] origin=failed reason=unbuildable in ${Date.now() - started}ms`);
      return failed(context, "unbuildable", "The Mirror's design could not be built.");
    }
    // what was asked for but cannot be shown is named to the visitor
    const missing = [...(plan.unsupported ?? []), ...staged.dropped.map((d) => (d === "forms" ? "the Mirror's own structures" : "the sky it drew"))];
    console.info(`[timelines/compose] origin=composed ${plan.setting}/${plan.era}/${plan.time}, ${plan.forms?.length ?? 0} own forms${missing.length ? `, not shown: ${missing.length}` : ""} in ${Date.now() - started}ms, usage ${JSON.stringify(done.usage ?? {})}`);
    if (staged.dropped.length) console.warn("[timelines/compose] parts of the design did not pass the gate:", staged.errors.join("; "));
    const notes = [plan.note, missing.length ? `Not yet possible to show here: ${missing.join(", ")}.` : ""].filter(Boolean).join(" ");
    const scene: LivingScene = { origin: "composed", manifest: staged.manifest, narration: staged.narration, ...(notes ? { note: notes.slice(0, 400) } : {}), ...(missing.length ? { unsupported: missing.slice(0, 6) } : {}) };
    // the photographic description the Mirror wrote, signed for this visitor (the photo door paints nothing unsigned)
    // when the Mirror left the photographic description out, it is woven from its own channeling (never a generic picture)
    const written = photoOn ? cleanPhotoSpec((raw as { photo?: unknown } | null)?.photo) : null;
    const spec = written ?? (photoOn ? derivedSpec(plan, context) : null);
    console.info(`[timelines/compose] photo=${!photoOn ? "off" : written ? "mirror" : spec ? "derived" : "none"}`);
    return NextResponse.json({ status: "composed", scene, ...(spec ? { photo: await signSpec(spec, user.id) } : {}) });
  } catch (err) {
    const slow = ctl.signal.aborted;
    console.warn(`[timelines/compose] origin=failed reason=${slow ? "slow" : "error"} in ${Date.now() - started}ms${slow ? "" : `: ${err instanceof Error ? err.message.slice(0, 160) : "unknown"}`}`);
    return failed(context, slow ? "slow" : "error", slow ? "The Mirror took too long to compose this world." : "The Mirror could not compose this world just now.");
  } finally {
    clearTimeout(timer);
  }
}

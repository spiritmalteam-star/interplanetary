import { NextRequest, NextResponse } from "next/server";
import ZAI from "@/lib/zai-client";
import { getSessionUser } from "@/lib/server/access";
import { rateLimitShared } from "@/lib/server/rate-limit";
import { timelinesAllowed } from "@/lib/server/timelines-flag";
import { validateManifest, type LivingScene } from "@/lib/timelines/manifest";
import { ACTIVITIES, ERAS, LANDMARKS, MOODS, SETTINGS, TIMES, cleanPlan, directScene, planFromWords, seedOf } from "@/lib/timelines/director";
import { CLASSIFICATIONS } from "@/lib/timelines/manifest";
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
export const maxDuration = 30;

const PATIENCE_MS = 16_000;

const LAW = `You are the Mirror. Read the Akashic conversation and imagine the ONE scene it is most about now (the latest subject first) as a place the visitor can walk into. Answer with ONE JSON object only — no prose, no code fences:
{
 "title": "≤60 chars, the scene's name in the visitor's language",
 "userIntent": "≤200 chars, what the visitor asked, in their words",
 "classification": one of ${CLASSIFICATIONS.map((c) => `"${c}"`).join(" | ")},
 "context": "≤240 chars, honest: what is known, what is imagined",
 "setting": one of ${SETTINGS.map((c) => `"${c}"`).join(" | ")},
 "era": one of ${ERAS.map((c) => `"${c}"`).join(" | ")},
 "time": one of ${TIMES.map((c) => `"${c}"`).join(" | ")},
 "mood": one of ${MOODS.map((c) => `"${c}"`).join(" | ")},
 "landmarks": 2–5 items, the first is the heart of the scene: { "type": one of ${LANDMARKS.map((c) => `"${c}"`).join(" | ")}, "label": "≤40 chars, its name in the story", "question": "≤120 chars, a question the visitor could ask about it" },
 "people": 1–4 groups: { "role": "≤30 chars (priests, villagers, a traveller…)", "count": 1–12, "activity": one of ${ACTIVITIES.map((c) => `"${c}"`).join(" | ")}, "near": index of the landmark they are at, "question": "≤120 chars" },
 "narration": 2–4 items { "at": seconds 0–50, "text": "≤160 chars, calm" } — the first says plainly what kind of truth this is,
 "note": "optional, one sentence if something asked for cannot be shown"
}
Rules: choose the setting, era, time, landmarks and people that THIS story needs (a desert pyramid at night is not a forest circle at dusk). Every word the visitor reads is in their language. Never present the scene as a record of the past or a prediction of the future.`;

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
        max_tokens: 1400,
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
    const { manifest, narration } = directScene(plan, seedOf(context));
    const v = validateManifest(manifest);
    console.info(`[timelines/compose] ${v.ok ? "staged" : "refused"} ${plan.setting}/${plan.era}/${plan.time} in ${Date.now() - started}ms, usage ${JSON.stringify(done.usage ?? {})}`);
    if (!v.ok) {
      console.warn("[timelines/compose] the staged manifest did not pass the gate:", v.errors.slice(0, 6).join("; "));
      return NextResponse.json({ scene: fromWords(context, "This scene was raised from the conversation's own words.") });
    }
    const scene: LivingScene = { origin: "composed", manifest: v.manifest, narration, ...(plan.note ? { note: plan.note } : {}) };
    return NextResponse.json({ scene });
  } catch (err) {
    console.error("[timelines/compose] failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ scene: fromWords(context, "The Mirror could not compose just now, so this scene was raised from the conversation's own words.") });
  }
}

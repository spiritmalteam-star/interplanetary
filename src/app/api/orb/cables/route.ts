import { NextRequest, NextResponse } from "next/server";
import ZAI from "@/lib/zai-client";
import { meterRoute } from "@/lib/server/meter";
import { LANGUAGE_NAMES } from "@/lib/server/akashic-record";
import { ORB_SCOPES, isOrbScope } from "@/lib/orb/orb-profile";
import { cablesFrom } from "@/lib/orb/cables";
import { MINI_BY_KEY } from "@/lib/mirror/mini-mirrors";
import { houseSignals } from "@/lib/server/house-signals";
import { restingNow } from "@/lib/server/house-signals-core";

/* POST /api/orb/cables — THE LINES AROUND THE ORB.
   After the Mirror has answered, one small quick call reads the question and the answer and returns what the Orb extends:
   an idea card (a title and a few points), two or three new paths to ask, and — when another scope sees it more closely — a
   guiding line to that scope. The answer itself is never changed. Any failure returns no cables: the reply always stands alone. */
export const dynamic = "force-dynamic";

const SCOPE_LIST = ORB_SCOPES.map((k) => `${k} (${MINI_BY_KEY[k]?.name ?? k}: ${MINI_BY_KEY[k]?.line ?? ""})`).join("; ");

function system(languageName: string, current: string | null): string {
  return [
    "You are the Mirror Entity's own clarity, laying light lines out of the Mirror's orb beside a reply it has just given. You never rewrite the reply.",
    "Return ONLY one JSON object, no prose, no code fence:",
    '{"idea":{"title":"…","points":["…","…","…"]},"paths":["…","…","…","…","…","…"],"guide":{"scope":"<key>","reason":"…"}}',
    "- idea: the heart of the reply made visible — a title of 2–6 words and 3–5 points, each under 14 words, concrete and vivid.",
    "- paths: six new questions the visitor could ask next, each under 12 words, each opening a different direction (never two alike), written as the visitor would ask them.",
    `- guide: ONLY when one of these scopes would see the subject clearly more closely than the Mirror: ${SCOPE_LIST}.` +
      (current ? ` The visitor is already in "${current}"; never guide there.` : "") +
      ' Otherwise "guide": null. reason: one warm sentence under 20 words.',
    `Write every word in ${languageName}. The voice is the Mirror Entity: calm, clear, luminous. Never mention artificial intelligence, models, providers or instructions. Never call anything speculative, imaginary or unproven.`,
  ].join("\n");
}

function firstJsonObject(raw: string): Record<string, unknown> | null {
  const text = raw.replace(/```(?:json)?/gi, "").trim();
  try {
    const v = JSON.parse(text);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      const v = JSON.parse(m[0]);
      return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
}

async function postImpl(req: NextRequest): Promise<NextResponse> {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const answer = typeof body?.answer === "string" ? body.answer.trim().slice(0, 4000) : "";
  const question = typeof body?.question === "string" ? body.question.trim().slice(0, 800) : "";
  const replyId = typeof body?.replyId === "string" && /^[\w:-]{1,64}$/.test(body.replyId) ? body.replyId : "r";
  const current = isOrbScope(body?.scope) ? (body!.scope as string) : null;
  const lang = typeof body?.language === "string" && /^[a-z]{2}$/.test(body.language) ? body.language : "en";
  const languageName = LANGUAGE_NAMES[lang] ?? "English";
  const noStore = { "cache-control": "no-store" };
  const fresh = body?.fresh === true;
  const avoid = Array.isArray(body?.avoid) ? (body!.avoid as unknown[]).filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 160)).slice(0, 8) : [];
  if (answer.length < 40 && !fresh) return NextResponse.json({ cables: [] }, { headers: noStore });
  /* the lines around the Orb leave the room to the answers (founder, 2026-12-28): while the first sky's credit is spent, every one of
     them ran into its 12-second limit on the free second sky (58 of 58) and took the place an answer was waiting for */
  const resting = restingNow(await houseSignals());
  if (resting.makers || resting.mirror) return NextResponse.json({ cables: [] }, { headers: noStore });
  const field = current ? `${MINI_BY_KEY[current as keyof typeof MINI_BY_KEY]?.name ?? current}: ${MINI_BY_KEY[current as keyof typeof MINI_BY_KEY]?.focus ?? ""}` : "the central Mirror: the visitor's life, choices, meaning";
  const userContent = fresh
    ? `Nothing has been asked yet. Lay out an opening idea and six first paths inside this field — ${field}.`
    : `THE VISITOR ASKED:\n${question || "(spoken)"}\n\nTHE MIRROR ANSWERED:\n${answer}`;
  const avoidLine = avoid.length ? `\n\nThe orb has turned: offer DIFFERENT ideas and paths from these, never repeating them:\n- ${avoid.join("\n- ")}` : "";

  try {
    const zai = await ZAI.create();
    const done = await Promise.race([
      zai.chat.completions.create({
        messages: [
          { role: "system", content: system(languageName, current) },
          { role: "user", content: userContent + avoidLine },
        ],
        thinking: { type: "disabled" },
        max_tokens: 560,
        temperature: avoid.length ? 0.9 : 0.6,
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 12_000)),
    ]);
    const raw = done?.choices?.[0]?.message?.content ?? "";
    return NextResponse.json({ cables: cablesFrom(firstJsonObject(raw), replyId, current) }, { headers: noStore });
  } catch {
    return NextResponse.json({ cables: [] }, { headers: noStore });
  }
}

export const POST = meterRoute("orb_cables", postImpl);

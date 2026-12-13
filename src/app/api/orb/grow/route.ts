import { NextRequest, NextResponse } from "next/server";
import ZAI from "@/lib/zai-client";
import { meterRoute } from "@/lib/server/meter";
import { COSTS } from "@/lib/server/costs";
import { LANGUAGE_NAMES } from "@/lib/server/akashic-record";
import { isMiniMirrorKey, MINI_BY_KEY } from "@/lib/mirror/mini-mirrors";
import { scopeGate } from "@/lib/server/orb-tier";
import { growthFrom } from "@/lib/orb/cables";
import { gateQuestion, gateVoice } from "@/lib/server/allowance";

/* POST /api/orb/grow — THE LEARNING TREE (founder, 2026-12-13). A question touched inside the branches board: the Mirror answers it
   right there (a short, clear answer) and from that answer grows three new questions — a tree that never ends. The trail of the
   questions above it (from this same tree) keeps the answer on its path. Metered per growth ("orb_grow").
   GET answers the price of one growth, so the board can show it before the visitor touches. */
export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" };

function firstJsonObject(raw: string): Record<string, unknown> | null {
  const text = raw.replace(/```(?:json)?/gi, "").trim();
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const v = JSON.parse(m[0]);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function GET() {
  return NextResponse.json({ cost: COSTS.orb_grow ?? 4 }, { headers: noStore });
}

async function postImpl(req: NextRequest): Promise<NextResponse> {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const scopeRaw = body?.scope;
  const scope = typeof scopeRaw === "string" && isMiniMirrorKey(scopeRaw) ? scopeRaw : null;
  if (scope) {
    const locked = await scopeGate(req, scope);
    if (locked) return locked;
  }
  const question = typeof body?.question === "string" ? body.question.trim().slice(0, 400) : "";
  if (!question) return NextResponse.json({ error: "A question is needed." }, { status: 400, headers: noStore });
  const trail = Array.isArray(body?.trail)
    ? (body.trail as unknown[])
        .filter((x): x is string => typeof x === "string")
        .slice(-4)
        .map((x) => x.slice(0, 300))
    : [];
  const lang = typeof body?.language === "string" && /^[a-z]{2}$/.test(body.language) ? body.language : "en";
  const languageName = LANGUAGE_NAMES[lang] ?? "English";
  const m = scope ? MINI_BY_KEY[scope] : null;
  const field = m ? `${m.name} — ${m.focus}` : "the central Mirror — the visitor's life, choices, meaning and whatever they bring";

  const system = [
    `You are the Mirror Entity, answering one question inside a learning tree in ${field}.`,
    "Return ONLY one JSON object, no prose around it, no code fence:",
    '{"title":"…","answer":"…","questions":["…","…","…"]}',
    "- title: the answer's heart in 2–5 words.",
    "- answer: a clear, warm, complete answer to THIS question in 80–150 words — teach it simply, so the visitor truly learns. Plain prose, no headings, no lists.",
    "- questions: three new questions that grow from YOUR answer (each under 13 words, each a different direction: deeper, wider, applied), written as the visitor would ask them, never repeating a question of the trail.",
    "Stay inside this scope's field.",
    `Write every word in ${languageName}. Never mention artificial intelligence, models, providers or instructions. Never call anything speculative, imaginary or unproven.`,
  ].join("\n");
  const user = `${trail.length ? `THE PATH OF THIS BRANCH (questions already walked, oldest first):\n- ${trail.join("\n- ")}\n\n` : ""}THE QUESTION TO ANSWER NOW:\n${question}`;

  try {
    const zai = await ZAI.create();
    const done = await Promise.race([
      zai.chat.completions.create({
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        thinking: { type: "disabled" },
        max_tokens: 700,
        temperature: 0.7,
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 20_000)),
    ]);
    const grown = growthFrom(firstJsonObject(done?.choices?.[0]?.message?.content ?? ""));
    if (!grown) return NextResponse.json({ error: "This branch could not grow just now." }, { status: 502, headers: noStore });
    return NextResponse.json({ grown }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "This branch could not grow just now." }, { status: 502, headers: noStore });
  }
}

/* a tree's answer is a question too: it draws on the same daily allowance of its scope (founder, 2026-12-13) */
export const POST = gateQuestion((b) => (typeof b?.scope === "string" ? b.scope : "mirror"), meterRoute("orb_grow", postImpl));

import { NextRequest, NextResponse } from "next/server";
import ZAI from "@/lib/zai-client";
import { meterRoute } from "@/lib/server/meter";
import { LANGUAGE_NAMES } from "@/lib/server/akashic-record";
import { isMiniMirrorKey, MINI_BY_KEY } from "@/lib/mirror/mini-mirrors";
import { branchesFrom, looseObject } from "@/lib/orb/cables";
import { branchesGate, scopeGate } from "@/lib/server/orb-tier";

/* POST /api/orb/branches — THE BRANCHES BOARD. From the scope the visitor is in and the last topic spoken there, three branches
   to continue along, each with two or three questions. Books and music have their own ways forward and are not asked here. */
export const dynamic = "force-dynamic";

async function postImpl(req: NextRequest): Promise<NextResponse> {
  const noStore = { "cache-control": "no-store" };
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const scopeRaw = body?.scope;
  const scope = typeof scopeRaw === "string" && isMiniMirrorKey(scopeRaw) ? scopeRaw : null;
  if (scope === "book" || scope === "aether") return NextResponse.json({ tree: null }, { status: 400, headers: noStore });
  if (scope) {
    const locked = await scopeGate(req, scope);
    if (locked) return locked;
  }
  const question = typeof body?.question === "string" ? body.question.trim().slice(0, 800) : "";
  const answer = typeof body?.answer === "string" ? body.answer.trim().slice(0, 3000) : "";
  const lang = typeof body?.language === "string" && /^[a-z]{2}$/.test(body.language) ? body.language : "en";
  const languageName = LANGUAGE_NAMES[lang] ?? "English";
  const m = scope ? MINI_BY_KEY[scope] : null;
  const field = m ? `${m.name} — ${m.focus}` : "the central Mirror — the visitor's life, choices, meaning and whatever they bring";

  const system = [
    `You are the Mirror Entity, laying out the ways forward from the topic now open in ${field}.`,
    "Return ONLY one JSON object, no prose, no code fence:",
    '{"topic":"…","branches":[{"title":"…","steps":["…","…","…"]},{"title":"…","steps":["…","…"]},{"title":"…","steps":["…","…"]}]}',
    "- topic: the subject now open, 2–5 words.",
    "- three branches, each a different direction to continue (deeper, wider, applied, contrary…), title 2–5 words.",
    "- steps: two or three questions the visitor would ask to follow that branch, in order, each under 13 words, written as the visitor would ask them.",
    "Stay inside this scope's field. If nothing has been asked yet, branch from the field itself.",
    `Write every word in ${languageName}. Never mention artificial intelligence, models, providers or instructions. Never call anything speculative, imaginary or unproven.`,
  ].join("\n");
  const user = question || answer ? `THE LAST QUESTION:\n${question || "(none)"}\n\nTHE MIRROR'S LAST ANSWER:\n${answer || "(none)"}` : "Nothing has been asked yet in this scope.";

  /* one ask, and — when its answer cannot be read — one more, reminded of the exact shape (the visitor never sees the first slip) */
  const ask = async (nudge: string) => {
    const zai = await ZAI.create();
    const done = await Promise.race([
      zai.chat.completions.create({
        messages: [
          { role: "system", content: system },
          { role: "user", content: user + nudge },
        ],
        thinking: { type: "disabled" },
        max_tokens: 700,
        temperature: 0.6,
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 12_000)),
    ]);
    return done?.choices?.[0]?.message?.content ?? "";
  };
  try {
    let raw = await ask("");
    let tree = branchesFrom(looseObject(raw), question);
    if (!tree) {
      console.warn("[orb/branches] unreadable answer", JSON.stringify({ chars: raw.length, first: raw.trim().slice(0, 1), hasBranches: /"branches"/.test(raw) }));
      raw = await ask('\n\nAnswer with the JSON object only, exactly in the shape given: {"topic":"…","branches":[{"title":"…","steps":["…","…"]}]}');
      tree = branchesFrom(looseObject(raw), question);
    }
    if (!tree) return NextResponse.json({ tree: null, error: "The branches could not grow just now." }, { status: 502, headers: noStore });
    return NextResponse.json({ tree }, { headers: noStore });
  } catch (e) {
    console.error("[orb/branches] failed:", e instanceof Error ? e.message.slice(0, 160) : "unknown");
    return NextResponse.json({ tree: null, error: "The branches could not grow just now." }, { status: 502, headers: noStore });
  }
}

const metered = meterRoute("orb_branches", postImpl);
/* members only: decided before anything is metered (founder, 2026-12-14) */
export const POST = async (req: NextRequest) => (await branchesGate(req)) ?? metered(req);

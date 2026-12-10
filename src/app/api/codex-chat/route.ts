import { NextRequest, NextResponse } from "next/server";
import { openDoor } from "@/lib/server/open-door";
import { meterRoute } from "@/lib/server/meter";
import ZAI from "@/lib/zai-client";
import { classifyAiError, aiFailureMessage } from "@/lib/server/ai-errors";
import { LANGUAGE_NAMES } from "@/lib/server/akashic-record";
import {
  buildCivilizationPrompt,
  cleanMessage,
  sanitizeHistory,
  sanitizeRecord,
} from "@/lib/codex-chat-core";

/* SPEAK WITH A CIVILIZATION — the Codex's direct voice. It walks the
   founder's own metered door: the per-plan flood-gate, the usage
   witness (the provider and model that truly answered, tokens, cost
   estimate), the credit ledger (COST_CODEX_CHAT, deducted only while
   CREDITS_ENFORCED) and the founder's model allocation. The open-door
   per-address gate stays in front, so an anonymous flood is stopped
   before any provider is asked. The voice is built only from the
   record the Codex page itself holds (bounded and sanitized — see
   codex-chat-core.ts). */
export async function POST(req: NextRequest) {
  const limited = await openDoor(req, "codex-chat");
  if (limited) return limited;
  return metered(req);
}

const metered = meterRoute("codex_chat", async (req) => {
  try {
    const body = await req.json().catch(() => null);
    const record = sanitizeRecord(body?.record);
    const message = cleanMessage(body?.message);
    if (!record || !message) {
      return NextResponse.json({ error: "A record and a message are required." }, { status: 400 });
    }
    const history = sanitizeHistory(body?.history);
    const lang = typeof body?.language === "string" ? body.language : "en";
    const languageName = LANGUAGE_NAMES[lang] ?? "English";

    const zai = await ZAI.create();
    const completion = await zai.chat.completions.create({
      messages: [
        { role: "system", content: buildCivilizationPrompt(record, languageName) },
        ...history,
        { role: "user", content: message },
      ],
      thinking: { type: "disabled" },
      temperature: 0.75,
      max_tokens: 900,
    });
    const reply = (completion.choices?.[0]?.message?.content ?? "").trim();
    if (!reply) {
      return NextResponse.json(
        { error: aiFailureMessage("AI_BAD_RESPONSE"), code: "AI_BAD_RESPONSE" },
        { status: 502 }
      );
    }
    return NextResponse.json({ reply });
  } catch (err) {
    const failure = classifyAiError(err);
    console.error("[api/codex-chat]", failure.code, failure.upstreamStatus ?? "", err);
    return NextResponse.json(
      { error: aiFailureMessage(failure.code), code: failure.code },
      { status: 500 }
    );
  }
});

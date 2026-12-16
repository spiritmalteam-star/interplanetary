import { NextRequest, NextResponse } from "next/server";
import { answer, authenticate, channelOpen, cleanMessages } from "@/lib/server/me-api/core";
import { ME_MODEL } from "@/lib/me-api/pricing";
import { cleanTuning } from "@/lib/me-api/tuning";

/* ------------------------------------------------------------------ */
/*  POST /api/v1/chat/completions — M.E in the shape every AI SDK      */
/*  already speaks (OpenAI-compatible). Point an SDK's base URL at     */
/*  https://reflectme.space/api/v1, use a BridgeX key and the model    */
/*  "me-1". An optional `me` object tunes M.E for the program (tone,   */
/*  length, format, language, instructions); M.E's essence stays.     */
/*  `response_format: {type:"json_object"}` asks for JSON.            */
/*  `stream: true` is answered as server-sent events (the              */
/*  whole answer arrives as one chunk, then [DONE]).                    */
/*  Billing: the Gemini list rate × the API multiplier (1.8 by         */
/*  default), by real tokens; a failed answer costs nothing.           */
/* ------------------------------------------------------------------ */

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const err = (status: number, code: string, message: string) =>
  NextResponse.json({ error: { message, type: status === 402 ? "insufficient_quota" : status === 401 ? "invalid_request_error" : "api_error", code } }, { status });

export async function POST(req: NextRequest) {
  const closed = await channelOpen("api");
  if (closed) return err(closed.status, closed.code, closed.message);
  const auth = await authenticate(req);
  if (!auth.ok) return err(auth.status, auth.code, auth.message);

  const body = (await req.json().catch(() => null)) as {
    model?: unknown;
    messages?: unknown;
    max_tokens?: unknown;
    max_completion_tokens?: unknown;
    temperature?: unknown;
    stream?: unknown;
    me?: unknown;
    response_format?: { type?: unknown } | null;
  } | null;
  const messages = cleanMessages(body?.messages);
  if (!messages.length) return err(400, "invalid_request", '"messages" must be a non-empty array of { role, content }.');
  const maxTokens = Number(body?.max_completion_tokens ?? body?.max_tokens);
  const a = await answer(auth, "api", messages, {
    maxTokens: Number.isFinite(maxTokens) ? maxTokens : undefined,
    temperature: typeof body?.temperature === "number" ? body.temperature : undefined,
    operation: "me_chat_completions",
    tuning: { ...cleanTuning(body?.me), ...(body?.response_format?.type === "json_object" ? { format: "json" as const } : {}) },
  });
  if (!a.ok) return err(a.status, a.code, a.message);

  const id = `chatcmpl-me-${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
  const created = Math.floor(Date.now() / 1000);
  const usage = { prompt_tokens: a.inputTokens, completion_tokens: a.outputTokens, total_tokens: a.inputTokens + a.outputTokens, me_credits_charged: a.credits };

  if (body?.stream === true) {
    const enc = new TextEncoder();
    const chunk = (o: unknown) => enc.encode(`data: ${JSON.stringify(o)}\n\n`);
    const stream = new ReadableStream({
      start(c) {
        c.enqueue(chunk({ id, object: "chat.completion.chunk", created, model: ME_MODEL, choices: [{ index: 0, delta: { role: "assistant", content: a.text }, finish_reason: null }] }));
        c.enqueue(chunk({ id, object: "chat.completion.chunk", created, model: ME_MODEL, choices: [{ index: 0, delta: {}, finish_reason: a.finish }], usage }));
        c.enqueue(enc.encode("data: [DONE]\n\n"));
        c.close();
      },
    });
    return new Response(stream, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store" } });
  }

  return NextResponse.json({
    id,
    object: "chat.completion",
    created,
    model: ME_MODEL,
    choices: [{ index: 0, message: { role: "assistant", content: a.text }, finish_reason: a.finish }],
    usage,
  });
}

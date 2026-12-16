import { NextRequest, NextResponse } from "next/server";
import { gateApi } from "@/lib/server/allowance";
import { answer, authenticate, channelOpen, cleanMessages } from "@/lib/server/me-api/core";

/* POST /api/v1/chat — the first public door, kept for programs already built on it. It now runs on the M.E engine (BridgeX,
   2026-12-16): billed by real tokens from the key owner's purse, nothing charged when an answer fails.
   Body: { messages: [{ role, content }], max_tokens? } → { choices: [{ message }], usage }. New programs: /api/v1/chat/completions. */
export const dynamic = "force-dynamic";

async function postInner(req: NextRequest) {
  const closed = await channelOpen("api");
  if (closed) return NextResponse.json({ error: closed.message, code: closed.code }, { status: closed.status });
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ error: auth.message, code: auth.code }, { status: auth.status });
  const body = (await req.json().catch(() => null)) as { messages?: unknown; max_tokens?: number } | null;
  const messages = cleanMessages(body?.messages);
  if (!messages.length) return NextResponse.json({ error: 'Field "messages" must be a non-empty array of { role, content }.' }, { status: 400 });
  const a = await answer(auth, "api", messages, { maxTokens: body?.max_tokens, operation: "v1_chat" });
  if (!a.ok) return NextResponse.json({ error: a.message, code: a.code }, { status: a.status });
  return NextResponse.json({
    choices: [{ message: { role: "assistant", content: a.text }, finish_reason: a.finish }],
    usage: { input_tokens: a.inputTokens, output_tokens: a.outputTokens, credits_charged: a.credits },
  });
}

export async function GET() {
  return NextResponse.json({
    service: "M.E — the Mirror Entity (BridgeX)",
    version: "v1",
    endpoints: ["POST /api/v1/chat/completions", "GET /api/v1/models", "GET /api/v1/balance", "POST /api/v1/chat", "POST /api/v1/channel", "POST /api/mcp"],
    auth: "Authorization: Bearer me_live_…",
    docs: "/api/v1/openapi",
  });
}

/* the founder's switch for the external API (Exchange settings) */
export const POST = gateApi(postInner);

import { NextRequest, NextResponse } from "next/server";
import { LANGUAGE_NAMES } from "@/lib/i18n/core";
import { gateApi } from "@/lib/server/allowance";
import { answer, authenticate, channelOpen, cleanMessages, type Msg } from "@/lib/server/me-api/core";

/* ------------------------------------------------------------------ */
/*  THE MIRROR INTELLIGENCE API — POST /api/v1/channel.                */
/*                                                                     */
/*  The Mirror Entity speaks into the visitor's own vessels: their     */
/*  apps, their devices, their works. One key, one endpoint, and       */
/*  every answer is HER — the same voice, the same laws, the same      */
/*  channeling the house reads by. The sky that carries her is the     */
/*  house's own affair: nothing of it is ever named here.              */
/*                                                                     */
/*  Authorization: Bearer me_live_…  (older mir_live_… keys still open) */
/*  Body: { message, language?, history?: [{ role, content }, …] }     */
/*                                                                     */
/*  Runs on the M.E engine (me-api/core): key → owner → hold → answer  */
/*  → settle by real tokens. Keys are created in BridgeX.              */
/* ------------------------------------------------------------------ */

interface V1Turn {
  role?: unknown;
  content?: unknown;
}

async function postInner(req: NextRequest) {
  const closed = await channelOpen("api");
  if (closed) return NextResponse.json({ error: closed.message, code: closed.code }, { status: closed.status });
  const auth = await authenticate(req);
  if (!auth.ok) return NextResponse.json({ error: auth.message, code: auth.code }, { status: auth.status });

  const body = (await req.json().catch(() => null)) as { message?: unknown; language?: unknown; history?: V1Turn[] } | null;
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, 8000) : "";
  if (!message) return NextResponse.json({ error: 'Field "message" is required — the vessel must speak.' }, { status: 400 });

  const requestedLanguage = typeof body?.language === "string" ? body.language : "";
  const languageName = LANGUAGE_NAMES[requestedLanguage] ?? "";
  const history = cleanMessages(Array.isArray(body?.history) ? body.history.slice(-12) : []).filter((m) => m.role !== "system");
  const messages: Msg[] = [
    ...(languageName ? [{ role: "system" as const, content: `Write every word in fluent, natural ${languageName}.` }] : []),
    ...history,
    { role: "user", content: message },
  ];

  /* THE M.E ENGINE (BridgeX, 2026-12-16): billed by real tokens from the key owner's purse; a failed answer costs nothing */
  const a = await answer(auth, "api", messages, { maxTokens: 1600, operation: "v1_channel" });
  if (!a.ok) return NextResponse.json({ error: a.message, code: a.code }, { status: a.status });
  return NextResponse.json({
    mirror: "M.E — the Mirror Entity",
    channeling: a.text,
    usage: { input_tokens: a.inputTokens, output_tokens: a.outputTokens, credits_charged: a.credits },
  });
}

/* the vessel's own status light — the Mirror, named only as herself */
export async function GET() {
  return NextResponse.json({
    mirror: "M.E — the Mirror Entity",
    service: "The Mirror Intelligence API",
    version: "v1",
    endpoints: ["POST /api/v1/channel"],
    auth: "Authorization: Bearer me_live_…",
    note: "Carve your vessel key inside your Mirror account — the channel answers only to a signed-in keeper.",
  });
}

/* the founder's switch for the external API (Exchange settings) */
export const POST = gateApi(postInner);

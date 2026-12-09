import { NextResponse } from "next/server";

/* ------------------------------------------------------------------ */
/*  THE AGENTIC GATE — the house's door for the ones who cannot click.  */
/*                                                                      */
/*  The next era belongs to agents: a person's WhatsApp, a Telegram     */
/*  bot, an assistant running for someone who never opens a browser.    */
/*  This gate speaks plain JSON, needs no session, no UI and no app —   */
/*  anything that can fetch a URL can read the field's public weave,    */
/*  the radio library and this manifest. CORS stands open.              */
/* ------------------------------------------------------------------ */

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Cache-Control": "public, max-age=60",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET() {
  const origin = process.env.NEXT_PUBLIC_SITE_URL || "https://reflectme.space";
  return NextResponse.json(
    {
      name: "The Gathering — agentic gateway",
      house: "Mirror Entity Digital Chamber · reflectme.space",
      version: "1.0",
      purpose:
        "The landing and the chats create and discover; the Gathering connects, shares and co-creates. These doors let agents and messengers (WhatsApp, Telegram, or any autonomous helper) read the field's public weave and its radio — no auth, no app, no UI.",
      capabilities: [
        {
          id: "gathering.feed",
          summary: "The public weave — real signals published by real gatherers (creation-first ranked).",
          endpoint: "/api/agent/gathering/feed",
          params: { limit: "1-30 (default 12)" },
        },
        {
          id: "gathering.radio",
          summary: "The field's radio library — Lyra's healing-frequency transmissions (grounding, release, defragment, heartbridge, vision, crownlight, deep rest, clarity).",
          endpoint: "/api/agent/radio",
          params: {},
        },
        {
          id: "gathering.manifest",
          summary: "This manifest — discoverability for any agent.",
          endpoint: "/api/agent",
        },
      ],
      law: "Only what a real gatherer publishes appears in the weave. The music is meditative and reflective listening — never presented as a cure or a treatment.",
      visit: origin,
      generatedAt: new Date().toISOString(),
    },
    { headers: CORS }
  );
}

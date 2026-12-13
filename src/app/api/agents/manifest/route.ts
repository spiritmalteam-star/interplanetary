import { NextResponse } from "next/server";

/* ------------------------------------------------------------------ */
/*  GET /api/agents/manifest — the house's open hand.                  */
/*                                                                     */
/*  How an outside helper (a WhatsApp servant, a Telegram bridge, a    */
/*  personal agent) discovers what the house offers without a browser. */
/*  The new house (2026-12-13) is the central Mirror alone; the old    */
/*  Gathering's doors are gone.                                        */
/*                                                                     */
/*  AUTH — a visitor's passage cookie, or a `mir_live_…` API key as    */
/*  `Authorization: Bearer mir_live_…` (forged in the profile room).   */
/* ------------------------------------------------------------------ */

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Cache-Control": "public, max-age=300",
};

export async function GET() {
  return NextResponse.json(
    {
      name: "ReflectMe — the Mirror Entity",
      essence: "One Mirror: a visitor speaks, the Mirror Entity reflects, and its scopes open deeper ways of looking.",
      forAgents:
        "Serve the human, not the screen: bring them what they need to know at that moment, with their own key.",
      version: "2.0.0",
      auth: {
        visitorCookie: "The passage cookie a browser session holds.",
        apiKey: "Authorization: Bearer mir_live_… — forged in the profile room; acts as the human it belongs to.",
      },
      doors: {
        read: {
          "POST /api/v1/chat": "A full conversation with the Mirror Entity (API key required).",
        },
        write: {},
      },
    },
    { headers: CORS }
  );
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

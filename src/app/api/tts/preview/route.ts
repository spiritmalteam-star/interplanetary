import { spendingAs } from "@/lib/server/spend/context";
import { NextRequest, NextResponse } from "next/server";
import { isVoiceId, voiceMeta, type VoiceId } from "@/lib/i18n/core";
import { rateLimitShared, requestIp } from "@/lib/server/rate-limit";
import { speakWithHouse } from "@/lib/server/house-voice";
import { speakWithGoogle, speakWithOpenAI } from "@/lib/server/voice-engines";

/* GET /api/tts/preview?voice=nova — HEAR A VOICE BEFORE CHOOSING IT (founder, 2026-12-13).
   Free, because the words are fixed: one short line per voice, spoken once per server and kept, so it can never be used to read
   anything else. Limited per visitor through the shared gate. Never metered, never stored. */
export const dynamic = "force-dynamic";

const LINE = "Hello. I am the voice of the Mirror. This is how I will speak to you.";
const kept = new Map<VoiceId, Buffer>();

export async function GET(req: NextRequest) {
  spendingAs("tts_preview");
  const v = req.nextUrl.searchParams.get("voice");
  if (!isVoiceId(v)) return NextResponse.json({ error: "Choose a voice." }, { status: 400 });
  const gate = await rateLimitShared(`tts-preview:${requestIp(req)}`, { limit: 30, windowMs: 60 * 60 * 1000 });
  if (!gate.ok) return NextResponse.json({ error: "One moment." }, { status: 429, headers: { "Retry-After": String(gate.retryAfterSec) } });
  let wav = kept.get(v);
  if (!wav) {
    const own = await speakWithHouse(LINE, 1, undefined, v);
    let said = own ? { buffer: own } : await speakWithGoogle(LINE, 1, undefined, v);
    if (!said || said.buffer.length === 0) said = await speakWithOpenAI(LINE, 1, v); // a resting engine answers empty, not null
    if (!said || said.buffer.length === 0) return NextResponse.json({ error: "This voice is resting. Try again soon." }, { status: 503 });
    wav = said.buffer;
    kept.set(v, wav);
  }
  return new NextResponse(new Uint8Array(wav), { status: 200, headers: { "Content-Type": "audio/wav", "Cache-Control": "public, max-age=86400", "X-Voice": voiceMeta(v).name } });
}

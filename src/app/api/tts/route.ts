import { NextRequest, NextResponse } from "next/server";
import ZAI from "@/lib/zai-client";
import { voiceEngine, isVoiceId, type VoiceId } from "@/lib/i18n/core";
import { meterRoute, type MeterContext } from "@/lib/server/meter";
import { costOf } from "@/lib/server/costs";
import { buildWav, chunkText, MAX_CHUNKS, readWav, speakWithGoogle, speakWithOpenAI, type WavMeta } from "@/lib/server/voice-engines";
import { speakWithHouse } from "@/lib/server/house-voice";
import { spokenLanguage } from "@/lib/server/house-voice-core";

/* ------------------------------------------------------------------ */
/*  POST /api/tts — documentary-grade narration for transmissions.     */
/*  The SDK synthesizes at most 1024 chars per call and emits WAV, so  */
/*  text is split into sentence-bounded chunks and the per-chunk WAV   */
/*  files are merged into one canonical PCM WAV before responding.     */
/*                                                                     */
/*  THE GOOGLE VOICE — engine "google" asks the sky's own Gemini TTS   */
/*  (gemini-2.5-flash-preview-tts) for a CALM, INTELLIGENT MALE voice  */
/*  (Charon): the direct call's first reader when GEMINI_API_KEY is    */
/*  placed. One round trip, one voice, zero falling back — and the     */
/*  house voice (xiaochen) stands behind it when the key is absent or  */
/*  the sky refuses.                                                    */
/*                                                                     */
/*  THE OPENAI VOICE — engine "openai" (the live call's own ask) reads  */
/*  through OpenAI's speech door (gpt-4o-mini-tts, voice Onyx). THE     */
/*  LAW: OpenAI speaks ONLY here — the call's spoken voice — never the  */
/*  house's words, never the images, never the music. When the key is   */
/*  absent or the sky refuses, the Google voice stands behind it.       */
/* ------------------------------------------------------------------ */


/* ---- route -------------------------------------------------------- */

export const POST = meterRoute("tts", postImpl);

/** languages Google reads first (founder, 2026-12-29) */
const GOOGLE_FIRST = new Set(["sq"]);

const houseSound = (own: Buffer) =>
  new NextResponse(new Uint8Array(own), {
    status: 200,
    headers: { "Content-Type": "audio/wav", "Content-Length": own.length.toString(), "Cache-Control": "no-store", "X-Voice-Engine": "house" },
  });

/** one call of the voice line used to carry up to this much; a piece of an answer costs its share of it, so many small pieces cost no more than one long one */
const FULL_PIECE = 1700;

async function postImpl(req: NextRequest, ctx?: MeterContext): Promise<NextResponse> {
  try {
    const body = await req.json().catch(() => null);
    const text: unknown = body?.text;
    const voice: VoiceId = isVoiceId(body?.voice) ? body.voice : "aurora";
    /* THE VISITOR'S OWN VOICE (founder, 2026-12-13): a voice chosen in Settings is spoken by its matched voice in every engine */
    const chosen: VoiceId | undefined = body?.chosen === true && isVoiceId(body?.voice) ? body.voice : undefined;
    const rawPace: number = typeof body?.pace === "number" ? body.pace : 0.95;
    const speed = Math.min(2, Math.max(0.5, rawPace));
    /* THE CALL'S OWN VOICE — the live call asks for the OpenAI voice
       first (engine "openai" — the keeper's law: OpenAI reads calls
       and nothing else), the sky's own calm reader (engine "google"
       or the older `calm` flag) behind it, and the house voice when
       both sky voices rest — the browser stands in behind them all. */
    const wantsOpenAI = body?.engine === "openai";
    const wantsGoogle = body?.engine === "google" || body?.calm === true;

    /* a book is told, not recited (lib/server/story-reading) */
    const story = body?.story === true;
    const spokenIn = typeof body?.lang === "string" && /^[a-z]{2}$/.test(body.lang) ? body.lang : undefined;

    if (typeof text !== "string" || !text.trim()) {
      return NextResponse.json(
        { error: "Nothing was given to narrate." },
        { status: 400 }
      );
    }

    if (body?.piece === true && text.length < FULL_PIECE) {
      const full = costOf("tts");
      ctx?.chargeExtra(Math.max(1, Math.round((full * text.length) / FULL_PIECE)) - full, "a piece of an answer");
    }

    /* THE HOUSE'S OWN VOICES (founder, 2026-12-29) — asked first by every reader; the older voices stand behind them */
    if (wantsOpenAI || wantsGoogle || text.length <= 2400) {
      const persona = body?.persona === "healx" || body?.persona === "hyperx" || body?.persona === "akashic" || body?.persona === "mirror" ? body.persona : undefined;
      const own = await speakWithHouse(text, speed, persona, chosen ?? (voice === "reader" ? "reader" : undefined), { spokenIn, story });
      if (own) return houseSound(own);
    }

    if (wantsOpenAI || wantsGoogle) {
      const spoken = text.replace(/\s+/g, " ").trim().slice(0, 2400);
      const sky = wantsOpenAI
        ? await speakWithOpenAI(spoken, speed, chosen)
        : await speakWithGoogle(spoken, speed, body?.persona === "healx" || body?.persona === "hyperx" || body?.persona === "akashic" ? body.persona : body?.persona === "mirror" ? "mirror" : undefined, body?.persona === "healx" || body?.persona === "hyperx" || body?.persona === "akashic" ? undefined : chosen, story);
      if (sky && sky.buffer.length > 0) {
        return new NextResponse(new Uint8Array(sky.buffer), {
          status: 200,
          headers: {
            "Content-Type": "audio/wav",
            "Content-Length": sky.buffer.length.toString(),
            "Cache-Control": "no-store",
            "X-Voice-Engine": wantsOpenAI ? "openai" : "google",
          },
        });
      }
      /* the call's OpenAI voice rests — the Google voice reads instead */
      let fallbackError: string | undefined;
      if (wantsOpenAI) {
        const google = await speakWithGoogle(spoken, speed, undefined, chosen, story);
        if (google && google.buffer.length > 0) {
          return new NextResponse(new Uint8Array(google.buffer), {
            status: 200,
            headers: {
              "Content-Type": "audio/wav",
              "Content-Length": google.buffer.length.toString(),
              "Cache-Control": "no-store",
              "X-Voice-Engine": "google",
            },
          });
        }
        fallbackError = google?.error;
      }
      /* Google could not read it: Albanian, which waits for Google, is read by the house after all */
      if (GOOGLE_FIRST.has(spokenLanguage(spoken, !spokenIn) ?? spokenIn ?? "")) {
        const own = await speakWithHouse(text, speed, undefined, chosen, { spokenIn, googleFailed: true, story });
        if (own) return houseSound(own);
      }
      const anyError = sky?.error ?? fallbackError;
      const status = anyError ? 502 : 501;
      return NextResponse.json(
        {
          error: "The sky voice is quiet — the house voice reads instead.",
          code: anyError ? "sky_voice_failed" : "no_sky_key",
          detail: anyError,
        },
        { status }
      );
    }

    const allChunks = chunkText(text);
    const originalChars = text.replace(/\s+/g, " ").trim().length;
    const chunks = allChunks.slice(0, MAX_CHUNKS);
    const truncated = allChunks.length > MAX_CHUNKS;
    if (chunks.length === 0) {
      return NextResponse.json(
        { error: "Nothing was given to narrate." },
        { status: 400 }
      );
    }
    if (truncated) {
      /* the silent truncation is over — the client is told, and the
         laboratory log carries the weight of every dropped word */
      console.warn(
        `[tts] truncation: ${allChunks.length} chunks → ${MAX_CHUNKS} ` +
          `(${originalChars} chars requested, voice ends early)`
      );
    }

    const respondWav = (
      buffer: Buffer,
      extraHeaders: Record<string, string> = {}
    ) => {
      const headers: Record<string, string> = {
        "Content-Type": "audio/wav",
        "Content-Length": buffer.length.toString(),
        "Cache-Control": "no-store",
        ...extraHeaders,
      };
      if (truncated) headers["X-Voice-Truncated"] = String(originalChars);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers,
      });
    };

    const zai = await ZAI.create();
    /* a chosen voice speaks as itself; otherwise every register keeps the house voice it always had (the books' Reader stays the Reader) */
    const engineVoice = chosen ? voiceEngine(chosen) : voiceEngine(voice === "reader" ? "reader" : "aurora");
    let mergeMeta: WavMeta | null = null;
    const pcmParts: Buffer[] = [];

    for (const chunk of chunks) {
      const response = await zai.audio.tts.create({
        input: chunk,
        voice: engineVoice,
        speed,
        response_format: "wav",
        stream: false,
      });
      const arrayBuffer = await response.arrayBuffer();
      const parsed = readWav(Buffer.from(new Uint8Array(arrayBuffer)));
      if (parsed) {
        mergeMeta = mergeMeta ?? parsed.meta;
        pcmParts.push(parsed.pcm);
      }
    }

    if (!mergeMeta || pcmParts.length === 0) {
      return NextResponse.json(
        {
          error: "The voice field is momentarily quiet.",
          detail:
            "the synthesis returned audio that could not be shaped into a voice",
        },
        { status: 502 }
      );
    }

    const buffer = buildWav(mergeMeta, Buffer.concat(pcmParts));

    return respondWav(buffer);
  } catch (err) {
    console.error("[tts] failed:", err);
    /* upstream voices (4xx/5xx from the sky, unparseable audio) ride
       502 — a bad gate, not a broken house; the poetic line carries a
       `detail` that names the true cause for the keeper of the keys. */
    const detail =
      err instanceof Error ? err.message.slice(0, 1200) : undefined;
    const upstream = detail ? /\b[45]\d\d\b|Z\.ai|sky|voice/.test(detail) : false;
    return NextResponse.json(
      {
        error: "The voice field is momentarily quiet. Rest, then listen again.",
        detail,
      },
      { status: upstream ? 502 : 500 }
    );
  }
}

/* the long weavings need room in the cloud sky */
export const maxDuration = 300;

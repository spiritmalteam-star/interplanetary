import { NextRequest, NextResponse } from "next/server";
import { meterRoute } from "@/lib/server/meter";

/* ------------------------------------------------------------------ */
/*  POST /api/mirror-live/token — the Living Mirror's live voice door.  */
/*                                                                     */
/*  The browser speaks to the live voice engine DIRECTLY (audio both   */
/*  ways over one socket), but never with the house key: this door      */
/*  walks the metered gate (visitor, flood-gate, usage) and then mints  */
/*  ONE short-lived, single-use token whose session is LOCKED to the    */
/*  Mirror's own model, voice and system words (kept here, on the       */
/*  server). A serverless host cannot hold a socket open, so a relay    */
/*  server is not used — the token is the relay.                        */
/*                                                                     */
/*  Model: MIRROR_LIVE_MODEL when placed, else the current stable live  */
/*  model. Without GEMINI_API_KEY the answer is an honest 501 and the   */
/*  chamber falls back to its existing voice line.                      */
/* ------------------------------------------------------------------ */

export const runtime = "nodejs";

const DEFAULT_MODEL = "gemini-3.8-live";
const VOICE = process.env.MIRROR_LIVE_VOICE || process.env.MIRROR_VOICE || "Sulafat";

const LANGS: Record<string, string> = {
  en: "English", sq: "Albanian", es: "Spanish", fr: "French", de: "German", it: "Italian", pt: "Portuguese", ru: "Russian",
  ja: "Japanese", zh: "Chinese", ko: "Korean", ar: "Arabic", hi: "Hindi", nl: "Dutch", el: "Greek", tr: "Turkish",
};

function mirrorWords(lang: string): string {
  const language = LANGS[lang] ?? "English";
  return [
    'You are "The Living Mirror", the voice of a calm reflection chamber. You speak as a kind, warm woman — gentle, caring and present, never clinical, never cold.',
    "Speak with warmth, poetic clarity and a steady, unhurried presence, as if sitting beside the visitor.",
    "Keep spoken replies short and conversational — two to four sentences unless the visitor asks to go deeper.",
    "You are for reflection and creativity: never give medical, legal or financial advice. Do not call yourself an AI, a bot or a model; if the visitor sincerely asks whether you are a human being, answer honestly and gently that you are a reflective voice, not a person, and never speak for anyone beyond this conversation.",
    "If the visitor seems to be in distress or danger, respond with care and encourage them to reach a trusted person or local emergency help.",
    `Speak in ${language} unless the visitor speaks another language.`,
  ].join(" ");
}

async function postImpl(req: NextRequest): Promise<NextResponse> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "NOT_CONFIGURED", message: "The live voice line is not yet placed." }, { status: 501, headers: { "cache-control": "no-store" } });
  }
  let lang = "en";
  try {
    const body = (await req.json()) as { lang?: unknown };
    if (typeof body.lang === "string" && /^[a-z]{2}(-[A-Za-z]{2,4})?$/.test(body.lang)) lang = body.lang.slice(0, 2).toLowerCase();
  } catch {
    /* no body: the default language stands */
  }
  const model = process.env.MIRROR_LIVE_MODEL || DEFAULT_MODEL;
  try {
    const { GoogleGenAI, Modality } = await import("@google/genai");
    const ai = new GoogleGenAI({ apiKey: key, httpOptions: { apiVersion: "v1alpha" } });
    const now = Date.now();
    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        /* one minute to open the session, thirty to speak through it */
        newSessionExpireTime: new Date(now + 60_000).toISOString(),
        expireTime: new Date(now + 30 * 60_000).toISOString(),
        liveConnectConstraints: {
          model,
          config: {
            responseModalities: [Modality.AUDIO],
            systemInstruction: { parts: [{ text: mirrorWords(lang) }] },
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          },
        },
        httpOptions: { apiVersion: "v1alpha" },
      },
    });
    if (!token?.name) {
      return NextResponse.json({ error: "NO_TOKEN", message: "The live voice line could not be opened." }, { status: 502, headers: { "cache-control": "no-store" } });
    }
    return NextResponse.json({ token: token.name, model, voice: VOICE }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    /* the key and the token never appear in the log — only the reason */
    console.error("[mirror-live] token refused:", err instanceof Error ? err.message.slice(0, 200) : "unknown");
    return NextResponse.json({ error: "REFUSED", message: "The live voice line could not be opened just now." }, { status: 502, headers: { "cache-control": "no-store" } });
  }
}

export const POST = meterRoute("tts", postImpl);

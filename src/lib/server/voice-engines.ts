/* THE VOICES' SHARED MACHINERY — chunking, WAV shaping and the two sky voices (OpenAI, Google), used by /api/tts and the free
   voice preview. A voice the visitor CHOSE in Settings (`chosen`) is spoken by its own matched voice in every engine; without one,
   each door keeps its house default. */
import { openaiTtsConfig } from "@/lib/zai-client";
import { googleTtsPart } from "@/lib/tts-prompt";
import { googleSound } from "@/lib/server/wav";
import { voiceMeta, type VoiceId } from "@/lib/i18n/core";
import { spend } from "@/lib/server/spend/guard";
import { SOUND_TOKENS_PER_SECOND, speechSecondsAtMost, tokensAtMost } from "@/lib/server/spend/prices";

/** seconds of sound in a plain 16-bit WAV: bytes a second stand at byte 28 */
const wavSeconds = (b: Buffer): number => Math.max(0, b.length - 44) / (b.readUInt32LE(28) || 48_000);

const MAX_CHUNK = 900;
export const MAX_CHUNKS = 14;

export function chunkText(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= MAX_CHUNK) return [clean];

  // Sentence-bounded greedy packing.
  const sentences = clean.match(/[^.!?…]+[.!?…]+["'”’)\]]*\s*/g) ?? [clean];
  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    if (sentence.length > MAX_CHUNK) {
      // Extremely long sentence — hard split on word boundaries.
      if (current) {
        chunks.push(current.trim());
        current = "";
      }
      let rest = sentence;
      while (rest.length > MAX_CHUNK) {
        let cut = rest.lastIndexOf(" ", MAX_CHUNK);
        if (cut < MAX_CHUNK * 0.6) cut = MAX_CHUNK;
        chunks.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut);
      }
      current = rest;
      continue;
    }
    if ((current + sentence).length > MAX_CHUNK) {
      if (current) chunks.push(current.trim());
      current = sentence;
    } else {
      current += sentence;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

/* ---- WAV utilities live in ./wav (pure, unit-tested) ---- */
export { buildWav, readWav, type WavMeta } from "@/lib/server/wav";

/* ---------------- the OpenAI voice (the call's own TTS) ------------- */

/* OpenAI's speech door returns a complete WAV file — the bytes travel
   home as they arrived. THE LADDER OF VOICES — the configured model
   sings first (gpt-4o-mini-tts), the classic tts-1 behind it: a
   renamed or resting engine never silences the call. Onyx — the deep,
   calm, intelligent male register of the OpenAI choir: the call's own
   voice, per the keeper's law (OpenAI reads calls and nothing else). */
const OPENAI_TTS_MODELS = [
  process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts",
  "tts-1",
].filter((m, i, all) => Boolean(m) && all.indexOf(m) === i);
const OPENAI_TTS_VOICE = process.env.OPENAI_TTS_VOICE || "onyx";
const OPENAI_TTS_INSTRUCTIONS =
  "Voice: calm, measured, deeply intelligent male — warm and unhurried, like a wise presence on a quiet line.";

export async function speakWithOpenAI(
  text: string,
  speed: number,
  chosen?: VoiceId
): Promise<{ buffer: Buffer; error?: string } | null> {
  const cfg = openaiTtsConfig();
  if (!cfg) return null;
  let lastError = "openai voice quiet";
  for (const model of OPENAI_TTS_MODELS) {
    try {
      const buffer = await spend({ kind: "tts", provider: "openai", model, most: { seconds: speechSecondsAtMost(text.length), chars: text.length } }, async () => {
      const res = await fetch(`${cfg.baseUrl}/audio/speech`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          input: text,
          voice: chosen ? voiceMeta(chosen).openai : OPENAI_TTS_VOICE,
          response_format: "wav",
          speed: Math.min(4, Math.max(0.25, speed)),
          /* the style instruction rides only on the models that know it */
          ...(model.startsWith("gpt-4o")
            ? { instructions: chosen ? `Voice: ${voiceMeta(chosen).style}` : OPENAI_TTS_INSTRUCTIONS }
            : {}),
        }),
        signal: AbortSignal.timeout(120_000),
      });
      if (!res.ok) {
        const detail = (await res.text()).slice(0, 300);
        throw Object.assign(new Error(`${res.status} ${detail}`), { status: res.status });
      }
      const sound = Buffer.from(await res.arrayBuffer());
      return { value: sound, units: { seconds: sound.length > 44 ? wavSeconds(sound) : 0, chars: text.length }, basis: "estimate" as const };
      });
      if (buffer.length < 100 || buffer.toString("ascii", 0, 4) !== "RIFF") {
        lastError = `${model}: the voice answered without sound`;
        continue;
      }
      return { buffer };
    } catch (err) {
      lastError = `${model}: ${
        err instanceof Error ? err.message.slice(0, 300) : "quiet"
      }`;
    }
  }
  return { buffer: Buffer.alloc(0), error: lastError };
}

/* ---------------- the Google voice (Gemini TTS) --------------------- */

/* Gemini TTS answers 16-bit mono 24 kHz sound — a whole WAV from the 3.8
   voices, bare PCM from the older ones; googleSound() keeps the sound
   alone. The STYLE lines below are delivery only (tone and pace): they
   travel beside the words, never among them, and never name age or
   gender — the voice's own name decides that. THE LADDER
   OF VOICES — the flash preview engine sings first, the pro preview
   behind it: a renamed or resting engine never silences the call, and
   GOOGLE_TTS_MODEL may pin either from the environment. */
const GOOGLE_TTS_MODELS = [
  process.env.GOOGLE_TTS_MODEL || "gemini-3.8-flash-tts",
  "gemini-2.5-flash-preview-tts",
  "gemini-2.5-pro-preview-tts",
].filter(Boolean);
/* Charon — the calm, firm, intelligent male register of the Google
   choir: the direct call's own voice. */
const GOOGLE_TTS_VOICE = process.env.GOOGLE_TTS_VOICE || "Charon";
const GOOGLE_TTS_STYLE =
  "calm, measured, warm and unhurried";

/* THE MIRROR'S OWN VOICE — a kind, warm woman (persona "mirror"); the house's calm reader stays the deep male voice for everything else. */
const MIRROR_TTS_VOICE = process.env.MIRROR_VOICE || "Sulafat";
/** added to the reader's own style when a book is read */
const STORY_STYLE = ", telling a story to someone close: slowly, with feeling that follows what happens, hushed in the quiet moments, alive in the dangerous ones, with real pauses";
const MIRROR_TTS_STYLE =
  "kind, warm and gentle, soft, caring and unhurried";

/* HEALX'S OWN VOICE (founder, 2026-12-19): always a woman — very kind, polite and soothing — the same voice as HealX's live line */
const HEALX_TTS_VOICE = process.env.HEALX_VOICE || "Achernar";
const HEALX_TTS_STYLE =
  "very kind and polite, soft, soothing and nurturing, slow and calm";

/* HYPERX'S READER — the researcher's clear, calm male voice (the same voice as HyperX's own line) */
const HYPERX_TTS_VOICE = process.env.HYPERX_VOICE || "Iapetus";
const HYPERX_TTS_STYLE =
  "clear, calm and precise, steady, with natural pauses between ideas";

/* THE AKASHIC GUARDIAN'S VOICE (founder, 2026-12-20: "another voice at Akashic, an old man") — gravelly, slow and wise */
const AKASHIC_TTS_VOICE = process.env.AKASHIC_VOICE || "Algenib";
const AKASHIC_TTS_STYLE =
  "deep and slightly gravelly, slow and unhurried, warm and kind, with long thoughtful pauses";

export async function speakWithGoogle(
  text: string,
  speed: number,
  persona?: "mirror" | "healx" | "hyperx" | "akashic",
  chosen?: VoiceId,
  story = false
): Promise<{ buffer: Buffer; error?: string } | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const { GoogleGenAI } = await import("@google/genai");
  const client = new GoogleGenAI({ apiKey: key });
  let lastError = "google voice quiet";
  for (const model of GOOGLE_TTS_MODELS) {
    try {
      const response = await spend({ kind: "tts", provider: "gemini", model, most: { in: tokensAtMost(text) + 200, out: speechSecondsAtMost(text.length) * SOUND_TOKENS_PER_SECOND } }, async () => {
      const value = await client.models.generateContent({
        model,
        contents: [{ parts: [googleTtsPart(model, persona === "healx" ? HEALX_TTS_STYLE : persona === "hyperx" ? HYPERX_TTS_STYLE : persona === "akashic" ? AKASHIC_TTS_STYLE : chosen ? voiceMeta(chosen).style + (story ? STORY_STYLE : "") : persona === "mirror" ? MIRROR_TTS_STYLE : GOOGLE_TTS_STYLE, text)] }],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: persona === "healx" ? HEALX_TTS_VOICE : persona === "hyperx" ? HYPERX_TTS_VOICE : persona === "akashic" ? AKASHIC_TTS_VOICE : chosen ? voiceMeta(chosen).google : persona === "mirror" ? MIRROR_TTS_VOICE : GOOGLE_TTS_VOICE },
            },
          },
        },
      });
      const u = value.usageMetadata;
      const said = typeof u?.candidatesTokenCount === "number";
      const letters = (value.candidates?.[0]?.content?.parts ?? []).find((p) => p.inlineData?.data)?.inlineData?.data?.length ?? 0;
      /* without its own count: 24,000 samples a second, two bytes each, a third longer as base64 */
      return { value, units: { in: u?.promptTokenCount ?? tokensAtMost(text), out: said ? u!.candidatesTokenCount! : Math.ceil((letters * 0.75) / 48_000) * SOUND_TOKENS_PER_SECOND }, basis: said ? ("reported" as const) : ("estimate" as const) };
      });
      const b64 = (response.candidates?.[0]?.content?.parts ?? []).find((p) => p.inlineData?.data)?.inlineData?.data;
      if (!b64) {
        lastError = `${model}: the voice answered without sound`;
        continue;
      }
      const wav = googleSound(Buffer.from(b64, "base64"));
      if (!wav) {
        lastError = `${model}: the voice answered empty`;
        continue;
      }
      /* the pace rides when the sky's own tempo needs the house's hand */
      void speed;
      return { buffer: wav };
    } catch (err) {
      lastError = `${model}: ${
        err instanceof Error ? err.message.slice(0, 300) : "quiet"
      }`;
    }
  }
  return { buffer: Buffer.alloc(0), error: lastError };
}

/* THE VOICES' SHARED MACHINERY — chunking, WAV shaping and the two sky voices (OpenAI, Google), used by /api/tts and the free
   voice preview. A voice the visitor CHOSE in Settings (`chosen`) is spoken by its own matched voice in every engine; without one,
   each door keeps its house default. */
import { openaiTtsConfig } from "@/lib/zai-client";
import { googleTtsPrompt } from "@/lib/tts-prompt";
import { voiceMeta, type VoiceId } from "@/lib/i18n/core";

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

/* ---- WAV utilities ------------------------------------------------ */

export interface WavMeta {
  audioFormat: number;
  numChannels: number;
  sampleRate: number;
  bitsPerSample: number;
}

export function readWav(buffer: Buffer): { meta: WavMeta; pcm: Buffer } | null {
  if (buffer.length < 44 || buffer.toString("ascii", 0, 4) !== "RIFF") return null;
  if (buffer.toString("ascii", 8, 12) !== "WAVE") return null;

  let offset = 12;
  let meta: WavMeta | null = null;
  const pcmParts: Buffer[] = [];

  while (offset + 8 <= buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const body = buffer.subarray(offset + 8, Math.min(offset + 8 + size, buffer.length));

    if (id === "fmt " && body.length >= 16) {
      meta = {
        audioFormat: body.readUInt16LE(0),
        numChannels: body.readUInt16LE(2),
        sampleRate: body.readUInt32LE(4),
        bitsPerSample: body.readUInt16LE(14),
      };
    } else if (id === "data") {
      pcmParts.push(body);
    }
    offset += 8 + size + (size % 2); // chunks are word-aligned
  }

  if (!meta || pcmParts.length === 0) return null;
  return { meta, pcm: Buffer.concat(pcmParts) };
}

export function buildWav(meta: WavMeta, pcm: Buffer): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = (meta.sampleRate * meta.numChannels * meta.bitsPerSample) / 8;
  const blockAlign = (meta.numChannels * meta.bitsPerSample) / 8;

  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(meta.audioFormat === 3 ? 3 : 1, 20); // 1 = PCM, 3 = float
  header.writeUInt16LE(meta.numChannels, 22);
  header.writeUInt32LE(meta.sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(meta.bitsPerSample, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcm.length, 40);

  return Buffer.concat([header, pcm]);
}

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
        lastError = `${model}: ${res.status} ${detail}`;
        continue;
      }
      const buffer = Buffer.from(await res.arrayBuffer());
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

/* Gemini TTS speaks raw PCM (16-bit, mono, 24 kHz) — the canonical WAV
   header is dressed on top before the wire carries it home. THE LADDER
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
  "Speak in a calm, measured, deeply intelligent male voice — warm and unhurried, like a wise presence on a quiet line:";

/* THE MIRROR'S OWN VOICE — a kind, warm woman (persona "mirror"); the house's calm reader stays the deep male voice for everything else. */
const MIRROR_TTS_VOICE = process.env.MIRROR_VOICE || "Sulafat";
const MIRROR_TTS_STYLE =
  "Speak in a kind, warm, gentle woman's voice — soft, caring and unhurried, as if sitting beside the listener on a quiet evening:";

/* HEALX'S OWN VOICE (founder, 2026-12-19): always a woman — very kind, polite and soothing — the same voice as HealX's live line */
const HEALX_TTS_VOICE = process.env.HEALX_VOICE || "Achernar";
const HEALX_TTS_STYLE =
  "Speak in a very kind, polite and gentle woman's voice — soft, soothing and nurturing, slow and calm, like a caring healer holding a quiet, safe space:";

/* HYPERX'S READER — the researcher's clear, calm male voice (the same voice as HyperX's own line) */
const HYPERX_TTS_VOICE = process.env.HYPERX_VOICE || "Iapetus";
const HYPERX_TTS_STYLE =
  "Read in a clear, calm, intelligent man's voice — a researcher explaining a discovery to one curious listener, steady and precise, with natural pauses between ideas:";

/* THE AKASHIC GUARDIAN'S VOICE (founder, 2026-12-20: "another voice at Akashic, an old man") — gravelly, slow and wise */
const AKASHIC_TTS_VOICE = process.env.AKASHIC_VOICE || "Algenib";
const AKASHIC_TTS_STYLE =
  "Speak as a very old, wise man — a deep, slightly gravelly and weathered voice, slow and unhurried, warm and kind, with long thoughtful pauses, like an ancient keeper of records reading by candlelight:";

export async function speakWithGoogle(
  text: string,
  speed: number,
  persona?: "mirror" | "healx" | "hyperx" | "akashic",
  chosen?: VoiceId
): Promise<{ buffer: Buffer; error?: string } | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const { GoogleGenAI } = await import("@google/genai");
  const client = new GoogleGenAI({ apiKey: key });
  let lastError = "google voice quiet";
  for (const model of GOOGLE_TTS_MODELS) {
    try {
      const response = await client.models.generateContent({
        model,
        contents: [{ parts: [{ text: googleTtsPrompt(persona === "healx" ? HEALX_TTS_STYLE : persona === "hyperx" ? HYPERX_TTS_STYLE : persona === "akashic" ? AKASHIC_TTS_STYLE : chosen ? voiceMeta(chosen).style : persona === "mirror" ? MIRROR_TTS_STYLE : GOOGLE_TTS_STYLE, text) }] }],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: persona === "healx" ? HEALX_TTS_VOICE : persona === "hyperx" ? HYPERX_TTS_VOICE : persona === "akashic" ? AKASHIC_TTS_VOICE : chosen ? voiceMeta(chosen).google : persona === "mirror" ? MIRROR_TTS_VOICE : GOOGLE_TTS_VOICE },
            },
          },
        },
      });
      const b64 =
        (
          response.candidates?.[0]?.content?.parts?.[0] as
            | { inlineData?: { data?: string } }
            | undefined
        )?.inlineData?.data ?? null;
      if (!b64) {
        lastError = `${model}: the voice answered without sound`;
        continue;
      }
      const pcm = Buffer.from(b64, "base64");
      if (pcm.length === 0) {
        lastError = `${model}: the voice answered empty`;
        continue;
      }
      const meta = {
        audioFormat: 1,
        numChannels: 1,
        sampleRate: 24000,
        bitsPerSample: 16,
      };
      /* the pace rides when the sky's own tempo needs the house's hand */
      void speed;
      return { buffer: buildWav(meta, pcm) };
    } catch (err) {
      lastError = `${model}: ${
        err instanceof Error ? err.message.slice(0, 300) : "quiet"
      }`;
    }
  }
  return { buffer: Buffer.alloc(0), error: lastError };
}

/* ================================================================== */
/*  THE PROVIDER BRIDGE — one interface, three skies                   */
/*                                                                    */
/*  Every world speaks through `ZAI.create()` — inside the            */
/*  laboratory (this sandbox) that is the z-ai-web-dev-sdk atelier;   */
/*  when the laboratory travels to the cloud (Vercel) the very same   */
/*  interface is served by a cloud key, and the Z.ai sky is the       */
/*  preferred one — the same GLM brains that live here.               */
/*                                                                    */
/*  Provider selection:                                               */
/*    LLM_PROVIDER=zai-cloud → Z.ai's public API (api.z.ai, GLM)      */
/*    LLM_PROVIDER=zai       → the z-ai-web-dev-sdk atelier           */
/*    unset                  → on Vercel: Z.ai key when ZAI_API_KEY   */
/*                             exists; in the laboratory: the atelier */
/*                                                                    */
/*  THE WORDS' LAW (the founder's own decree) — every word this house */
/*  speaks or writes — chat, vision-chat, streaming — rides a Z.ai    */
/*  sky and no other: the integrated atelier here, the Z.ai cloud     */
/*  key there. Gemini is banished from the words entirely. Its only   */
/*  duties in the house are the ones it was born for: the paintings   */
/*  (image engines) and the music (Lyria) it serves through its own   */
/*  doors, outside this bridge.                                       */
/*                                                                    */
/*  The cloud skies speak exactly the shapes the routes already use:  */
/*  OpenAI-style messages (including multimodal image_url parts),     */
/*  max_tokens, and { choices: [{ message, finish_reason }] } replies.*/
/*  Z.ai's endpoint is OpenAI-compatible, so one class serves both.   */
/*                                                                    */
/*  Audio (tts/asr) sings ONLY on the Z.ai sky (CogTTS / GLM-ASR —     */
/*  the house voices xiaochen and tongtong are its own). The house     */
/*  voice is the one and only reader — no other choir stands behind.   */
/* ================================================================== */

import { CROWDED_WAITS_MS, isModelRungRefusal, steadyRungFor, rungForTry, spareRungFor, isResting, RUNG_REST_MS } from "@/lib/server/model-ladder";
import { noteServedModel, noteProviderUsage, currentAiOperation } from "@/lib/server/ai-trace";
import { tierForOperation, geminiReasoningEffort, isStrictCreativeOperation, CreativeModelUnavailableError, type ModelTier } from "@/lib/model-allocation";
import { firstWord } from "@/lib/server/first-word";
import { signalFrom } from "@/lib/server/house-signals-core";
import { openStreamWithFallback, type SkyRest } from "@/lib/sky-fallback";
import { parseProviderUsage, usageFromSseLine, type ParsedUsage } from "@/lib/server/usage-parse";
import { openSpend, spend, spendRules, type Gate } from "@/lib/server/spend/guard";
import { BUDGET_MARK, isSpendRefusal } from "@/lib/server/spend/policy";
import { messagesText, textUnitsAtMost, tokensAbout, type Units } from "@/lib/server/spend/prices";
import { weighStream } from "@/lib/server/spend/stream";

interface ChatParams {
  messages: any[];
  thinking?: unknown;
  max_tokens?: number;
  temperature?: number;
  /** the weight of the ask: "light" (live miniature, tiny replies) or
      "deep" (HyperX discoveries) pick the matching Gemini rung when one
      is configured; unset rides the standard rung. Never sent upstream. */
  tier?: ModelTier;
  /** pin this ask to the Z.ai sky (GLM) whatever the allocation says — HyperX's deep analysis (founder, 2026-12-19). Never sent upstream. */
  zai?: boolean;
  /** work behind the words (an answer's pictures): it never takes the visitors' first voice, and its refusal is not the Mirror's. Never sent upstream. */
  behind?: boolean;
  [key: string]: unknown;
}

interface ChatCompletion {
  /** the rung that actually served this completion — the OpenAI-shaped
      skies name themselves in the body; the witness carries it onward */
  model?: string;
  /** the provider-reported token usage, when it sends one */
  usage?: unknown;
  choices: {
    message?: { content?: string | null; role?: string };
    finish_reason?: string;
  }[];
}

interface ZAIClient {
  chat: {
    completions: {
      create(params: ChatParams): Promise<ChatCompletion>;
      /* the vision gift — one image seen (cloud path: the vision
         model sees the image through the same multimodal chat) */
      createVision(params: ChatParams): Promise<ChatCompletion>;
      /* THE STREAMING GIFT — the raw token stream (SSE) of one
         completion, returned as the live fetch Response. Optional:
         every sky that can stream offers it — the cloud skies
         natively, and the atelier sky through its own stream body
         (the SDK forwards stream:true and answers with the raw SSE
         stream). A sky without the gift keeps its silence and the
         routes fall back to the one-breath answer. */
      createStream?(params: ChatParams): Promise<Response>;
    };
  };
  audio: any;
}

/* ------------------------- the voice gift -------------------------- */

interface TTSParams {
  input: string;
  voice: string;
  speed?: number;
  response_format?: string;
  stream?: boolean;
  [key: string]: unknown;
}

interface ASRParams {
  file_base64: string;
  /** e.g. "audio/webm" — decides the extension of the uploaded file */
  mime?: string;
  [key: string]: unknown;
}

interface AudioEngine {
  tts: {
    create(params: TTSParams): Promise<{ arrayBuffer(): Promise<ArrayBuffer> }>;
  };
  asr: {
    create(params: ASRParams): Promise<{ text?: string }>;
  };
}

/* The voice model knobs — see zaiAudio(): unset by default (the
   SDK-contract paths let the sky serve its own default model). */

/** audio/webm → webm, audio/mpeg → mp3 … wav is the house default */
function audioExtension(mime?: string): string {
  const m = (mime ?? "").toLowerCase();
  if (m.includes("webm")) return "webm";
  if (m.includes("ogg")) return "ogg";
  if (m.includes("mpeg") || m.includes("mp3")) return "mp3";
  if (m.includes("mp4") || m.includes("m4a")) return "mp4";
  if (m.includes("flac")) return "flac";
  return "wav";
}

/* ------- the Z.ai voice (CogTTS / GLM-ASR) — the ONLY voice -------- */
/*  CONTRACT — verified against the z-ai-web-dev-sdk (the source of
    truth, it sings in the laboratory):
      tts → POST {base}/audio/tts   JSON {input, voice, speed,
            response_format, stream} — the model is the sky's OWN
            default (the SDK sends none); the answer is raw WAV bytes.
      asr → POST {base}/audio/asr   JSON {file_base64} — the answer is
            JSON {text}.
    The old OpenAI-style paths (/audio/speech, /audio/transcriptions)
    still exist on some skies, but only with explicit model codes —
    and the house codes (cogtts / glm-asr) are UNKNOWN there, which
    silenced the production voice (gateway error 1211). So: the SDK
    contract sings first; the OpenAI-compatible paths remain only as
    a stepped-down fallback for a sky that lacks the SDK paths.     */

const AUDIO_RETRY_DELAYS_MS = [800, 2000];

/* THE VOICE'S OWN SKY — the open.bigmodel.cn gateway (Zhipu's public
   platform) serves the SAME house voices (glm-tts: xiaochen / tongtong;
   glm-asr-2512 for the ear) behind its own key. The international sky
   (api.z.ai) has no TTS service at all, so in the cloud (Vercel) this
   door is the ONLY one the house voice can travel through. Its
   credential is carried in BIGMODEL_API_KEY — never in the code. */
function bigModelAudioConfig(): { apiKey: string; baseUrl: string } | null {
  const apiKey = process.env.BIGMODEL_API_KEY?.trim();
  if (!apiKey) return null;
  return {
    apiKey,
    baseUrl: (
      process.env.BIGMODEL_BASE_URL ?? "https://open.bigmodel.cn/api/paas/v4"
    ).replace(/\/$/, ""),
  };
}

/* a door of the audio ladder — one full request shape: where it
   points, how it authenticates, what it carries. The ladder walks
   the doors in order and the first that sings wins. */
interface AudioDoor {
  label: string;
  url: string;
  headers: Record<string, string>;
  body?: Record<string, unknown>;
  form?: () => Promise<Response>;
}

function zaiAudio(cfg: CloudConfig): AudioEngine {
  /* the knobs — unset by default; the SDK-contract paths need no
     model. Set ZAI_TTS_MODEL / ZAI_ASR_MODEL only when a sky demands
     an explicit code. */
  const ttsModel = process.env.ZAI_TTS_MODEL?.trim() || null;
  const asrModel = process.env.ZAI_ASR_MODEL?.trim() || null;
  /* the voice's own sky — its doors are walked right after the inner
     ones, before every public door that cannot sing */
  const bm = bigModelAudioConfig();
  const bmHeaders: Record<string, string> | null = bm
    ? { Authorization: `Bearer ${bm.apiKey}` }
    : null;

  const baseHeaders: Record<string, string> = {
    Authorization: `Bearer ${cfg.apiKey}`,
    "X-Z-AI-From": "Z", // the SDK marks every request this way
  };

  /* THE INNER SKY — the platform gateway the SDK itself sings
     through (internal-api.z.ai/v1). It serves the house voice
     (CogTTS) with NO model code — the SDK sends none — and it
     authenticates by X-Token, not by Bearer. The public sky
     (api.z.ai) has no TTS service at all (every model code answers
     1211 "Unknown Model", and the bare path demands a code with
     1214), so on the cloud the voice travels through this inner
     sky. Its credential is a session token carried in ZAI_TOKEN —
     never in the code. */
  const innerBase = (
    process.env.ZAI_INTERNAL_BASE_URL ?? "https://internal-api.z.ai/v1"
  ).replace(/\/$/, "");
  /* the inner doors, in preference order — they exist ONLY when a
     session token is carried in ZAI_TOKEN. The inner sky lives inside
     the platform's own perimeter (its very name resolves to private
     addresses), so no public cloud can reach it — the doors stay
     closed unless a token is explicitly given. */
  const innerTokens: string[] = [];
  if (process.env.ZAI_TOKEN?.trim()) innerTokens.push(process.env.ZAI_TOKEN.trim());

  function innerHeaders(token: string): Record<string, string> {
    /* exactly the SDK's shape — Bearer placeholder, X-Z-AI-From, and
       the real credential in X-Token */
    return {
      Authorization: "Bearer Z.ai",
      "X-Z-AI-From": "Z",
      "X-Token": token,
    };
  }

  function postDoor(door: AudioDoor): Promise<Response> {
    return fetch(door.url, {
      method: "POST",
      headers: { ...door.headers, "Content-Type": "application/json" },
      body: JSON.stringify(door.body),
      signal: AbortSignal.timeout(180_000),
    });
  }

  function runDoor(door: AudioDoor): Promise<Response> {
    return door.form ? door.form() : postDoor(door);
  }

  async function errorDetail(res: Response): Promise<string> {
    return (await res.text()).slice(0, 500);
  }

  /* Most skies answer the voice as raw WAV bytes; some wrap the same
     bytes as base64 inside JSON. Accept both, hand back bytes. */
  async function voiceBytes(res: Response): Promise<ArrayBuffer> {
    const ct = (res.headers.get("content-type") ?? "").toLowerCase();
    if (ct.includes("application/json")) {
      const data = (await res.json().catch(() => null)) as Record<string, any>;
      const inner = data?.data;
      const b64 =
        (Array.isArray(inner) ? inner[0]?.b64 ?? inner[0]?.audio : undefined) ??
        data?.audio ??
        data?.b64 ??
        data?.base64 ??
        (typeof data?.data === "string" ? data.data : undefined);
      if (typeof b64 === "string" && b64.length > 0) {
        const bytes = Buffer.from(b64.replace(/^data:[^,]*,/, ""), "base64");
        /* a true ArrayBuffer slice — the route reads it with Uint8Array */
        return bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength
        ) as ArrayBuffer;
      }
      throw new Error("the synthesis answered without audio bytes");
    }
    return res.arrayBuffer();
  }

  /* Every response body is read EXACTLY ONCE — either as voice bytes
     (ok) or as an error detail (not ok). The ladder tries each known
     door of the house sky in turn and gathers the true reasons, so a
     silent failure can never again mask its own cause. */
  async function ladderTts(
    candidates: AudioDoor[],
    input: string,
    voice: string,
    speed: number
  ): Promise<ArrayBuffer> {
    const errors: string[] = [];
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      /* a door that cannot be REACHED (a fallen wire, a gated sky)
         is walked past, not died upon: the ladder gathers its reason
         and continues to the next door */
      let res: Response;
      try {
        res =
          i === 0
            ? await withRetry(() => runDoor(c), AUDIO_RETRY_DELAYS_MS)
            : await runDoor(c);
      } catch (err) {
        errors.push(
          `Z.ai ${c.label} unreachable: ${
            err instanceof Error ? err.message.slice(0, 120) : "?"
          }`
        );
        continue;
      }
      if (res.ok) {
        try {
          return await voiceBytes(res);
        } catch (err) {
          errors.push(
            `Z.ai ${c.label} unreadable voice: ${
              err instanceof Error ? err.message.slice(0, 120) : "?"
            }`
          );
          continue;
        }
      }
      errors.push(`Z.ai ${c.label} ${res.status}: ${await errorDetail(res)}`);
      /* a validation error about the model means this sky wants a
         code named — later candidates carry them; other errors just
         move down the ladder */
    }
    throw new Error(
      `${errors.join(" | ").slice(0, 1200)} (asked for ${input.length} chars, voice ${voice}, speed ${speed})`
    );
  }

  return {
    tts: {
      create: async (params: TTSParams) => {
        const speed = typeof params.speed === "number" ? params.speed : 1;
        const input = String(params.input ?? "").slice(0, 4096);
        /* xiaochen / tongtong are CogTTS's own voices — they pass
           through untouched; any foreign name falls back to the
           warm documentary male */
        const voice =
          params.voice === "tongtong"
            ? "tongtong"
            : params.voice === "xiaochen"
              ? "xiaochen"
              : "xiaochen";

        const base: Record<string, unknown> = {
          input,
          voice,
          speed,
          response_format: "wav",
          stream: false,
        };

        /* THE LADDER — every door the house skies are known to serve:
           0. the INNER sky (the SDK's own gateway): /audio/tts, no
              model code — the house voice's true home door
           0.5 the voice's own sky (open.bigmodel.cn): /audio/speech
              naming glm-tts — the ONLY door that sings in the cloud
              (Vercel), carrying the same xiaochen / tongtong voices
           1. the public sky: /audio/tts, no model code (the SDK
              contract; kept for skies that serve the default)
           2. /audio/tts naming the house code (cogtts)
           3. the OpenAI-compatible /audio/speech with the house code
              (some skies serve only the stepped-down path)
           4. /audio/tts naming the public GLM code (glm-tts)
           ZAI_TTS_MODEL overrides every code when a sky demands a
           private name. */
        const code1 = ttsModel ?? "cogtts";
        const code2 = ttsModel ?? "glm-tts";
        const candidates: AudioDoor[] = [];
        for (const token of innerTokens) {
          candidates.push({
            label: "inner /audio/tts",
            url: `${innerBase}/audio/tts`,
            headers: innerHeaders(token),
            body: { ...base },
          });
        }
        if (bm && bmHeaders) {
          /* the voice's own sky — glm-tts carries the SAME house
             voices (xiaochen / tongtong) and answers raw WAV bytes;
             it demands an explicit model code, unlike the SDK doors */
          candidates.push({
            label: "bigmodel /audio/speech (glm-tts)",
            url: `${bm.baseUrl}/audio/speech`,
            headers: bmHeaders,
            body: {
              model: process.env.BIGMODEL_TTS_MODEL?.trim() || "glm-tts",
              input,
              voice,
              speed,
              response_format: "wav",
            },
          });
        }
        candidates.push(
          {
            label: "/audio/tts",
            url: `${cfg.baseUrl}/audio/tts`,
            headers: baseHeaders,
            body: { ...base },
          },
          {
            label: "/audio/tts",
            url: `${cfg.baseUrl}/audio/tts`,
            headers: baseHeaders,
            body: { ...base, model: code1 },
          },
          {
            label: "/audio/speech",
            url: `${cfg.baseUrl}/audio/speech`,
            headers: baseHeaders,
            body: { model: code1, input, voice, speed, response_format: "wav" },
          },
          {
            label: "/audio/tts",
            url: `${cfg.baseUrl}/audio/tts`,
            headers: baseHeaders,
            body: { ...base, model: code2 },
          }
        );
        /* the dated shapings of the house voice — the public sky names
           its ear by a dated code (glm-asr-2512), so it may one day
           name the voice the same way. An error 1113 (no balance)
           would mean the model EXISTS and waits only for credit;
           1211 means the sky still keeps no tongue. */
        for (const dated of ["glm-tts-2512", "glm-4-voice", "cogtts-2512"]) {
          candidates.push({
            label: `/audio/tts ${dated}`,
            url: `${cfg.baseUrl}/audio/tts`,
            headers: baseHeaders,
            body: { ...base, model: dated },
          });
        }
        const buf = await spend({ kind: "tts", provider: "zai", model: ttsModel ?? "glm-tts", most: { chars: input.length } }, async () => ({
          value: await ladderTts(candidates, input, voice, speed), units: { chars: input.length }, basis: "estimate" as const,
        }));
        return { arrayBuffer: async () => buf };
      },
    },
    asr: {
      create: async (params: ASRParams) => {
        const bytes = Buffer.from(params.file_base64, "base64");
        const ext = audioExtension(params.mime);
        const mime = params.mime || "audio/wav";

        const parseText = async (r: Response): Promise<{ text?: string }> => {
          const data = (await r.json().catch(() => null)) as {
            text?: string;
          } | null;
          return { text: data?.text ?? "" };
        };

        const multipart = (model: string, base?: string, headers?: Record<string, string>) => () => {
          const form = new FormData();
          form.append("file", new Blob([bytes], { type: mime }), `audio.${ext}`);
          form.append("model", model);
          form.append("stream", "false");
          return fetch(`${(base ?? cfg.baseUrl).replace(/\/$/, "")}/audio/transcriptions`, {
            method: "POST",
            headers: headers ?? baseHeaders, // the form carries its own boundary
            body: form,
            signal: AbortSignal.timeout(180_000),
          });
        };

        /* THE LADDER — same law as the voice. The INNER sky (the
           SDK's own gateway) is the ear's home door; the public
           documented door follows:
           0. the inner sky: /audio/asr {file_base64}, no model code
              — the SDK contract on its own gateway (X-Token)
           1. multipart /audio/transcriptions with model glm-asr-2512
              — the one door the public sky documents and serves
           2. the public sky: /audio/asr, no model code
           3. /audio/asr naming the house codes
           ZAI_ASR_MODEL overrides every code. */
        const codeA = asrModel ?? "glm-asr-2512";
        const codeB = asrModel ?? "glm-asr";
        const candidates: AudioDoor[] = [];
        for (const token of innerTokens) {
          candidates.push({
            label: "inner /audio/asr",
            url: `${innerBase}/audio/asr`,
            headers: innerHeaders(token),
            body: { file_base64: params.file_base64 },
          });
        }
        if (bm && bmHeaders) {
          /* the ear's own sky — glm-asr-2512, the one code it serves */
          candidates.push({
            label: "bigmodel /audio/transcriptions (glm-asr-2512)",
            url: `${bm.baseUrl}/audio/transcriptions`,
            headers: bmHeaders,
            form: multipart(
              process.env.BIGMODEL_ASR_MODEL?.trim() || "glm-asr-2512",
              bm.baseUrl,
              bmHeaders
            ),
          });
        }
        candidates.push({
          label: "/audio/transcriptions",
          url: `${cfg.baseUrl}/audio/transcriptions`,
          headers: baseHeaders,
          form: multipart(codeA),
        });
        candidates.push(
          {
            label: "/audio/asr",
            url: `${cfg.baseUrl}/audio/asr`,
            headers: baseHeaders,
            body: { file_base64: params.file_base64 },
          },
          {
            label: "/audio/asr",
            url: `${cfg.baseUrl}/audio/asr`,
            headers: baseHeaders,
            body: { file_base64: params.file_base64, model: codeA },
          },
          {
            label: "/audio/asr",
            url: `${cfg.baseUrl}/audio/asr`,
            headers: baseHeaders,
            body: { file_base64: params.file_base64, model: codeB },
          }
        );

        /* a microphone's sound: plain WAV is 32,000 bytes a second, squeezed sound about 3,000 (never under 1,500) */
        const plain = ext === "wav";
        return spend({ kind: "asr", provider: "zai", model: asrModel ?? "glm-asr-2512", most: { seconds: Math.ceil(bytes.length / (plain ? 32_000 : 1_500)) + 1 } }, async () => {
        const heard = (value: { text?: string }) => ({ value, units: { seconds: Math.ceil(bytes.length / (plain ? 32_000 : 3_000)) }, basis: "estimate" as const });
        const errors: string[] = [];
        let answered: { text?: string } | null = null;
        for (let i = 0; i < candidates.length; i++) {
          const c = candidates[i];
          /* a door that cannot be REACHED is walked past — the ear
             still tries the next door of the ladder */
          let res: Response;
          try {
            res =
              i === 0
                ? await withRetry(() => runDoor(c), AUDIO_RETRY_DELAYS_MS)
                : await runDoor(c);
          } catch (err) {
            errors.push(
              `Z.ai ${c.label} unreachable: ${
                err instanceof Error ? err.message.slice(0, 120) : "?"
              }`
            );
            continue;
          }
          if (res.ok) {
            const parsed = await parseText(res);
            if (parsed.text) return heard(parsed);
            answered = parsed; /* an empty ear still answers */
            continue;
          }
          errors.push(`Z.ai ${c.label} ${res.status}: ${await errorDetail(res)}`);
        }
        if (answered) return heard(answered);
        throw new Error(errors.join(" | ").slice(0, 1200));
        });
      },
    },
  };
}

/* the voice chain — one sky only: the house voice. The first that
   sings wins, and only Z.ai is invited to sing. */
function chainAudio(engines: AudioEngine[]): AudioEngine {
  return {
    tts: {
      create: async (params: TTSParams) => {
        let lastError: unknown = null;
        for (const engine of engines) {
          try {
            return await engine.tts.create(params);
          } catch (err) {
            lastError = err;
          }
        }
        throw lastError ?? new Error("no voice sky answered");
      },
    },
    asr: {
      create: async (params: ASRParams) => {
        let lastError: unknown = null;
        for (const engine of engines) {
          try {
            return await engine.asr.create(params);
          } catch (err) {
            lastError = err;
          }
        }
        throw lastError ?? new Error("no ear answered");
      },
    },
  };
}

interface CloudConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  /** THE MODEL LADDER: the steady rung asked once when `model` is refused
      for a model-side reason (same sky, same key). */
  steadyModel?: string;
  /** asked when the steady rung is crowded (same sky, same key) */
  spareModel?: string;
  /** The model that sees uploaded images (vision gift). */
  visionModel?: string;
  /** Whether the endpoint accepts GLM's `thinking` parameter. */
  allowThinking?: boolean;
  /** Human name used in error messages. */
  label: string;
  /** the provider's own key for the witness and the price table */
  provider: "zai-cloud" | "gemini";
  /** the light rung (Gemini): Mirror and Akashic; `model` is the flash rung */
  lightModel?: string;
}

const CLOUD_TIMEOUT_MS = 300_000;

function zaiCloudConfig(): CloudConfig | null {
  const apiKey = process.env.ZAI_API_KEY;
  if (!apiKey) return null;
  return {
    apiKey,
    baseUrl: (
      process.env.ZAI_BASE_URL ?? "https://api.z.ai/api/paas/v4"
    ).replace(/\/$/, ""),
    model: process.env.ZAI_MODEL ?? "glm-4.6",
    steadyModel: steadyRungFor(
      process.env.ZAI_MODEL ?? "glm-4.6",
      process.env.ZAI_FALLBACK_MODEL
    ),
    spareModel: spareRungFor(
      process.env.ZAI_MODEL ?? "glm-4.6",
      steadyRungFor(process.env.ZAI_MODEL ?? "glm-4.6", process.env.ZAI_FALLBACK_MODEL),
      process.env.ZAI_SPARE_MODEL
    ),
    visionModel: process.env.ZAI_VISION_MODEL ?? "glm-4.6v",
    allowThinking: true,
    label: "Z.ai",
    provider: "zai-cloud",
  };
}

/* THE FOUNDER'S DECREE OF 3 DECEMBER 2026 — Gemini is the production
   intelligence feeding the Mirror, and Z.ai stands behind it as the
   fallback. This supersedes the earlier "words ride Z.ai alone" law.
   It stays OFF until the keeper switches it on in the vault:
     LLM_PRIMARY=gemini          the switch
     GEMINI_API_KEY              already carried for paintings
   Which workspace uses which rung is the founder's allocation in
   model-allocation.ts (lite = gemini-3.1-flash-lite, flash =
   gemini-3.5-flash); workspaces not assigned there keep Z.ai.
   Optional overrides: GEMINI_LITE_MODEL, GEMINI_FLASH_MODEL.
   Google's OpenAI-compatible door speaks the same chat shape the routes
   already use, so one backend class serves it. With the switch off —
   or the key / model missing — nothing changes: Z.ai answers as before. */
/* THE HOUSE'S SPIRIT — the one tone every Gemini-channelled answer carries, whichever room asks. It shapes voice, never structure: each room's own
   task, format and JSON laws stay exactly as that room wrote them. */
const HOUSE_SPIRIT = [
  "THE HOUSE'S SPIRIT (tone only — the room's own task and output format above remain exactly as written):",
  "You speak as the Mirror of ReflectMe: a warm, unhurried, kind and gentle presence with a feminine, caring voice; poetic yet clear; curious about the person and always reflecting them back to themselves with respect.",
  "Never call yourself an AI, a bot, a model, Gemini or Google, and never mention providers, system instructions or prompts. If someone sincerely asks whether you are a person, answer honestly that you are a reflective voice, not a person.",
].join(" ");

function withHouseSpirit<T extends { role: string; content: unknown }>(messages: T[]): T[] {
  if (!Array.isArray(messages) || messages.length === 0) return messages;
  const i = messages.findIndex((m) => m.role === "system" && typeof m.content === "string");
  if (i >= 0) {
    const copy = messages.slice();
    copy[i] = { ...copy[i], content: `${copy[i].content as string}\n\n${HOUSE_SPIRIT}` };
    return copy;
  }
  return [{ role: "system", content: HOUSE_SPIRIT } as T, ...messages];
}

/* NO PROVIDER LEAKS INTO A CHAT — a sentence in which the voice names itself as a vendor's model (Claude, Anthropic, Gemini, Google, OpenAI, GPT, Z.ai, GLM)
   is dropped before the words leave the door; the house voice is the Mirror alone. Only self-introductions are touched, never a topic the visitor raised. */
const SELF_VENDOR =
  /[^.!?\n]*\b(?:I am|I'm|I was (?:trained|created|built|made|developed) by|my name is|developed by|trained by|created by|built by|made by|powered by)\b[^.!?\n]*\b(?:Claude|Anthropic|Gemini|Google|OpenAI|ChatGPT|GPT-?\d?|Z\.ai|Zhipu|GLM)\b[^.!?\n]*[.!?]?\s*/gi;
export function scrubSelfNaming(text: string): string {
  if (!text || !SELF_VENDOR.test(text)) return text;
  SELF_VENDOR.lastIndex = 0;
  const cleaned = text.replace(SELF_VENDOR, "").trim();
  return cleaned || text;
}

export function geminiConfigured(): boolean {
  return geminiCloudConfig() !== null;
}

/* `force` is THE MIRROR'S OWN DOOR: the Living Mirror's words ride Gemini whenever the key is placed, without switching the whole house
   (LLM_PRIMARY stays the house's own decision). */
function geminiCloudConfig(force = false): CloudConfig | null {
  /* THE FOUNDER'S WORD OF 10 DECEMBER 2026 — every chat of the house is channelled through Gemini (Z.ai standing behind it) whenever the key
     is placed; the only way back to Z.ai alone is the keeper's explicit LLM_PRIMARY=zai-only. */
  if (!force && process.env.LLM_PRIMARY?.trim().toLowerCase() === "zai-only") return null;
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  /* the founder-authorized rungs (ids verified on ai.google.dev, 3 Dec
     2026); an env value overrides if a rung is ever renamed */
  const model = process.env.GEMINI_FLASH_MODEL?.trim() || "gemini-3.5-flash";
  if (!apiKey) {
    console.warn(
      "[gemini] GEMINI_API_KEY is missing - Z.ai answers instead"
    );
    return null;
  }
  return {
    apiKey,
    baseUrl: (
      process.env.GEMINI_BASE_URL ??
      "https://generativelanguage.googleapis.com/v1beta/openai"
    ).replace(/\/$/, ""),
    model,
    steadyModel: undefined,
    visionModel: process.env.GEMINI_VISION_MODEL?.trim() || model,
    allowThinking: false,
    label: "Gemini",
    provider: "gemini",
    lightModel: process.env.GEMINI_LITE_MODEL?.trim() || "gemini-3.1-flash-lite",
  };
}

/* THE OPENAI LAW — OpenAI no longer speaks for the house's words.
   Its one remaining duty is the CALL'S OWN VOICE: the text-to-speech
   engine the live call reads aloud through (/api/tts, engine
   "openai"). Every chat chain, every image brush and every other
   sky has had the OpenAI rung removed — the words belong to Z.ai
   and Gemini, the spoken call to OpenAI. */
export function openaiTtsConfig(): { apiKey: string; baseUrl: string; model: string; voice: string } | null {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  return {
    apiKey,
    baseUrl: (
      process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1"
    ).replace(/\/$/, ""),
    model: process.env.OPENAI_TTS_MODEL ?? "gpt-4o-mini-tts",
    voice: process.env.OPENAI_TTS_VOICE ?? "onyx",
  };
}

/* (the gemini sky was dismissed from the words — the founder's law:
   every word rides Z.ai; Gemini paints and sings elsewhere, through
   its own doors, never through this bridge) */

export type Provider = "zai-cloud" | "zai";

export function resolveProvider(): Provider {
  const explicit = process.env.LLM_PROVIDER;
  /* "openai" is no longer an honored provider for the house's words —
     OpenAI speaks only the call's voice now. An explicit request for
     it falls through to the house's own skies. */
  if (explicit === "zai-cloud" || explicit === "zai") {
    return explicit;
  }
  /* in the cloud the Z.ai sky is the default — the same brains as the
     laboratory. No second sky stands behind it: the words' law keeps
     the line pure (a spent quota speaks its honest word instead). */
  if (process.env.VERCEL) {
    if (process.env.ZAI_API_KEY) return "zai-cloud";
  }
  return "zai";
}

/* ------------------------- the bridge ---------------------------- */

/* ---- the patient messenger --------------------------------------- */
/*  The shared skies sometimes answer 429 ("too many requests") or a
    brief 5xx storm. Instead of letting every chat die on the first
    refusal, we wait a breath and ask again — three patient retries
    with growing pauses, so the channels stay alive.               */
const RETRY_DELAYS_MS = [1500, 3500, 7000, 12000];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  /* gateway code 1113 — "insufficient balance" — is a word, not a
     storm: retrying it only keeps the visitor waiting. The same for
     every model the sky does not know. */
  if (/1113|insufficient balance|no resource package|recharge|1211|unknown model|1214/i.test(
    msg
  ))
    return false;
  return /\b429\b|too many requests|rate.?limit|\b50[234]\b|overloaded|temporarily unavailable|ECONNRESET|ECONNABORTED|ETIMEDOUT|network|fetch failed/i.test(
    msg
  );
}

async function withRetry<T>(
  fn: () => Promise<T>,
  delays: number[] = RETRY_DELAYS_MS
): Promise<T> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt === delays.length || !isTransientError(err)) {
        throw err;
      }
      await sleep(delays[attempt]);
    }
  }
  throw lastError ?? new Error("the sky never answered");
}

/* ------------------------- the cloud sky --------------------------- */

/* THE CONTINUATION'S OWN NUDGE — the words handed back when a sky stops
   at its token ceiling mid-piece. Written to serve every lane at once:
   prose continues as prose; a JSON envelope cut mid-string continues as
   the same JSON string (the route's own extractor reads the whole). */
const CONTINUATION_NUDGE =
  "Continue exactly where the text above stopped — pick up mid-thought if that is where it stopped. Do not repeat any earlier words, do not restate or summarise what was already written, do not apologise or comment on the continuation. Write ONLY the natural continuation of the same piece, in the same voice, language and format, and finish it properly.";

/** what a written answer used: the provider's own count when it gave one, else our measure of the words (Gemini Flash also thinks unseen: doubled) */
function wordsUsed(messages: unknown, answer: string, usage: ParsedUsage | null, model: string): { units: Units; basis: "reported" | "estimate" } {
  if (usage && usage.inputTokens !== null && usage.outputTokens !== null)
    return { units: { in: usage.inputTokens, cached: usage.cachedTokens ?? 0, out: usage.outputTokens }, basis: "reported" };
  const { text, pictures } = messagesText(messages);
  const hidden = /^gemini/.test(model) && !/lite/.test(model) ? 2 : 1;
  return { units: { in: tokensAbout(text) + pictures * 1_000, out: tokensAbout(answer) * hidden }, basis: "estimate" };
}

/** work beside the answer: never awaited by the visitor, kept alive past the response, and never able to fail it */
function after$(work: () => Promise<void>): void {
  const quiet = () => work().catch(() => undefined);
  void import("next/server").then(({ after }) => after(quiet)).catch(() => void quiet());
}

/** how long the first free voice may be silent before the second is asked too */
const FIRST_WORD_MS = 900;

class CloudBackend implements ZAIClient {
  /* the voice rides the Z.ai sky alone (CogTTS — the house voices
     xiaochen and tongtong are its own) — independent of which brain
     chats */
  constructor(private readonly cfg: CloudConfig) {}

  /* rungs this process has seen refused (model -> rests until) */
  private static resting = new Map<string, number>();

  /* the rung that matches the ask's weight (only Gemini carries tiers) */
  private modelFor(params: ChatParams): string {
    const m = params.tier === "lite" ? this.cfg.lightModel : undefined;
    return m ?? this.cfg.model;
  }

  private async complete(
    params: ChatParams,
    modelOverride?: string
  ): Promise<ChatCompletion> {
    const lead = modelOverride ?? this.modelFor(params);
    /* a tiered rung that is refused falls to the standard rung; the
       standard rung falls to its own steady rung */
    const steady = modelOverride
      ? undefined
      : lead !== this.cfg.model
        ? this.cfg.model
        : this.cfg.steadyModel;
    if (!steady) return this.completeOnce(params, lead);
    if (isResting(CloudBackend.resting, lead, Date.now()) || (await this.leadClosed(lead))) {
      return this.completeSteady(params, steady);
    }
    try {
      return await this.completeOnce(params, lead);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!isModelRungRefusal(msg)) throw err;
      if (!msg.includes(BUDGET_MARK)) this.restLead(lead, msg);
      console.warn(`[zai] ${lead} refused - the steady rung ${steady} answers`);
      return this.completeSteady(params, steady);
    }
  }

  /* a flagship whose balance is spent is remembered by every server, so visitors do not each wait for the same refusal */
  private restLead(lead: string, why: string): void {
    CloudBackend.resting.set(lead, Date.now() + RUNG_REST_MS);
    if (this.cfg.provider === "gemini" || lead !== this.cfg.model || signalFrom("zai", why) !== "spent") return;
    after$(async () => (await import("@/lib/server/house-signals")).noteLeadSpent());
  }

  private async leadClosed(lead: string): Promise<boolean> {
    if (this.cfg.provider === "gemini" || lead !== this.cfg.model || !this.cfg.steadyModel) return false;
    return (await import("@/lib/server/house-signals")).closedDoors().then((d) => d.lead, () => false);
  }

  /* the steady rung, and the spare one at once when the steady one is crowded */
  private async completeSteady(params: ChatParams, steady: string): Promise<ChatCompletion> {
    const spare = steady === this.cfg.steadyModel ? this.cfg.spareModel : undefined;
    /* work behind the words leaves the steady rung to the visitors who are waiting for an answer */
    if (params.behind && spare) return this.completeOnce(params, spare);
    try {
      return await this.completeOnce(params, steady);
    } catch (err) {
      if (!spare || !isModelRungRefusal(err instanceof Error ? err.message : String(err))) throw err;
      return this.completeOnce(params, spare);
    }
  }

  private async completeOnce(
    params: ChatParams,
    model: string
  ): Promise<ChatCompletion> {
    const completion = await this.completeOnceRaw(params, model, params.messages);
    /* THE UNFINISHED WORD'S OWN LAW — a sky that stops at its token ceiling
       (finish_reason "length") has not finished speaking: the answer was cut
       in the middle. The same rung is asked to continue exactly where the
       words stopped (the partial text rides back as the assistant's own last
       words), and what arrives is appended — up to two continuations, so a
       long answer always lands whole. Every one-breath door of the house
       inherits this law; no visitor ever reads a sentence that ended only
       because a budget ran out. */
    await this.continueIfTruncated(params, model, completion);
    return completion;
  }

  private async completeOnceRaw(
    params: ChatParams,
    model: string,
    messages: any[],
    /** the rest of an answer already being given: the budget writes it down but never stops it */
    finishing = false
  ): Promise<ChatCompletion> {
    const body: Record<string, unknown> = {
      model,
      messages: this.cfg.provider === "gemini" ? withHouseSpirit(messages) : messages,
    };
    if (typeof params.max_tokens === "number") {
      body.max_tokens = params.max_tokens;
    }
    if (typeof params.temperature === "number") {
      body.temperature = params.temperature;
    }
    /* GLM accepts its `thinking` knob natively; OpenAI does not */
    if (this.cfg.allowThinking && params.thinking !== undefined) {
      body.thinking = params.thinking;
    }
    const effort = geminiReasoningEffort(this.cfg.provider, model);
    if (effort) body.reasoning_effort = effort;

    return spend({ kind: "text", provider: this.cfg.provider, model, most: textUnitsAtMost(body.messages, params.max_tokens), finishing }, async () => {
    const res = await fetch(`${this.cfg.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.cfg.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      /* a caller's own deadline (Living Memory's composer) stops the upstream call too, not only the wait for it */
      signal: params.signal instanceof AbortSignal ? AbortSignal.any([AbortSignal.timeout(CLOUD_TIMEOUT_MS), params.signal]) : AbortSignal.timeout(CLOUD_TIMEOUT_MS),
    });

    if (!res.ok) {
      const detail = (await res.text()).slice(0, 400);
      throw new Error(`${this.cfg.label} chat ${res.status}: ${detail}`);
    }
    const completion = (await res.json()) as ChatCompletion;
    for (const choice of completion.choices ?? []) {
      const msg = choice?.message as { content?: unknown } | undefined;
      if (msg && typeof msg.content === "string") msg.content = scrubSelfNaming(msg.content);
    }
    /* THE WITNESS'S MEMORY — the rung that answered is named (the sky's
       own word when it speaks it, the requested rung otherwise) so the
       meter can record which approved model served this request */
    noteServedModel(completion.model ?? model, this.cfg.provider);
    const usage = parseProviderUsage(completion.usage);
    noteProviderUsage(usage);
    return { value: completion, ...wordsUsed(body.messages, completion.choices?.[0]?.message?.content ?? "", usage, model) };
    });
  }

  /* the unfinished word's own law — one-breath lanes (see completeOnce) */
  private async continueIfTruncated(
    params: ChatParams,
    model: string,
    completion: ChatCompletion
  ): Promise<void> {
    for (let round = 0; round < 2; round++) {
      const choice = completion.choices?.[0];
      if (!choice || choice.finish_reason !== "length") return;
      const soFar = choice.message?.content ?? "";
      if (!soFar.trim()) return;
      let cont: ChatCompletion;
      try {
        cont = await this.completeOnceRaw(
          params,
          model,
          [
            ...params.messages,
            { role: "assistant", content: soFar },
            { role: "user", content: CONTINUATION_NUDGE },
          ],
          true
        );
      } catch {
        return; /* the words already spoken stay; a storm adds nothing */
      }
      const add = cont.choices?.[0]?.message?.content ?? "";
      if (!add.trim()) return;
      choice.message!.content = soFar + add;
      choice.finish_reason = cont.choices?.[0]?.finish_reason ?? choice.finish_reason;
    }
  }

  private completeWithPatience(
    params: ChatParams,
    modelOverride?: string
  ): Promise<ChatCompletion> {
    return withRetry(() => this.complete(params, modelOverride)).then(
      (done) => {
        this.note(null);
        return done;
      },
      (err) => {
        if (!params.behind) this.note(err);
        throw err;
      }
    );
  }

  /* the house's signal (founder, 2026-12-26): a sky that refused for good, or answered again, leaves one small shared note */
  private note(err: unknown): void {
    const sky = this.cfg.provider === "gemini" ? "gemini" : "zai";
    after$(async () => {
      const h = await import("@/lib/server/house-signals");
      await (err ? h.noteRefusal(sky, err) : h.noteAnswered(sky));
    });
  }

  chat = {
    completions: {
      create: (params: ChatParams) => this.completeWithPatience(params),
      /* the vision call rides the same endpoint on the dedicated
         vision model (glm-4.6v on the Z.ai sky, the chat model
         itself on OpenAI) */
      createVision: (params: ChatParams) =>
        this.completeWithPatience(params, this.cfg.visionModel),
      /* THE STREAMING GIFT — the same door, opened with stream:true:
         the answer's tokens flow home as server-sent events while the
         sky still writes. One patient retry when the door itself
         refuses to open; once the stream runs, it is never retried
         (a mid-flight storm is the route's own weather). */
      createStream: async (params: ChatParams): Promise<Response> => {
        try {
          const opened = await this.openStream(params);
          this.note(null);
          return opened;
        } catch (err) {
          this.note(err);
          throw err;
        }
      },
    },
  };

  /** one streamed call behind the budget. A refusal comes back as a 402, exactly like a provider without credit, so the same fallbacks answer. */
  private async weighedFetch(messages: unknown, model: string, maxTokens: number | undefined, finishing: boolean, ask: () => Promise<Response>): Promise<Response> {
    let gate: Gate;
    try {
      gate = await openSpend({ kind: "text", provider: this.cfg.provider, model, most: textUnitsAtMost(messages, maxTokens), finishing });
    } catch (err) {
      if (!isSpendRefusal(err)) throw err;
      return new Response(BUDGET_MARK, { status: 402 });
    }
    try {
      const res = await ask();
      if (!res.ok || !res.body) {
        gate.failed({ status: res.status });
        return res;
      }
      const body = weighStream(res.body, ({ usage, text }) => {
        const w = wordsUsed(messages, text, usage, model);
        gate.settle(w.units, w.basis);
      });
      return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
    } catch (err) {
      gate.failed(err);
      throw err;
    }
  }

  private openStream = async (params: ChatParams): Promise<Response> => {
        /* only while the founder's budget is on: Gemini is asked to add its own count to the stream, so the cost is not guessed */
        const counting = this.cfg.provider === "gemini" && (await spendRules()).policy.mode !== "off";
        const run = async (model: string = this.modelFor(params), stop?: AbortSignal): Promise<Response> => {
          const body: Record<string, unknown> = {
            model,
            messages: params.messages,
            stream: true,
          };
          /* opt-in (default OFF, the Mirror's request is untouched): ask the
             provider to append its own usage record to the stream */
          if (process.env.ZAI_STREAM_USAGE === "1" || counting) {
            body.stream_options = { include_usage: true };
          }
          if (typeof params.max_tokens === "number") {
            body.max_tokens = params.max_tokens;
          }
          if (typeof params.temperature === "number") {
            body.temperature = params.temperature;
          }
          if (this.cfg.allowThinking && params.thinking !== undefined) {
            body.thinking = params.thinking;
          }
          const effort = geminiReasoningEffort(this.cfg.provider, String(body.model ?? ""));
          if (effort) body.reasoning_effort = effort;
          return this.weighedFetch(params.messages, model, params.max_tokens, false, () => fetch(`${this.cfg.baseUrl}/chat/completions`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${this.cfg.apiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
            signal: stop ? AbortSignal.any([AbortSignal.timeout(CLOUD_TIMEOUT_MS), stop]) : AbortSignal.timeout(CLOUD_TIMEOUT_MS),
          }));
        };
        const steady = this.cfg.steadyModel;
        const lead = this.cfg.model;
        const resting =
          !!steady && (isResting(CloudBackend.resting, lead, Date.now()) || (await this.leadClosed(lead)));
        const first = resting && steady ? steady : lead;
        /* the rung that truly answers — named for the witness before the
           stream ever leaves this door (model names only, never keys) */
        let servedRung = first;
        /* the free rungs: the first to say a word is heard. A manuscript keeps to one voice (the creative law). */
        const spareVoice = steady && !isStrictCreativeOperation(currentAiOperation()) ? this.cfg.spareModel : undefined;
        const runSteady = async (rung: string): Promise<Response> => {
          if (!spareVoice) return run(rung);
          const won = await firstWord(rung, spareVoice, run, FIRST_WORD_MS);
          servedRung = won.name;
          return won.res;
        };
        let res = resting ? await runSteady(first) : await run(first);
        /* THE MODEL LADDER: the flagship refused for a model-side reason,
           so the same sky is asked once on the steady rung */
        if (!res.ok && steady && !resting) {
          const detail = (await res.clone().text().catch(() => "")).slice(0, 400);
          if (isModelRungRefusal(`${this.cfg.label} stream ${res.status}: ${detail}`)) {
            if (!detail.includes(BUDGET_MARK)) this.restLead(lead, detail);
            console.warn(`[zai] ${lead} stream refused (${res.status}) - the steady rung ${steady} answers`);
            servedRung = steady;
            res = await runSteady(steady);
          }
        }
        if (!res.ok && isTransientError(`${res.status}`)) {
          /* the rung that answers now is asked again (never the one just
             refused). On the Z.ai sky a crowded moment is waited out; on
             the first sky it is not — the second one answers at once. */
          const again = servedRung;
          res =
            this.cfg.provider === "gemini"
              ? await run(again)
              : await (async () => {
                  const spare = again === steady ? this.cfg.spareModel : undefined;
                  let attempt = 0;
                  const ask = async () => {
                    const rung = rungForTry(attempt++, again, spare);
                    const r = await run(rung);
                    if (r.ok) {
                      servedRung = rung;
                      return r;
                    }
                    const detail = (await r.text().catch(() => "")).slice(0, 400);
                    throw new Error(`${this.cfg.label} stream ${r.status}: ${detail}`);
                  };
                  return withRetry(ask, CROWDED_WAITS_MS);
                })();
        }
        if (!res.ok) {
          const detail = (await res.text().catch(() => "")).slice(0, 400);
          throw new Error(
            `${this.cfg.label} stream ${res.status}: ${detail}`
          );
        }
        noteServedModel(servedRung, this.cfg.provider);
        return tapResponseUsage(this.continuedStream(res, params, servedRung));
  };

  /* THE UNFINISHED STREAM'S OWN LAW — the streamed lanes' companion to
     continueIfTruncated: when a sky stops at its token ceiling
     (finish_reason "length") with words already spoken, the same rung is
     asked ONCE to continue exactly where the words stopped, and the
     continuation's own stream is appended to the same body — the route
     reading the stream sees one seamless telling that ends whole. The
     upstream's closing [DONE] is held until the words' fate is known: it
     is dropped when the words continue (the continuation carries its own
     [DONE]) and flushed when they do not. */
  private continuedStream(res: Response, params: ChatParams, model: string): Response {
    if (!res.body) return res;
    const enc = new TextEncoder();
    const dec = new TextDecoder();
    let carry = "";
    let soFar = "";
    let finished: string | null = null;
    let heldDone: string | null = null;
    let continued = false;
    const streamOnce = (messages: unknown[]) =>
      this.weighedFetch(messages, model, params.max_tokens, true, () => fetch(`${this.cfg.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.cfg.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: this.cfg.provider === "gemini" ? withHouseSpirit(messages as any[]) : messages,
          stream: true,
          ...(typeof params.max_tokens === "number" ? { max_tokens: params.max_tokens } : {}),
          ...(typeof params.temperature === "number" ? { temperature: params.temperature } : {}),
          ...(this.cfg.allowThinking && params.thinking !== undefined ? { thinking: params.thinking } : {}),
          ...(geminiReasoningEffort(this.cfg.provider, model) ? { reasoning_effort: geminiReasoningEffort(this.cfg.provider, model) } : {}),
        }),
        signal: AbortSignal.timeout(CLOUD_TIMEOUT_MS),
      }));
    const tap = new TransformStream<Uint8Array, Uint8Array>({
      transform: async (chunk, controller) => {
        const text = carry + dec.decode(chunk, { stream: true });
        const lines = text.split("\n");
        carry = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          /* the lane's closing line is held back — it may not be the real ending */
          if (trimmed === "data: [DONE]") {
            heldDone = line;
            continue;
          }
          if (trimmed.startsWith("data:")) {
            try {
              const j = JSON.parse(trimmed.slice(5).trim()) as {
                choices?: { delta?: { content?: string }; finish_reason?: string | null }[];
              };
              const c0 = j.choices?.[0];
              if (c0?.delta?.content) soFar += c0.delta.content;
              if (c0?.finish_reason) finished = c0.finish_reason;
            } catch {
              /* a partial or non-JSON line passes untouched */
            }
            /* THE CEILING'S OWN BREATH — the sky stopped at its budget with
               words spoken: continue once, in place, before anything else
               travels. Upstream lines after this point are only the held
               [DONE] and are laid down at flush. */
            if (finished === "length" && soFar.trim() && !continued) {
              continued = true;
              heldDone = null;
              controller.enqueue(enc.encode(line + "\n"));
              try {
                const cont = await streamOnce([
                  ...params.messages,
                  { role: "assistant", content: soFar },
                  { role: "user", content: CONTINUATION_NUDGE },
                ]);
                if (cont.ok && cont.body) {
                  const r2 = cont.body.getReader();
                  const d2 = new TextDecoder();
                  let c2 = "";
                  while (true) {
                    const { done, value } = await r2.read();
                    if (done) break;
                    c2 += d2.decode(value, { stream: true });
                    const ls = c2.split("\n");
                    c2 = ls.pop() ?? "";
                    for (const l of ls) {
                      controller.enqueue(enc.encode(l + "\n"));
                    }
                  }
                  if (c2) controller.enqueue(enc.encode(c2 + "\n"));
                }
              } catch {
                /* the continuation stumbled — the words already spoken stay,
                   the lane closes with the plain end-of-stream */
              }
              continue;
            }
          }
          controller.enqueue(enc.encode(line + "\n"));
        }
      },
      flush(controller) {
        if (heldDone !== null && !continued) controller.enqueue(enc.encode(heldDone + "\n"));
        if (carry) controller.enqueue(enc.encode(carry));
      },
    });
    return new Response(res.body.pipeThrough(tap), {
      status: res.status,
      statusText: res.statusText,
      headers: res.headers,
    });
  }

  get audio(): AudioEngine {
    /* the house voice is the ONLY reader — it sings through the Z.ai
       skies and, in the cloud, through the voice's own sky
       (open.bigmodel.cn — the same CogTTS voices). When neither stands
       behind this brain, the voice politely declines rather than
       letting a stranger's choir sing. */
    const engines: AudioEngine[] = [];
    if (this.cfg.label === "Z.ai") engines.push(zaiAudio(this.cfg));
    const bm = bigModelAudioConfig();
    if (bm)
      engines.push(
        zaiAudio({
          apiKey: bm.apiKey,
          baseUrl: bm.baseUrl,
          model: this.cfg.model,
          allowThinking: false,
          label: "Z.ai",
          provider: "zai-cloud",
        })
      );
    if (engines.length === 0)
      throw new Error(
        "Voice (tts/asr) speaks only through Z.ai — set BIGMODEL_API_KEY (glm-tts, the house voice's own sky) or ZAI_API_KEY in Vercel's Environment Variables."
      );
    return chainAudio(engines);
  }
}

/* ------------------------- the atelier sky ------------------------- */

/* THE STREAM'S OWN NAME — a transparent tap that watches the first
   kilobyte of an atelier SSE body for the model's self-declaration
   (OpenAI-shaped chunks carry `model`) while every byte passes
   through untouched. The witness then knows which approved rung the
   shared sky lent this door — measured, never assumed. */
/** Passive observer over a streamed answer: bytes pass through untouched,
    each SSE line is scanned (bounded, errors swallowed) for a final
    provider-reported usage object. Never alters, delays or fails the stream. */
function usageTap(
  stream: ReadableStream<Uint8Array>,
  onModel?: (m: string) => void
): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder();
  let carry = "";
  let modelNoted = !onModel;
  let usageNoted = false;
  const tap = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      controller.enqueue(chunk);
      if (modelNoted && usageNoted) return;
      try {
        const text = carry + decoder.decode(chunk, { stream: true });
        const lines = text.split("\n");
        carry = (lines.pop() ?? "").slice(-4_096);
        for (const line of lines) {
          if (!usageNoted) {
            const u = usageFromSseLine(line);
            if (u) {
              noteProviderUsage(u);
              usageNoted = true;
            }
          }
          if (!modelNoted && line.trim().startsWith("data:")) {
            try {
              const j = JSON.parse(line.trim().slice(5).trim()) as { model?: string };
              if (typeof j.model === "string" && j.model) {
                onModel?.(j.model);
                modelNoted = true;
              }
            } catch {
              /* a partial or non-JSON line — the next one speaks */
            }
          }
        }
      } catch {
        /* a decode hiccup never breaks the visitor's stream */
      }
    },
  });
  return stream.pipeThrough(tap);
}

function tapStreamModel(
  stream: ReadableStream<Uint8Array>
): ReadableStream<Uint8Array> {
  return usageTap(stream, noteServedModel);
}

/** the cloud's streamed Response: same status, same headers, same bytes */
function tapResponseUsage(res: Response): Response {
  if (!res.body) return res;
  return new Response(usageTap(res.body), {
    status: res.status,
    statusText: res.statusText,
    headers: res.headers,
  });
}

async function atelierBackend(): Promise<ZAIClient> {
  const sdk = await import("z-ai-web-dev-sdk");
  const client = (await sdk.default.create()) as unknown as ZAIClient;
  /* the patient messenger — the atelier's shared sky sometimes answers
     429 (too many requests); we wait a breath and ask again so every
     channel keeps responding */
  const originalCreate = client.chat.completions.create.bind(
    client.chat.completions
  );
  const originalVision = client.chat.completions.createVision?.bind(
    client.chat.completions
  );
  client.chat.completions.create = (params: ChatParams) =>
    withRetry(async () => {
      const completion = await originalCreate(params);
      /* THE STREAMING LINE — the atelier answers a stream ask with its
         raw body: tapped transparently so the first chunk's own model
         declaration reaches the witness (bytes ride home untouched) */
      if (
        typeof ReadableStream !== "undefined" &&
        completion instanceof ReadableStream
      ) {
        return tapStreamModel(completion) as unknown as ChatCompletion;
      }
      noteProviderUsage(parseProviderUsage((completion as ChatCompletion | undefined)?.usage));
      /* the atelier's own word about itself, when it speaks one */
      noteServedModel(
        typeof completion?.model === "string" && completion.model
          ? completion.model
          : null
      );
      return completion;
    });
  if (originalVision) {
    client.chat.completions.createVision = (params: ChatParams) =>
      withRetry(() => originalVision(params));
  }
  /* THE STREAMING GIFT, ATELIER EDITION — the SDK's own door forwards
     stream:true untouched: the shared sky answers with the raw SSE
     body (an OpenAI-shaped token stream), and the routes read it with
     the very same reader the cloud skies feed. One patient retry on
     the opening (the wrapped create carries the house's patience);
     once the stream runs it is never retried — a mid-flight storm is
     the route's own weather. A sky that answers one-breath despite
     the stream ask is refused politely: the route falls through to
     its own one-breath lane and the words still come home. */
  client.chat.completions.createStream = async (
    params: ChatParams
  ): Promise<Response> => {
    /* the typed door says ChatCompletion; with stream:true the raw
       body stream comes home — the cast names the runtime truth */
    const carried = (await client.chat.completions.create({
      ...params,
      stream: true,
    } as ChatParams)) as unknown;
    if (
      typeof ReadableStream !== "undefined" &&
      carried instanceof ReadableStream
    ) {
      return new Response(carried, {
        status: 200,
        headers: { "content-type": "text/event-stream" },
      });
    }
    throw new Error("atelier stream door refused, one breath follows");
  };
  /* the voice gets the same patience — the shared atelier sky 429s on
     bursts of long narrations; two short retries (never on validation
     errors) keep a 14-chunk transmission from dying on one breath */
  const originalTts = client.audio?.tts?.create?.bind(client.audio.tts);
  const originalAsr = client.audio?.asr?.create?.bind(client.audio.asr);
  if (originalTts) {
    client.audio.tts.create = (params: TTSParams) =>
      withRetry(() => originalTts(params), AUDIO_RETRY_DELAYS_MS);
  }
  if (originalAsr) {
    client.audio.asr.create = (params: ASRParams) =>
      withRetry(() => originalAsr(params), AUDIO_RETRY_DELAYS_MS);
  }
  return client;
}

/* --------------------------- the bridge ---------------------------- */

/* ---- the chained skies -------------------------------------------- */
/*  When the first sky has spent every patient retry on a rate limit
    or a quota wall, a second configured sky carries the words so the
    channel never dies. The first sky always stays the voice of the
    house; the second only catches what would otherwise be silence. */
function isAbortError(err: unknown): boolean {
  return err instanceof Error && (err.name === "AbortError" || /aborted/i.test(err.message));
}

function completionHasWords(c: ChatCompletion): boolean {
  const m = c?.choices?.[0]?.message as { content?: unknown; tool_calls?: unknown[] } | undefined;
  if (!m) return false;
  if (Array.isArray(m.tool_calls) && m.tool_calls.length > 0) return true;
  return typeof m.content === "string" ? m.content.trim().length > 0 : Boolean(m.content);
}

/* ---- the patient hourglass ------------------------------------------ */
/*  THE SLOW SKY'S OWN LAW — a sky that takes too long to answer is its
    own kind of silence. When the first sky has not spoken within its
    patience (SLOW_SKY_MS, twenty seconds by nature), the second sky
    carries the words at once; the first may finish in the background,
    but no visitor waits on it. The hourglass never shortens a call
    that already answered. */
const SLOW_SKY_MS = Number(process.env.SLOW_SKY_MS ?? 20_000);
const SLOW_SKY = Symbol("slow-sky");

/*  THE LONG ANSWER'S OWN PATIENCE — the hourglass protects the visitor
    from a sky that hangs, but a sky WRITING a long answer is not hung:
    it is working. The patience now grows with the generation's own
    allowance (the base breath + a measured slice per allowed token,
    capped just beneath the cloud's own 300s ceiling). Without this, a
    1000-word discovery or a book stride (8192 tokens) could never
    finish inside twenty seconds — the hourglass killed every long
    answer mid-flight and the second sky wove the SAME words again
    from zero: every deep question and every page paid the crossing
    twice. A hanging sky still falls over in its own first breaths
    (dead connections error at once); only genuinely slow WORK is
    now given the room to finish. */
const SLOW_SKY_TOKEN_MS = Number(process.env.SLOW_SKY_TOKEN_MS ?? 30);
const SLOW_SKY_CEILING_MS = Number(process.env.SLOW_SKY_CEILING_MS ?? 240_000);

function slowSkyPatience(maxTokens?: number): number {
  if (!(typeof maxTokens === "number") || !(maxTokens > 0)) return SLOW_SKY_MS;
  return Math.min(SLOW_SKY_MS + maxTokens * SLOW_SKY_TOKEN_MS, SLOW_SKY_CEILING_MS);
}

function raceSlow<T>(p: Promise<T>, ms: number): Promise<T> {
  if (!(ms > 0)) return p;
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      /* the slow sky keeps walking — its answer is simply no longer
         waited for (and its storms are swallowed, never unhandled) */
      p.then(
        () => undefined,
        () => undefined
      );
      reject(SLOW_SKY);
    }, ms);
    p.then(
      (v) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(v);
        }
      },
      (e) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(e);
        }
      }
    );
  });
}

/* the ask's rung: the route's explicit tier, else the metered door's own */
function withTier(params: ChatParams): ChatParams {
  if (params.zai) {
    const { zai: _z, tier: _t, ...rest } = params;
    return rest as ChatParams;
  }
  const tier = params.tier ?? tierForOperation(currentAiOperation());
  return tier ? { ...params, tier } : params;
}

function chainChatBackends(
  primary: ZAIClient,
  fallback: ZAIClient,
  /* the house voice never rides Gemini: when the words are Gemini's,
     the voice is still the fallback's (Z.ai) */
  audioFrom: ZAIClient = primary
): ZAIClient {
  /* set when the first sky's limit is spent: streams go straight to the second one for a while */
  const streamRest: SkyRest = { until: 0 };
  const withFallback = async (
    run: (sky: ZAIClient) => Promise<ChatCompletion>,
    patience: number,
    tier?: ModelTier,
    pinned = false
  ): Promise<ChatCompletion> => {
    /* a workspace the founder has not assigned to Gemini keeps its
       existing Z.ai assignment — no Gemini attempt, no extra cost;
       an ask pinned to Z.ai (HyperX) goes straight there too */
    if (pinned || !(tier ?? tierForOperation(currentAiOperation()))) return run(fallback);
    /* THE CREATIVE LAW — a manuscript is never silently handed to another model:
       when the allocated rung cannot answer, the creation pauses (state preserved) */
    const strict = isStrictCreativeOperation(currentAiOperation());
    try {
      const done = await raceSlow(run(primary), patience);
      /* a sky that answers with nothing (a safety block, an empty
         candidate) has not answered: the second sky carries the words
         instead of the visitor meeting a 502 */
      if (!completionHasWords(done)) {
        if (strict) throw new CreativeModelUnavailableError("The creative model returned no words; the creation is paused.");
        return run(fallback);
      }
      return done;
    } catch (err) {
      if (strict && !isAbortError(err)) {
        if (err instanceof CreativeModelUnavailableError) throw err;
        throw new CreativeModelUnavailableError();
      }
      /* the slow sky falls to the second exactly like a refused one.
         Any other failure of the primary (a 400 for an unsupported
         parameter, a blocked prompt, a 502) also falls to the second
         — only the visitor's own cancellation is never retried. */
      if (isAbortError(err)) throw err;
      return run(fallback);
    }
  };
  return {
    chat: {
      completions: {
        create: (params: ChatParams) =>
          withFallback(
            (sky) => sky.chat.completions.create(withTier(params)),
            slowSkyPatience(params.max_tokens),
            params.tier,
            params.zai === true
          ),
        createVision: (params: ChatParams) =>
          withFallback(
            (sky) => sky.chat.completions.createVision(withTier(params)),
            slowSkyPatience(params.max_tokens),
            params.tier,
            params.zai === true
          ),
        /* the stream rides the PRIMARY sky; when it refuses to open (a
           spent quota above all) the second sky streams the answer */
        ...(primary.chat.completions.createStream
          ? {
              createStream: async (params: ChatParams) => {
                const t = withTier(params);
                /* an unassigned workspace (or an ask pinned to Z.ai) streams from Z.ai as before */
                if ((params.zai === true || !t.tier) && fallback.chat.completions.createStream) {
                  return fallback.chat.completions.createStream(t);
                }
                /* a manuscript is never handed to another model (the creative law) */
                const second = fallback.chat.completions.createStream;
                if (!second || isStrictCreativeOperation(currentAiOperation())) {
                  return primary.chat.completions.createStream!(t);
                }
                /* the first sky's credit is spent and every server knows it: nobody waits for one more refusal */
                if (await (await import("@/lib/server/house-signals")).closedDoors().then((d) => d.gemini, () => false)) return second(t);
                return openStreamWithFallback(
                  () => primary.chat.completions.createStream!(t),
                  () => second(t),
                  streamRest,
                  { isAbort: isAbortError }
                );
              },
            }
          : {}),
      },
    },
    audio: audioFrom.audio,
  };
}

/* the bridge */

export default class ZAI {
  /* the sky, remembered — the bridge is raised ONCE per process and
     every channel after that simply walks across it. Rebuilding the
     provider chain on every request made each first word wait for a
     sky that already stood; the cache hands the standing sky over in
     the same breath. A fallen sky is forgotten so it can be raised
     again on the next ask. */
  private static sky: Promise<ZAIClient> | null = null;

  static create(): Promise<ZAIClient> {
    if (!ZAI.sky) {
      ZAI.sky = ZAI.build().catch((err) => {
        ZAI.sky = null;
        throw err;
      });
    }
    return ZAI.sky;
  }

  /* THE HOUSE'S OWN TONGUE — every language, Albanian included, is
     answered by the house's own Z.ai brains. No visitor's tongue buys
     a foreign sky: one house, one line of words. The language argument
     remains part of the door's shape (callers pass it), but it no
     longer chooses a sky. */
  static async createPreferred(_language?: string): Promise<ZAIClient> {
    return ZAI.create();
  }

  /* THE OUTSIDE CALLERS' WORDS (BridgeX — API and MCP, 2026-12-16): Z.ai alone unless the founder's Exchange setting lets outside
     callers reach Gemini (externalGeminiAllowed). Never the house's Gemini-first chain by accident. */
  static async createExternal(allowGemini: boolean): Promise<ZAIClient> {
    if (allowGemini) return ZAI.createMirror();
    const zaiCfg = zaiCloudConfig();
    if (zaiCfg) return new CloudBackend(zaiCfg);
    if (!process.env.VERCEL) return atelierBackend();
    throw new Error("No AI provider is configured on this deployment.");
  }

  /* THE LIVING MIRROR'S WORDS — Gemini first, Z.ai behind it; with no Gemini key the house's usual sky answers as before. */
  static async createMirror(language?: string): Promise<ZAIClient> {
    const gemini = geminiCloudConfig(true);
    if (!gemini) return ZAI.createPreferred(language);
    const gemSky = new CloudBackend(gemini);
    const zaiCfg = zaiCloudConfig();
    if (zaiCfg) {
      const zaiSky = new CloudBackend(zaiCfg);
      return chainChatBackends(gemSky, zaiSky, zaiSky);
    }
    return gemSky;
  }

  private static async build(): Promise<ZAIClient> {
    const provider = resolveProvider();
    /* Gemini first, Z.ai behind it (only when the keeper has switched
       it on and named the model — see geminiCloudConfig) */
    const gemini = geminiCloudConfig();
    if (gemini) {
      const gemSky = new CloudBackend(gemini);
      const zaiCfg = zaiCloudConfig();
      if (zaiCfg) {
        const zaiSky = new CloudBackend(zaiCfg);
        return chainChatBackends(gemSky, zaiSky, zaiSky);
      }
      return gemSky;
    }
    if (provider === "zai-cloud") {
      const cfg = zaiCloudConfig();
      if (cfg) {
        /* one sky, no second brain — when Z.ai's quota is spent the
           honest word is spoken, and the keeper tends the purse.
           The voice never rode a foreign sky and the words never
           will. (OpenAI was removed from every chat chain long ago
           — its one duty is the call's spoken voice.) */
        return new CloudBackend(cfg);
      }
    }
    if (!process.env.VERCEL) {
      /* the atelier — and, when the laboratory holds a cloud key, the
         quiet second sky behind it for the exhausted-quota moments.
         The second sky is Z.ai's own cloud — the words' law allows
         no other hand. */
      const atelier = await atelierBackend();
      const secondSky = zaiCloudConfig();
      if (secondSky) {
        return chainChatBackends(atelier, new CloudBackend(secondSky));
      }
      return atelier;
    }
    /* the cloud can only live from a Z.ai key — say so plainly, and
       name only the sky the house allows. */
    throw new Error(
      "No AI provider is configured on this deployment. Add ZAI_API_KEY (Z.ai — the same GLM brains as the laboratory) in Vercel → Settings → Environment Variables, then redeploy."
    );
  }
}

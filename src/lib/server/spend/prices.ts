/* ------------------------------------------------------------------ */
/*  WHAT THE PROVIDERS CHARGE — list prices, each with its source and  */
/*  the day it was read. Pure: no database, no network.                */
/*  A text price saved by the founder in the price book beats these.   */
/*  A model that is not here has NO price: while the budget is         */
/*  enforced it may not be called, so nothing can be spent unseen.     */
/*  All money is in micro-USD ($1 = 1,000,000).                        */
/* ------------------------------------------------------------------ */

export const SPEND_KINDS = ["text", "image", "music", "asr", "tts", "live"] as const;
export type SpendKind = (typeof SPEND_KINDS)[number];

export type Price =
  /** micro-USD per 1M tokens */
  | { per: "token"; in: number; out: number; cached?: number }
  /** micro-USD per finished piece (a picture, a song) */
  | { per: "piece"; micro: number }
  /** micro-USD per second (of sound, of a call, of a graphics card) */
  | { per: "second"; micro: number }
  /** micro-USD per 1M characters */
  | { per: "char"; micro: number };

interface Row { kind: SpendKind; provider: string; model: RegExp; price: Price; source: string; read: string; from?: string; until?: string }

const GOOGLE = "https://aistudio.google.com/docs/pricing";
const ZAI = "https://docs.z.ai/guides/overview/pricing";
const OPENAI = "https://developers.openai.com/api/docs/pricing";
const READ = "2026-12-29";
const D = 1_000_000;

export const PRICE_LIST: Row[] = [
  /* words */
  { kind: "text", provider: "gemini", model: /^gemini-3\.5-flash$/, price: { per: "token", in: 1.5 * D, out: 9 * D, cached: 0.15 * D }, source: GOOGLE, read: READ },
  { kind: "text", provider: "gemini", model: /^gemini-3\.1-flash-lite$/, price: { per: "token", in: 0.25 * D, out: 1.5 * D, cached: 0.025 * D }, source: GOOGLE, read: READ },
  { kind: "text", provider: "zai", model: /^glm-4\.6$/, price: { per: "token", in: 0.6 * D, out: 2.2 * D, cached: 0.11 * D }, source: ZAI, read: READ },
  { kind: "text", provider: "zai", model: /^glm-4\.6v$/, price: { per: "token", in: 0.3 * D, out: 0.9 * D, cached: 0.05 * D }, source: ZAI, read: READ },
  { kind: "text", provider: "zai", model: /^glm-5\.3-flash$/, price: { per: "token", in: 0.15 * D, out: 0.5 * D, cached: 0.03 * D }, source: ZAI, read: READ },
  { kind: "text", provider: "zai", model: /^glm-(4\.5-flash|4\.7-flash|4\.6v-flash)$/, price: { per: "token", in: 0, out: 0 }, source: ZAI, read: READ },
  /* pictures */
  { kind: "image", provider: "gemini", model: /^gemini-2\.5-flash-image$/, price: { per: "piece", micro: 39_000 }, source: GOOGLE, read: READ },
  { kind: "image", provider: "gemini", model: /^gemini-3-pro-image(-preview)?$/, price: { per: "piece", micro: 134_000 }, source: GOOGLE, read: READ },
  { kind: "image", provider: "zai", model: /^glm-image$/, price: { per: "piece", micro: 15_000 }, source: ZAI, read: READ },
  /* songs */
  { kind: "music", provider: "gemini", model: /^lyria-(3\.5|3-pro-preview)$/, price: { per: "piece", micro: 80_000 }, source: GOOGLE, read: READ },
  { kind: "music", provider: "gemini", model: /^lyria-3-clip-preview$/, price: { per: "piece", micro: 40_000 }, source: GOOGLE, read: READ },
  /* one A10 card with about 2 cores and 20 GiB beside it (services/songs/app.py): $0.000275 + $0.0000262 + $0.0000444 a second */
  { kind: "music", provider: "modal", model: /^ace-step-1\.5$/, price: { per: "second", micro: 346 }, source: "https://modal.com/pricing", read: READ },
  /* the house's own voices: a T4, an L4 or, when neither is free, an A10 card (counted as the A10) with 2 cores and 4 GiB (services/voice/app.py) */
  { kind: "tts", provider: "modal", model: /^kokoro-82m$/, price: { per: "second", micro: 311 }, source: "https://modal.com/pricing", read: READ },
  /* the house's own painter: an L40S or, when none is free, an A100 card (counted as the 40 GB one) with 2 cores and about 32 GiB (services/pictures/app.py) */
  { kind: "image", provider: "modal", model: /^z-image-turbo$/, price: { per: "second", micro: 705 }, source: "https://modal.com/pricing", read: READ },
  /* the house's own ear: a T4, an L4 or, when neither is free, an A10 card (counted as the A10) with 2 cores and 8 GiB (services/ear/app.py) */
  { kind: "asr", provider: "modal", model: /^whisper-large-v3$/, price: { per: "second", micro: 320 }, source: "https://modal.com/pricing", read: READ },
  /* speech to text: about $0.0024 a minute */
  { kind: "asr", provider: "zai", model: /^glm-asr(-2512)?$/, price: { per: "second", micro: 40 }, source: ZAI, read: READ },
  /* reading aloud. Google's introductory price ends with 2026 */
  { kind: "tts", provider: "gemini", model: /^gemini-3\.8-flash-tts$/, price: { per: "token", in: 0.5 * D, out: 9 * D }, source: GOOGLE, read: READ, until: "2027-01-01" },
  { kind: "tts", provider: "gemini", model: /^gemini-3\.8-flash-tts$/, price: { per: "token", in: 1 * D, out: 18 * D }, source: GOOGLE, read: READ, from: "2027-01-01" },
  { kind: "tts", provider: "gemini", model: /^gemini-2\.5-flash-preview-tts$/, price: { per: "token", in: 0.5 * D, out: 10 * D }, source: GOOGLE, read: READ },
  { kind: "tts", provider: "gemini", model: /^gemini-2\.5-pro-preview-tts$/, price: { per: "token", in: 1 * D, out: 20 * D }, source: GOOGLE, read: READ },
  { kind: "tts", provider: "openai", model: /^gpt-4o-mini-tts/, price: { per: "second", micro: 250 }, source: OPENAI, read: READ },
  { kind: "tts", provider: "openai", model: /^tts-1$/, price: { per: "char", micro: 15 * D }, source: OPENAI, read: READ },
  /* live calls: $0.005 in + $0.018 out a minute when both sides are open */
  { kind: "live", provider: "gemini", model: /^gemini-3\.8-live$/, price: { per: "second", micro: 384 }, source: GOOGLE, read: READ },
];

/** zai-cloud, zai-sdk and zai are one provider */
export const spendProvider = (p: string): string => (p.startsWith("zai") ? "zai" : p);

export function listPrice(kind: SpendKind, provider: string, model: string, at: Date = new Date()): Price | null {
  const day = at.toISOString().slice(0, 10);
  const p = spendProvider(provider);
  return PRICE_LIST.find((r) => r.kind === kind && r.provider === p && r.model.test(model) && (!r.from || day >= r.from) && (!r.until || day < r.until))?.price ?? null;
}

export interface Units { in?: number; cached?: number; out?: number; pieces?: number; seconds?: number; chars?: number }

const n = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

/** what these units cost, rounded up to a whole micro-dollar */
export function priceOf(p: Price, u: Units): number {
  switch (p.per) {
    case "token": {
      const cached = Math.min(n(u.cached), n(u.in));
      return Math.ceil(((n(u.in) - cached) * p.in + cached * (p.cached ?? p.in) + n(u.out) * p.out) / D - 1e-9);
    }
    case "piece": return Math.ceil(n(u.pieces) * p.micro);
    case "second": return Math.ceil(n(u.seconds) * p.micro - 1e-9);
    case "char": return Math.ceil((n(u.chars) * p.micro) / D - 1e-9);
  }
}

export const isFree = (p: Price): boolean => (p.per === "token" ? p.in === 0 && p.out === 0 : p.micro === 0);

/* ---- guesses made before a call: always on the high side, so the hold covers the bill ---- */

/** Latin letters: about 3 a token (really 4); every other script: one token a letter */
export function tokensAtMost(text: string): number {
  let ascii = 0;
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) < 0x250) ascii++;
  return Math.ceil(ascii / 3) + (text.length - ascii);
}
/** Latin letters: about 4 a token; other scripts: about 1.5 letters a token */
export function tokensAbout(text: string): number {
  let ascii = 0;
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) < 0x250) ascii++;
  return Math.ceil(ascii / 4 + (text.length - ascii) / 1.5);
}

export function messagesText(messages: unknown): { text: string; pictures: number } {
  let text = "";
  let pictures = 0;
  for (const m of Array.isArray(messages) ? messages : []) {
    const c = (m as { content?: unknown })?.content;
    if (typeof c === "string") text += c;
    else if (Array.isArray(c))
      for (const p of c) {
        const part = p as { type?: unknown; text?: unknown };
        if (typeof part?.text === "string") text += part.text;
        else if (part?.type) pictures++;
      }
  }
  return { text, pictures };
}

/** the most one written answer can use. A picture shown to the model counts as 2,000 tokens. */
export function textUnitsAtMost(messages: unknown, maxTokens?: number): Units {
  const { text, pictures } = messagesText(messages);
  return { in: tokensAtMost(text) + pictures * 2_000, out: maxTokens && maxTokens > 0 ? maxTokens : 8_192 };
}

/** the slowest reader speaks about 8 letters a second; Google counts 25 sound tokens a second */
export const speechSecondsAtMost = (chars: number): number => Math.ceil(chars / 8) + 2;
export const SOUND_TOKENS_PER_SECOND = 25;

import ZAI from "@/lib/zai-client";
import { generateImage } from "@/lib/image-engine";
import { estimateTokens } from "@/lib/server/usage";
import { STATELESS_PREFIX } from "@/lib/server/access";
import { db } from "@/lib/db";

/* ================================================================== */
/*  THE PROVIDER ATELIER — the M.E. abstraction over the house skies.  */
/*                                                                     */
/*  The runtime never calls a model directly. It asks the registry     */
/*  for an adapter of the right kind, and the adapter speaks to the    */
/*  sky. The FIRST and only adapter is the house bridge itself         */
/*  (`@/lib/zai-client` — ZAI.create(), the same client every room     */
/*  already trusts); the image kind rides the house image engine       */
/*  (`@/lib/image-engine`), exactly the brushes the atelier uses.      */
/*                                                                     */
/*  Laws of this atelier:                                              */
/*  - the adapter WRAPS the house client — it never replaces it;       */
/*  - credentials stay in the environment, server-side only, and are   */
/*    never logged, echoed, or stored;                                 */
/*  - every invocation is bounded by a timeout (60 s default);         */
/*  - every invocation gets ONE quiet retry on the same provider       */
/*    before it fails gracefully;                                      */
/*  - `invoke()` NEVER throws — it returns { ok: false, error };       */
/*  - every invocation is witnessed in UsageEvent (operation prefixed  */
/*    "me." so the cost ledger can tell the runtime's breaths apart).  */
/* ================================================================== */

export type ProviderKind = "text" | "image" | "audio" | "transcription";

export interface ProviderManifest {
  id: string;
  kinds: ProviderKind[];
  /** Kinds this adapter is the house default for. */
  defaultFor: string[];
  /** False after repeated consecutive failures — resolveFor still
   *  falls back to it when nothing healthy remains. */
  healthy: boolean;
}

export interface ProviderInvocation {
  kind: ProviderKind;
  /** Operation name WITHOUT the "me." prefix — the ledger adds it. */
  operation: string;
  userId?: string | null;
  input: Record<string, unknown>;
  timeoutMs?: number;
  correlationId?: string | null;
}

export interface ProviderUsage {
  inputTokens?: number;
  outputTokens?: number;
}

export interface ProviderResult<T = unknown> {
  ok: boolean;
  provider: string;
  data?: T;
  error?: string;
  latencyMs: number;
  usage?: ProviderUsage;
}

/** What the "text" kind returns — the completed words. */
export interface TextProviderData {
  text: string;
}

/** What the "image" kind returns — the house painting record. */
export interface ImageProviderData {
  url: string;
  revisedPrompt: string | null;
  originalPrompt: string;
  engine: string;
}

/** What the "audio" kind returns — the spoken words, base64-wrapped. */
export interface AudioProviderData {
  audioBase64: string;
  byteLength: number;
}

/** What the "transcription" kind returns — the heard words. */
export interface TranscriptionProviderData {
  text: string;
}

export interface ProviderAdapter {
  readonly id: string;
  manifest(): ProviderManifest;
  supports(kind: ProviderKind): boolean;
  invoke<T = unknown>(inv: ProviderInvocation): Promise<ProviderResult<T>>;
}

/* ------------------------- the shared craft ------------------------ */

const DEFAULT_TIMEOUT_MS = 60_000;
const MAX_TIMEOUT_MS = 300_000;
const UNHEALTHY_AFTER = 4; // consecutive failures close the health lamp

/** One bounded breath — the promise must answer inside `ms` or lose. */
function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`)),
      ms
    );
    p.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function errorMessage(e: unknown): string {
  return (e instanceof Error ? e.message : String(e)).slice(0, 400);
}

/** The cost witness — a UsageEvent row per invocation, best-effort,
 *  never allowed to break the act it witnesses. */
async function recordProviderUsage(
  inv: ProviderInvocation,
  providerId: string,
  result: Pick<ProviderResult, "ok" | "error" | "latencyMs" | "usage">
): Promise<void> {
  if (!inv.userId || inv.userId.startsWith(STATELESS_PREFIX)) return;
  try {
    await db.usageEvent.create({
      data: {
        userId: inv.userId,
        operation: `me.${inv.operation}`.slice(0, 60),
        provider: providerId.slice(0, 40),
        inputTokens: result.usage?.inputTokens ?? null,
        outputTokens: result.usage?.outputTokens ?? null,
        creditsCharged: 0, // the free law — the laboratory charges nothing
        latencyMs: Math.round(result.latencyMs),
        success: result.ok,
        error: result.ok ? null : (result.error ?? "provider_error").slice(0, 300),
      },
    });
  } catch {
    /* a missing witness never stops the work */
  }
}

/** Narrow unknown input into OpenAI-style chat messages. */
function coerceMessages(input: Record<string, unknown>):
  | { ok: true; messages: { role: string; content: string }[] }
  | { ok: false; error: string } {
  const raw = input.messages;
  if (Array.isArray(raw)) {
    const messages: { role: string; content: string }[] = [];
    for (const m of raw) {
      if (typeof m !== "object" || m === null) continue;
      const role = (m as { role?: unknown }).role;
      const content = (m as { content?: unknown }).content;
      if (typeof content !== "string") continue;
      const safeRole =
        role === "assistant" || role === "system" ? role : "user";
      messages.push({ role: safeRole, content: content.slice(0, 24_000) });
    }
    if (messages.length === 0) {
      return { ok: false, error: "messages carried no usable content" };
    }
    return { ok: true, messages: messages.slice(-30) };
  }
  const prompt = typeof input.prompt === "string" ? input.prompt.trim() : "";
  if (!prompt) {
    return { ok: false, error: "text kind needs prompt or messages" };
  }
  const system = typeof input.system === "string" ? input.system.trim() : "";
  const messages: { role: string; content: string }[] = [];
  if (system) messages.push({ role: "system", content: system.slice(0, 8_000) });
  messages.push({ role: "user", content: prompt.slice(0, 24_000) });
  return { ok: true, messages };
}

/* ---------------------- the house adapter -------------------------- */

/**
 * The one concrete adapter today: the house provider bridge.
 * text → ZAI.create().chat.completions.create (the exact pattern the
 * rooms use); image → the house image engine (CogView / DALL·E behind
 * the atelier's own fallback chain); audio → the house voice (TTS);
 * transcription → the house ear (ASR).
 */
export class ZaiProviderAdapter implements ProviderAdapter {
  readonly id = "zai";
  private consecutiveFailures = 0;

  private get healthy(): boolean {
    return this.consecutiveFailures < UNHEALTHY_AFTER;
  }

  manifest(): ProviderManifest {
    return {
      id: this.id,
      kinds: ["text", "image", "audio", "transcription"],
      defaultFor: ["text", "image", "audio", "transcription"],
      healthy: this.healthy,
    };
  }

  supports(kind: ProviderKind): boolean {
    return (
      kind === "text" ||
      kind === "image" ||
      kind === "audio" ||
      kind === "transcription"
    );
  }

  private note(ok: boolean): void {
    if (ok) this.consecutiveFailures = 0;
    else this.consecutiveFailures += 1;
  }

  async invoke<T = unknown>(inv: ProviderInvocation): Promise<ProviderResult<T>> {
    if (!this.supports(inv.kind)) {
      return {
        ok: false,
        provider: this.id,
        error: `provider ${this.id} does not serve kind "${inv.kind}"`,
        latencyMs: 0,
      };
    }
    const timeoutMs = Math.min(
      Math.max(inv.timeoutMs ?? DEFAULT_TIMEOUT_MS, 1_000),
      MAX_TIMEOUT_MS
    );

    const started = Date.now();
    let attempt: ProviderResult<T> = await this.attemptOnce<T>(inv, timeoutMs);
    if (!attempt.ok && attempt.error !== "NO_RETRY") {
      /* one quiet retry on the same provider, then fail gracefully */
      attempt = await this.attemptOnce<T>(inv, timeoutMs);
    }
    const latencyMs = Date.now() - started;
    const result: ProviderResult<T> = { ...attempt, provider: this.id, latencyMs };
    this.note(result.ok);
    await recordProviderUsage(inv, this.id, result);
    return result;
  }

  /** One attempt; `NO_RETRY` marks contract errors a retry cannot mend. */
  private async attemptOnce<T>(
    inv: ProviderInvocation,
    timeoutMs: number
  ): Promise<ProviderResult<T>> {
    try {
      switch (inv.kind) {
        case "text":
          return await this.invokeText<T>(inv, timeoutMs);
        case "image":
          return await this.invokeImage<T>(inv, timeoutMs);
        case "audio":
          return await this.invokeAudio<T>(inv, timeoutMs);
        case "transcription":
          return await this.invokeTranscription<T>(inv, timeoutMs);
      }
    } catch (e) {
      const msg = errorMessage(e);
      return {
        ok: false,
        provider: this.id,
        error: msg.includes("NO_RETRY") ? "NO_RETRY" : msg,
        latencyMs: 0,
      };
    }
  }

  private async invokeText<T>(
    inv: ProviderInvocation,
    timeoutMs: number
  ): Promise<ProviderResult<T>> {
    const messages = coerceMessages(inv.input);
    if (!messages.ok) {
      return { ok: false, provider: this.id, error: "NO_RETRY", latencyMs: 0 };
    }
    const temperature =
      typeof inv.input.temperature === "number" &&
      Number.isFinite(inv.input.temperature)
        ? Math.min(Math.max(inv.input.temperature, 0), 2)
        : 0.6;
    const maxTokens =
      typeof inv.input.maxTokens === "number" &&
      Number.isFinite(inv.input.maxTokens)
        ? Math.min(Math.max(Math.trunc(inv.input.maxTokens), 64), 4_000)
        : 900;

    const zai = await ZAI.create();
    const completion = await withTimeout(
      zai.chat.completions.create({
        messages: messages.messages,
        thinking: { type: "disabled" },
        temperature,
        max_tokens: maxTokens,
      }),
      timeoutMs,
      "zai text"
    );
    const text = (completion.choices?.[0]?.message?.content ?? "").trim();
    if (!text) {
      return { ok: false, provider: this.id, error: "the sky returned silence", latencyMs: 0 };
    }
    const inputTokens = messages.messages.reduce(
      (sum, m) => sum + estimateTokens(m.content),
      0
    );
    return {
      ok: true,
      provider: this.id,
      data: { text } as T,
      latencyMs: 0,
      usage: { inputTokens, outputTokens: estimateTokens(text) },
    };
  }

  private async invokeImage<T>(
    inv: ProviderInvocation,
    timeoutMs: number
  ): Promise<ProviderResult<T>> {
    const prompt =
      typeof inv.input.prompt === "string" ? inv.input.prompt.trim() : "";
    if (!prompt) {
      return { ok: false, provider: this.id, error: "NO_RETRY", latencyMs: 0 };
    }
    const size = typeof inv.input.size === "string" ? inv.input.size : undefined;
    const quality = inv.input.quality === "hd" ? "hd" : "standard";
    const img = await withTimeout(
      generateImage(prompt, { size, quality }),
      timeoutMs,
      "zai image"
    );
    if (!img) {
      return { ok: false, provider: this.id, error: "no brush painted the canvas", latencyMs: 0 };
    }
    return {
      ok: true,
      provider: this.id,
      data: {
        url: img.url,
        revisedPrompt: img.revisedPrompt,
        originalPrompt: img.originalPrompt,
        engine: img.engine,
      } as T,
      latencyMs: 0,
    };
  }

  private async invokeAudio<T>(
    inv: ProviderInvocation,
    timeoutMs: number
  ): Promise<ProviderResult<T>> {
    const text = typeof inv.input.text === "string" ? inv.input.text.trim() : "";
    if (!text) {
      return { ok: false, provider: this.id, error: "NO_RETRY", latencyMs: 0 };
    }
    const voice =
      typeof inv.input.voice === "string" && inv.input.voice.trim()
        ? inv.input.voice.trim()
        : "xiaochen"; // the house voice
    const speed =
      typeof inv.input.speed === "number" && Number.isFinite(inv.input.speed)
        ? Math.min(Math.max(inv.input.speed, 0.5), 2)
        : undefined;

    const zai = await ZAI.create();
    const res = await withTimeout(
      zai.audio.tts.create({
        input: text.slice(0, 4_000),
        voice,
        ...(speed !== undefined ? { speed } : {}),
      }),
      timeoutMs,
      "zai audio"
    );
    const buffer = await res.arrayBuffer();
    if (buffer.byteLength === 0) {
      return { ok: false, provider: this.id, error: "the voice returned silence", latencyMs: 0 };
    }
    return {
      ok: true,
      provider: this.id,
      data: {
        audioBase64: Buffer.from(buffer).toString("base64"),
        byteLength: buffer.byteLength,
      } as T,
      latencyMs: 0,
    };
  }

  private async invokeTranscription<T>(
    inv: ProviderInvocation,
    timeoutMs: number
  ): Promise<ProviderResult<T>> {
    const fileBase64 =
      typeof inv.input.fileBase64 === "string" ? inv.input.fileBase64 : "";
    if (!fileBase64) {
      return { ok: false, provider: this.id, error: "NO_RETRY", latencyMs: 0 };
    }
    const mime =
      typeof inv.input.mime === "string" && inv.input.mime.trim()
        ? inv.input.mime.trim()
        : undefined;

    const zai = await ZAI.create();
    const heard = await withTimeout(
      zai.audio.asr.create({
        file_base64: fileBase64,
        ...(mime ? { mime } : {}),
      }),
      timeoutMs,
      "zai transcription"
    );
    const text = (heard.text ?? "").trim();
    if (!text) {
      return { ok: false, provider: this.id, error: "the ear heard nothing", latencyMs: 0 };
    }
    return {
      ok: true,
      provider: this.id,
      data: { text } as T,
      latencyMs: 0,
      usage: { outputTokens: estimateTokens(text) },
    };
  }
}

/* -------------------------- the registry --------------------------- */

const providerRegistry = new Map<string, ProviderAdapter>();

export function registerProvider(adapter: ProviderAdapter): void {
  if (!providerRegistry.has(adapter.id)) {
    providerRegistry.set(adapter.id, adapter);
  }
}

export function listProviders(): ProviderManifest[] {
  return Array.from(providerRegistry.values(), (a) => a.manifest());
}

/**
 * Capability matching with healthy-first ordering and a fallback order:
 * adapters serving `kind` as their default come first, then the healthy
 * ones, then registration order. Throws when NO adapter serves the kind —
 * the caller (core) converts that into a graceful task failure.
 */
export function resolveFor(kind: ProviderKind): ProviderAdapter {
  const candidates = Array.from(providerRegistry.values()).filter((a) =>
    a.supports(kind)
  );
  if (candidates.length === 0) {
    throw new Error(`no provider serves kind "${kind}"`);
  }
  candidates.sort((a, b) => {
    const aDefault = a.manifest().defaultFor.includes(kind) ? 0 : 1;
    const bDefault = b.manifest().defaultFor.includes(kind) ? 0 : 1;
    if (aDefault !== bDefault) return aDefault - bDefault;
    const aHealthy = a.manifest().healthy ? 0 : 1;
    const bHealthy = b.manifest().healthy ? 0 : 1;
    return aHealthy - bHealthy;
  });
  return candidates[0];
}

/** One-shot convenience: resolve and invoke, never throwing. */
export async function invokeProvider<T = unknown>(
  inv: ProviderInvocation
): Promise<ProviderResult<T>> {
  const started = Date.now();
  let adapter: ProviderAdapter;
  try {
    adapter = resolveFor(inv.kind);
  } catch (e) {
    return {
      ok: false,
      provider: "none",
      error: errorMessage(e),
      latencyMs: Date.now() - started,
    };
  }
  return adapter.invoke<T>(inv);
}

/* ------------------- the house adapter stands ready ---------------- */

registerProvider(new ZaiProviderAdapter());

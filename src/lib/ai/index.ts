/* ------------------------------------------------------------------ */
/*  THE AI LAYER — Gemini first, Claude as fallback.                   */
/*  Env: GEMINI_API_KEY, ANTHROPIC_API_KEY. Nothing else is read.      */
/*  Rooms import { generateText, generateImage } from "@/lib/ai".      */
/* ------------------------------------------------------------------ */

export type Provider = "gemini" | "claude";

const GEMINI_TEXT = process.env.GEMINI_TEXT_MODEL || "gemini-3.5-flash";
const GEMINI_IMAGE = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";
const CLAUDE_TEXT = process.env.CLAUDE_TEXT_MODEL || "claude-sonnet-5-5";

export const geminiConfigured = () => !!process.env.GEMINI_API_KEY;
export const claudeConfigured = () => !!process.env.ANTHROPIC_API_KEY;

export interface TextOptions {
  provider?: Provider;
  system?: string;
  maxTokens?: number;
  temperature?: number;
}

export async function generateText(prompt: string, opts: TextOptions = {}): Promise<{ text: string; provider: Provider }> {
  const order: Provider[] = opts.provider ? [opts.provider] : ["gemini", "claude"];
  let last: unknown = new Error("no AI provider configured");
  for (const p of order) {
    try {
      if (p === "gemini" && geminiConfigured()) return { text: await geminiText(prompt, opts), provider: p };
      if (p === "claude" && claudeConfigured()) return { text: await claudeText(prompt, opts), provider: p };
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

async function geminiText(prompt: string, o: TextOptions): Promise<string> {
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_TEXT}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
      body: JSON.stringify({
        ...(o.system ? { systemInstruction: { parts: [{ text: o.system }] } } : {}),
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: o.maxTokens ?? 2048, temperature: o.temperature ?? 0.8 },
      }),
    }
  );
  if (!r.ok) throw new Error(`gemini ${r.status}`);
  const j = await r.json();
  return (j.candidates?.[0]?.content?.parts ?? []).map((x: { text?: string }) => x.text ?? "").join("");
}

async function claudeText(prompt: string, o: TextOptions): Promise<string> {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: CLAUDE_TEXT,
      max_tokens: o.maxTokens ?? 2048,
      ...(o.system ? { system: o.system } : {}),
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!r.ok) throw new Error(`claude ${r.status}`);
  const j = await r.json();
  return (j.content ?? []).map((x: { text?: string }) => x.text ?? "").join("");
}

/** Image via Gemini. Returns a data: URL, or null when unavailable. */
export async function generateImage(prompt: string, _opts: { size?: string } = {}): Promise<{ url: string } | null> {
  if (!geminiConfigured()) return null;
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_IMAGE}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }),
    }
  );
  if (!r.ok) return null;
  const j = await r.json();
  for (const part of j.candidates?.[0]?.content?.parts ?? []) {
    const d = part.inlineData ?? part.inline_data;
    if (d?.data) return { url: `data:${d.mime_type ?? d.mimeType ?? "image/png"};base64,${d.data}` };
  }
  return null;
}

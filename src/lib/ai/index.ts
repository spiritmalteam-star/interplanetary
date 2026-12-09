/* ------------------------------------------------------------------ */
/*  THE AI LAYER — two providers only: Gemini and OpenAI.              */
/*  Env: GEMINI_API_KEY, OPENAI_API_KEY. Nothing else is read.         */
/*  Rooms import { generateText, generateImage } from "@/lib/ai".      */
/* ------------------------------------------------------------------ */

export type Provider = "gemini" | "openai";

const GEMINI_TEXT = process.env.GEMINI_TEXT_MODEL || "gemini-3.5-flash";
const GEMINI_IMAGE = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";
const OPENAI_TEXT = process.env.OPENAI_TEXT_MODEL || "gpt-5.5";

export const geminiConfigured = () => !!process.env.GEMINI_API_KEY;
export const openaiConfigured = () => !!process.env.OPENAI_API_KEY;

export interface TextOptions {
  provider?: Provider;
  system?: string;
  maxTokens?: number;
  temperature?: number;
}

export async function generateText(prompt: string, opts: TextOptions = {}): Promise<{ text: string; provider: Provider }> {
  const order: Provider[] = opts.provider ? [opts.provider] : ["gemini", "openai"];
  let last: unknown = new Error("no AI provider configured");
  for (const p of order) {
    try {
      if (p === "gemini" && geminiConfigured()) return { text: await geminiText(prompt, opts), provider: p };
      if (p === "openai" && openaiConfigured()) return { text: await openaiText(prompt, opts), provider: p };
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

async function openaiText(prompt: string, o: TextOptions): Promise<string> {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: OPENAI_TEXT,
      messages: [...(o.system ? [{ role: "system", content: o.system }] : []), { role: "user", content: prompt }],
      max_completion_tokens: o.maxTokens ?? 2048,
    }),
  });
  if (!r.ok) throw new Error(`openai ${r.status}`);
  const j = await r.json();
  return j.choices?.[0]?.message?.content ?? "";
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

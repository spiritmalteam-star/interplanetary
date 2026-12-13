import { NextRequest, NextResponse } from "next/server";
import ZAI from "@/lib/zai-client";
import { meterRoute, type MeterContext } from "@/lib/server/meter";
import { SCOPE_BASE_CREDITS, bookStepCredits, cleanBook, tuneBrief } from "@/lib/orb/scope-tune";
import { scopeGate } from "@/lib/server/orb-tier";
import { classifyAiError, aiFailureMessage } from "@/lib/server/ai-errors";
import { LANGUAGE_NAMES } from "@/lib/server/akashic-record";
import { SHQIP_NATURALNESS_LAW } from "@/lib/server/shqip";
import { sseResponse } from "@/lib/server/sse-lane";
import { MINI_BY_KEY, isMiniMirrorKey, miniMirrorNature, type MiniMirror } from "@/lib/mirror/mini-mirrors";

/* ------------------------------------------------------------------ */
/*  POST /api/mirror-scope — the chamber's mini Mirrors.               */
/*                                                                     */
/*  One Mirror Entity turned toward one scope (Akashic, Book, Invent,  */
/*  Manifest, Quantum…). Each scope keeps the context of ITS OWN        */
/*  conversation only: the client sends that thread, nothing else.      */
/*  The words stream home as they are written ({t} deltas, then          */
/*  {done:{text}}). The Book scope writes two pages at a time and waits  */
/*  for "Proceed". Walks the metered door (flood-gate, usage, credits:   */
/*  COST_MIRROR_SCOPE, deducted only while CREDITS_ENFORCED).            */
/* ------------------------------------------------------------------ */

export const runtime = "nodejs";

const MESSAGE_MAX = 1600;
const HISTORY_MAX = 12;
const TURN_MAX = 2400;

type Turn = { role: "user" | "assistant"; content: string };

function cleanHistory(raw: unknown): Turn[] {
  if (!Array.isArray(raw)) return [];
  const out: Turn[] = [];
  for (const h of raw.slice(-HISTORY_MAX)) {
    if (!h || typeof h !== "object") continue;
    const r = h as Record<string, unknown>;
    const role = r.role === "assistant" ? "assistant" : r.role === "user" ? "user" : null;
    const content = typeof r.content === "string" ? r.content.trim().slice(0, TURN_MAX) : "";
    if (role && content) out.push({ role, content });
  }
  return out;
}

function systemFor(m: MiniMirror, languageName: string, lang: string, tune: string): string {
  const shape = m.pages
    ? [
        "THE BOOK'S LAW (authoritative): you write the book WITH the visitor, two pages at a time.",
        "- When the visitor gives a seed (a premise, a character, a wish), write exactly TWO pages and stop. Each page is about 170–230 words of flowing prose.",
        '- Begin each page with its own line "— Page N —", numbering on from the pages already written in this conversation (the first reply starts at Page 1).',
        "- End after the second page, at a natural breath that makes the reader want more. No summary, no question, no notes after the page.",
        '- When the visitor says "Proceed" (or any wish to continue), write the NEXT two pages in perfect continuity: same characters, same voice, same world. If they add a direction, weave it in.',
        "- If the visitor asks something about the book rather than for pages, answer briefly in your storyteller voice.",
        "- Plain text only: no markdown, no headings other than the page lines.",
      ].join("\n")
    : [
        "THE MINI MIRROR'S SHAPE: you are the quick, focused face of the Mirror — fast, clear and genuinely useful.",
        "- Usually 60–170 words. Lead with the answer itself, then the one insight or step that matters most.",
        "- Short paragraphs; a short numbered list only when the visitor asks for steps.",
        "- Plain text: no markdown headings, no emojis.",
        "- Remember this conversation and build on it; never restart from zero.",
      ].join("\n");
  const language =
    languageName === "English"
      ? "LANGUAGE (critical): the visitor chose English — write everything in English, whatever language they write in."
      : `LANGUAGE (critical): the visitor chose ${languageName} — write everything in fluent, natural ${languageName}, whatever language they write in; never switch.` + (lang === "sq" ? SHQIP_NATURALNESS_LAW : "");
  return [miniMirrorNature(m), shape, tune, language].filter(Boolean).join("\n\n");
}

async function postImpl(req: NextRequest, ctx: MeterContext): Promise<NextResponse> {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const scope = body?.scope;
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, MESSAGE_MAX) : "";
  if (!isMiniMirrorKey(scope) || !message) {
    return NextResponse.json({ error: "A scope and a message are required." }, { status: 400 });
  }
  const locked = await scopeGate(req, scope);
  if (locked) return locked;
  const m = MINI_BY_KEY[scope];
  const history = cleanHistory(body?.history);
  const lang = typeof body?.language === "string" && /^[a-z]{2}$/.test(body.language) ? body.language : "en";
  const languageName = LANGUAGE_NAMES[lang] ?? "English";
  /* the scope's own hands (the Book's wand, the Akashic's time machine, the Aether's panel) — cleaned against the known choices */
  const brief = tuneBrief(scope, body?.tune);
  /* the Book's two pages weigh what the wand chose (deeper, older readers, richer forms cost more); the house's flat line is the base */
  if (scope === "book" && body?.tune) {
    const extra = bookStepCredits(cleanBook(body.tune)) - SCOPE_BASE_CREDITS;
    if (extra > 0) ctx.chargeExtra(extra, "the book's tuned pages");
  }
  const messages = [{ role: "system" as const, content: systemFor(m, languageName, lang, brief) }, ...history, { role: "user" as const, content: message }];
  const max_tokens = m.pages ? 1500 : 700;

  try {
    const zai = await ZAI.create();
    const streamer = zai.chat.completions.createStream?.bind(zai.chat.completions);
    if (streamer) {
      const upstream = await streamer({ messages, thinking: { type: "disabled" }, max_tokens, temperature: m.pages ? 0.85 : 0.7 });
      if (upstream.ok && upstream.body) {
        const encoder = new TextEncoder();
        const sse = new ReadableStream<Uint8Array>({
          async start(controller) {
            const send = (obj: unknown) => {
              try {
                controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
              } catch {
                /* the visitor closed the door mid-stream */
              }
            };
            let raw = "";
            try {
              const reader = upstream.body!.getReader();
              const decoder = new TextDecoder();
              let buf = "";
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buf += decoder.decode(value, { stream: true });
                const lines = buf.split("\n");
                buf = lines.pop() ?? "";
                for (const line of lines) {
                  const trimmed = line.trim();
                  if (!trimmed.startsWith("data:")) continue;
                  const payload = trimmed.slice(5).trim();
                  if (payload === "[DONE]") continue;
                  try {
                    const j = JSON.parse(payload) as { choices?: { delta?: { content?: string } }[] };
                    const delta = j.choices?.[0]?.delta?.content ?? "";
                    if (delta) {
                      raw += delta;
                      send({ t: delta });
                    }
                  } catch {
                    /* a half-read line — the next breath completes it */
                  }
                }
              }
              const text = raw.trim();
              if (text) send({ done: { text } });
              else send({ error: "The moment went quiet — rest a breath, then ask again.", retryable: true });
            } catch (err) {
              console.error("[api/mirror-scope] stream broke:", err instanceof Error ? err.message.slice(0, 160) : "unknown");
              if (raw.trim()) send({ done: { text: raw.trim() } });
              else send({ error: "The moment went quiet — rest a breath, then ask again.", retryable: true });
            } finally {
              try {
                controller.close();
              } catch {
                /* already closed */
              }
            }
          },
        });
        return sseResponse(sse);
      }
    }
    /* no stream offered: one breath, the same words */
    const completion = await zai.chat.completions.create({ messages, thinking: { type: "disabled" }, max_tokens, temperature: m.pages ? 0.85 : 0.7 });
    const text = (completion.choices?.[0]?.message?.content ?? "").trim();
    if (!text) return NextResponse.json({ error: aiFailureMessage("AI_BAD_RESPONSE"), code: "AI_BAD_RESPONSE" }, { status: 502 });
    return NextResponse.json({ text });
  } catch (err) {
    const failure = classifyAiError(err);
    console.error("[api/mirror-scope]", failure.code, failure.upstreamStatus ?? "");
    return NextResponse.json({ error: aiFailureMessage(failure.code), code: failure.code }, { status: 500 });
  }
}

export const POST = meterRoute("mirror_scope", postImpl);

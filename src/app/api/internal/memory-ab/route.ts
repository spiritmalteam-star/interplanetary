import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import ZAI from "@/lib/zai-client";
import { runWithAiTrace, lastServedModelOf, lastServedProviderOf } from "@/lib/server/ai-trace";
import { activePrice } from "@/lib/server/provider-prices";
import { costMicro } from "@/lib/server/usage-parse";
import { quoteOperation } from "@/lib/economics-core";
import { ARMS, SYSTEM, buildMemoryFromPages, buildMemoryFromUnits, summarizePrompt, threadPrompt, contextFor, genPrompt, recallPrompt, judgePrompt, parseJudge, genMetrics, type Arm } from "@/lib/memory-ab";

/* THE CONTROLLED COMPARISON DOOR — internal, off by default.
   It exists so the memory mechanism can be measured on the deployment's
   OWN securely configured provider credentials, with no key ever copied
   anywhere. It answers 404 unless MEMORY_AB=on, then only to the one
   throw-away bearer MEMORY_AB_TOKEN (≥ 32 chars, constant-time compare).
   One CELL per call (generate · recall · judge), hard-capped output,
   hard-capped input, a per-instance call ceiling. It returns metrics and
   the REAL serving provider, model, reported tokens, estimated provider
   cost and the 2× shadow price — never a key. The founder turns it off
   again after the run (see FOUNDER_ACTIONS). */

const MAX_CALLS = 160;
let calls = 0;

function authorized(req: NextRequest): boolean {
  if (process.env.MEMORY_AB !== "on") return false;
  const want = process.env.MEMORY_AB_TOKEN ?? "";
  const got = req.headers.get("x-ab-token") ?? "";
  if (want.length < 32 || got.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

const str = (v: unknown, n: number) => String(v ?? "").slice(0, n);
const pagesOf = (v: unknown): string[] => (Array.isArray(v) ? v.slice(0, 120).map((p) => str(p, 3500)) : []);

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (++calls > MAX_CALLS) return NextResponse.json({ error: "call ceiling reached on this instance" }, { status: 429 });
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "bad body" }, { status: 400 });
  const task = body.task as "gen" | "recall" | "judge" | "summarize" | "thread";
  const arm = ARMS.find((a) => a === body.arm) as Arm | undefined;
  const pages = pagesOf(body.pages);
  const intention = str(body.intention, 400);
  const maxTokens = Math.min(1200, Math.max(40, Math.round(Number(body.maxTokens) || 700)));

  let user = "";
  let system = SYSTEM;
  if (task === "summarize") {
    user = summarizePrompt(str(body.chunk, 7000));
    system = "You write compact story-bible entries.";
  } else if (task === "thread") {
    const sums = Array.isArray(body.summaries) ? body.summaries.slice(0, 40).map((x: unknown) => str(x, 500)) : [];
    user = threadPrompt(sums);
    system = "You write compact story-bible entries.";
  } else if (task === "gen" || task === "recall") {
    if (!arm || pages.length < 4) return NextResponse.json({ error: "arm and pages required" }, { status: 400 });
    const q = task === "recall" ? str(body.question, 300) : "the next two pages of this story";
    const unitsIn = Array.isArray(body.units)
      ? body.units.slice(0, 40).map((u: any) => ({ title: str(u?.title, 80), summary: str(u?.summary, 420), ref: u?.ref ? str(u.ref, 60) : undefined }))
      : null;
    const mem = unitsIn?.length ? buildMemoryFromUnits(unitsIn, intention) : buildMemoryFromPages(pages, intention);
    const ctx = contextFor(arm, pages, intention, q, mem, typeof body.thread === "string" ? body.thread : undefined);
    user = task === "gen" ? genPrompt(ctx) : recallPrompt(ctx, q);
    if (task === "recall") system = "You answer questions about a book strictly from the supplied context.";
  } else if (task === "judge") {
    user = judgePrompt(str(body.prior, 3000), str(body.first, 4000), str(body.second, 4000));
    system = "You are a strict literary editor who replies with JSON only.";
  } else return NextResponse.json({ error: "unknown task" }, { status: 400 });
  if (user.length > 16000) return NextResponse.json({ error: "input over budget" }, { status: 413 });

  const started = Date.now();
  try {
    const { result, state } = await runWithAiTrace(async () => {
      const zai = await ZAI.create();
      return zai.chat.completions.create({
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
        temperature: task === "judge" ? 0 : task === "recall" ? 0.2 : 0.8,
        max_tokens: task === "judge" ? 320 : task === "recall" ? 160 : task === "summarize" ? 200 : task === "thread" ? 260 : maxTokens,
        /* the short tasks must not spend their whole budget thinking —
           the first live run returned empty answers (reasoning ate the
           cap); generation keeps the model's own default, as in the book */
        ...(task === "gen" && body.thinking !== "off" ? {} : { thinking: { type: "disabled" } }),
      });
    }, "memory_ab");
    const text = String(result.choices?.[0]?.message?.content ?? "").trim();
    const provider = lastServedProviderOf(state) ?? "unknown";
    const model = lastServedModelOf(state);
    const u = state.usage;
    let providerCostMicroUsd: number | null = null;
    try {
      const price = u ? await activePrice(provider, model) : null;
      providerCostMicroUsd = u && price ? costMicro(u, price) : null;
    } catch { /* no price entered — cost stays unknown, never guessed */ }
    const shadow = providerCostMicroUsd === null ? null : quoteOperation(providerCostMicroUsd, "memory_ab");
    return NextResponse.json({
      task, arm: arm ?? null, provider, model,
      latencyMs: Date.now() - started,
      inputChars: user.length,
      usage: u ? { input: u.inputTokens, output: u.outputTokens, reasoning: u.reasoningTokens } : null,
      providerCostMicroUsd,
      shadowPriceMicroUsd: shadow?.priceMicroUsd ?? null,
      shadowMicroCredits: shadow?.microCredits ?? null,
      text: task === "judge" ? undefined : text,
      metrics: task === "gen" ? genMetrics(text, pages) : undefined,
      judge: task === "judge" ? parseJudge(text) : undefined,
      rawLen: text.length,
      finish: result.choices?.[0]?.finish_reason ?? null,
    });
  } catch (e) {
    return NextResponse.json({ error: "provider call failed", detail: String((e as Error)?.message ?? e).slice(0, 160) }, { status: 502 });
  }
}

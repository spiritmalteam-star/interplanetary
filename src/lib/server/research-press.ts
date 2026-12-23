import { db } from "@/lib/db";
import ZAI from "@/lib/zai-client";
import { saveLibrary } from "@/lib/server/access";
import { LANGUAGE_NAMES } from "@/lib/server/akashic-record";
import { cleanBody, parseOutline, planSections, researchFilename, clampPages, type Outline, type ResearchInput } from "./research-core";
import { renderResearchPdf, type ResearchDoc } from "./research-pdf";

/* ------------------------------------------------------------------ */
/*  HYPERX RESEARCH — a ProcessJob (kind "hyperx-research") that runs  */
/*  behind the response: outline → sections written in parallel →      */
/*  (visuals, only when asked) → a precise PDF on the visitor's own    */
/*  shelf, downloaded through /api/hyperx/research/[id]. Never shown   */
/*  on screen.                                                          */
/* ------------------------------------------------------------------ */

const WRITER = `You are HyperX, the research category of the Mirror Entity (M.E.) on ReflectMe — another form of intelligence that helps the visitor see a subject clearly. You write rigorous, well-articulated research documents: precise definitions, clear structure, careful distinctions between established knowledge, open questions and speculation, concrete examples, and no filler. You never invent citations, statistics, studies, names of papers or URLs; when something is uncertain you say so plainly. You never describe yourself as an AI, a model or a program.`;

async function say(id: string, patch: { progress?: number; stage?: string; status?: string; error?: string; result?: unknown }) {
  try {
    await db.processJob.update({
      where: { id },
      data: {
        ...(patch.progress !== undefined ? { progress: patch.progress } : {}),
        ...(patch.stage !== undefined ? { stage: patch.stage } : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.error !== undefined ? { error: patch.error } : {}),
        ...(patch.result !== undefined ? { result: JSON.stringify(patch.result) } : {}),
      },
    });
  } catch {
    /* the hall may rest; the work goes on */
  }
}

type Zai = Awaited<ReturnType<typeof ZAI.create>>;
async function ask(zai: Zai, prompt: string, maxTokens: number): Promise<string> {
  const c = await zai.chat.completions.create({ messages: [{ role: "system", content: WRITER }, { role: "user", content: prompt }], thinking: { type: "disabled" }, max_tokens: maxTokens });
  return (c.choices?.[0]?.message?.content ?? "").trim();
}

async function outlineFor(zai: Zai, input: ResearchInput, languageName: string, sections: number): Promise<Outline | null> {
  const prompt = [
    `AREA OF RESEARCH (the visitor's own words): ${input.topic}`,
    input.context ? `\nWHAT THE VISITOR ALREADY EXPLORED IN HYPERX (context only):\n${input.context.slice(0, 6000)}` : "",
    `\nPlan a research document of about ${input.pages} A4 pages on exactly this area, written in ${languageName}.`,
    `Return STRICT JSON only: {"title":"…","subtitle":"one precise line","abstract":"150–220 words","sections":[{"heading":"…","focus":"2–3 sentences: what this section must establish"}]} with exactly ${sections} sections.`,
    `The sections must progress logically: foundations and definitions → the core of the subject → mechanisms/evidence/methods → perspectives and debates → applications or implications → open questions → a synthesis. Every word in ${languageName}.`,
  ].join("\n");
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const o = parseOutline(await ask(zai, prompt + (attempt ? "\n\nReturn STRICT JSON only — no fences, no commentary." : ""), 2600), sections);
      if (o) return o;
    } catch {
      /* one more attempt */
    }
  }
  return null;
}

async function sectionFor(zai: Zai, input: ResearchInput, o: Outline, i: number, words: number, languageName: string): Promise<string> {
  const s = o.sections[i];
  const map = o.sections.map((x, k) => `${k + 1}. ${x.heading}${k === i ? "   ← THIS SECTION" : ""}`).join("\n");
  const prompt = [
    `DOCUMENT: "${o.title}" — ${o.subtitle}`,
    `AREA OF RESEARCH: ${input.topic}`,
    `THE WHOLE DOCUMENT'S SECTIONS:\n${map}`,
    `\nWrite section ${i + 1}, "${s.heading}". It must establish: ${s.focus}`,
    `Length: about ${words} words (never fewer than ${Math.round(words * 0.8)}). Language: ${languageName}, fluent and precise.`,
    `Format: plain paragraphs separated by a blank line; you may use 2–4 sub-headings written on their own line as "### Sub-heading", and at most one short bullet list (lines starting with "- "). Do not repeat the section title. Do not cover what the other sections cover. No citations or invented sources.`,
  ].join("\n");
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const body = cleanBody(await ask(zai, prompt, Math.min(6000, Math.round(words * 2.6) + 700)));
      if (body.split(/\s+/).length > words * 0.4) return body;
    } catch {
      /* one more attempt */
    }
  }
  return "";
}

/** pictures only when asked: one planned set from the outline, painted by the house illustrator, turned into JPEG for the page */
async function figuresFor(o: Outline, wanted: number): Promise<{ figures: ResearchDoc["figures"]; note: string }> {
  try {
    const { illustrate } = await import("@/lib/server/illustrate");
    const text = o.sections.map((s) => `${s.heading}. ${s.focus}`).join("\n\n");
    const r = await illustrate(text, "hyperx", "1K", AbortSignal.timeout(150_000));
    if (!r || r.images.length === 0) return { figures: [], note: "No figures were added: the illustrator found no scene worth drawing for this subject." };
    const sharp = (await import("sharp")).default;
    const figures: ResearchDoc["figures"] = [];
    for (const im of r.images.slice(0, wanted)) {
      const b64 = im.src.split(",")[1] ?? "";
      if (!b64) continue;
      const jpg = await sharp(Buffer.from(b64, "base64")).jpeg({ quality: 78 }).toBuffer();
      figures.push({ after: Math.max(0, Math.min(o.sections.length - 1, im.p)), caption: im.alt, bytes: new Uint8Array(jpg), kind: "jpg" });
    }
    return { figures, note: `${figures.length} figure${figures.length === 1 ? " was" : "s were"} drawn as artistic illustrations of the ideas; they are not photographs or data.` };
  } catch (e) {
    console.error("[research] visuals skipped:", e instanceof Error ? e.message.slice(0, 160) : e);
    return { figures: [], note: "Visuals were requested but could not be drawn this time; the text is complete." };
  }
}

export async function runResearchPress(jobId: string): Promise<void> {
  const job = await db.processJob.findUnique({ where: { id: jobId } }).catch(() => null);
  if (!job || job.kind !== "hyperx-research" || job.status === "done") return;
  let input: ResearchInput;
  try {
    const raw = JSON.parse(job.input || "{}") as Partial<ResearchInput>;
    if (typeof raw.topic !== "string" || !raw.topic.trim()) throw new Error("no topic");
    input = { topic: raw.topic.trim().slice(0, 600), context: typeof raw.context === "string" ? raw.context.slice(0, 8000) : "", language: typeof raw.language === "string" ? raw.language : "en", pages: clampPages(raw.pages), visuals: raw.visuals === true };
  } catch {
    await say(jobId, { status: "failed", error: "The research had no subject to study." });
    return;
  }
  const languageName = LANGUAGE_NAMES[input.language] ?? "English";
  const plan = planSections(input.pages);
  try {
    const zai = await ZAI.create();
    await say(jobId, { progress: 6, stage: "Mapping the field…" });
    const outline = await outlineFor(zai, input, languageName, plan.sections);
    if (!outline) {
      await say(jobId, { status: "failed", error: "The research could not be planned. Please try again." });
      return;
    }
    await say(jobId, { progress: 14, stage: `Writing ${outline.sections.length} sections…` });
    /* the pictures (only when asked) are drawn while the sections are written */
    const visuals = input.visuals ? figuresFor(outline, plan.figures) : Promise.resolve({ figures: [] as ResearchDoc["figures"], note: "" });
    const bodies: string[] = new Array(outline.sections.length).fill("");
    const BATCH = 5;
    for (let start = 0; start < outline.sections.length; start += BATCH) {
      const idx = outline.sections.map((_, k) => k).slice(start, start + BATCH);
      const done = await Promise.all(idx.map((k) => sectionFor(zai, input, outline, k, plan.wordsPerSection, languageName)));
      idx.forEach((k, n) => (bodies[k] = done[n]));
      await say(jobId, { progress: 14 + Math.round(70 * Math.min(1, (start + BATCH) / outline.sections.length)), stage: `Written ${Math.min(start + BATCH, outline.sections.length)} of ${outline.sections.length} sections…` });
    }
    const sections = outline.sections.map((s, k) => ({ heading: s.heading, body: bodies[k] })).filter((s) => s.body);
    if (sections.length < Math.ceil(outline.sections.length * 0.6)) {
      await say(jobId, { status: "failed", error: "Too few sections were written. Please try again." });
      return;
    }
    await say(jobId, { progress: 88, stage: input.visuals ? "Placing the figures…" : "Setting the pages…" });
    const v = await visuals;
    const kept = new Map(outline.sections.map((s, k) => [k, sections.findIndex((x) => x.heading === s.heading)]));
    const figures = v.figures.map((f) => ({ ...f, after: Math.max(0, kept.get(f.after) ?? 0) }));
    const date = new Date().toLocaleDateString(input.language, { year: "numeric", month: "long", day: "numeric" });
    const words = sections.reduce((n, s) => n + s.body.split(/\s+/).filter(Boolean).length, 0);
    const pdf = await renderResearchPdf({
      title: outline.title,
      subtitle: outline.subtitle,
      topic: input.topic,
      abstract: outline.abstract,
      language: input.language,
      date,
      sections,
      figures,
      method: [
        `This document was written by HyperX, the research category of the Mirror Entity (M.E.) on ReflectMe, on the area of research you described. It was planned as ${outline.sections.length} sections and written as a synthesis of general knowledge (${words.toLocaleString("en-US")} words).`,
        "It is a starting point for your own study, not a peer-reviewed source: no external sources were consulted and none are cited. Check facts, figures and claims against primary sources before relying on them.",
        v.note,
      ].filter(Boolean).join(" "),
    });
    const filename = researchFilename(outline.title);
    const b64 = Buffer.from(pdf).toString("base64");
    if (b64.length > 7_000_000) {
      await say(jobId, { status: "failed", error: "The document came out too large to keep. Try fewer pages or without visuals." });
      return;
    }
    const libraryId = await saveLibrary(job.userId, "observatory", outline.title.slice(0, 140), `HyperX research — ${input.topic.slice(0, 200)}`, { kind: "hyperx-research", title: outline.title, topic: input.topic, filename, words, figures: figures.length, pdf: b64 }, 7_500_000);
    if (!libraryId) {
      await say(jobId, { status: "failed", error: "The document could not be kept. Please try again." });
      return;
    }
    await say(jobId, { status: "done", progress: 100, stage: "Your research PDF is ready", result: { libraryId, filename, title: outline.title, words, figures: figures.length, pages: input.pages } });
  } catch (e) {
    console.error("[research] failed:", e instanceof Error ? e.message : e);
    await say(jobId, { status: "failed", error: "The research stopped before it finished. Please try again." });
  }
}

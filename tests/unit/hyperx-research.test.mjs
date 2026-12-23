import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { planSections, parseOutline, cleanBody, researchFilename, clampPages, labelsFor } from "../../src/lib/server/research-core.ts";
import { renderResearchPdf } from "../../src/lib/server/research-pdf.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("length: 5 to 20 pages, planned as sections with a word budget", () => {
  assert.equal(clampPages(50), 20);
  assert.equal(clampPages(1), 5);
  const a = planSections(20);
  const b = planSections(5);
  assert.ok(a.sections >= 10 && a.sections <= 14, `${a.sections}`);
  assert.ok(b.sections >= 4);
  assert.ok(a.sections * a.wordsPerSection > 6500 && a.sections * a.wordsPerSection < 8000, "about 20 pages of words");
});

test("the outline is read strictly; a broken outline is refused", () => {
  const o = parseOutline('```json\n{"title":"The Fermi Paradox","subtitle":"Where is everybody?","abstract":"A study.","sections":[{"heading":"Origins","focus":"Where the question comes from."},{"heading":"Solutions","focus":"The main answers."},{"heading":"Open questions","focus":"What remains."}]}\n```', 3);
  assert.equal(o.title, "The Fermi Paradox");
  assert.equal(o.sections.length, 3);
  assert.equal(parseOutline("not json", 3), null);
  assert.equal(parseOutline('{"title":"x","sections":[]}', 3), null);
});

test("section bodies keep sub-headings and lists, drop markdown noise", () => {
  const b = cleanBody("## Title again\n\n**Bold** words and *soft* words.\n\n\n\n### A sub-heading\n\n- one\n- two");
  assert.doesNotMatch(b, /^## /m);
  assert.doesNotMatch(b, /\*\*/);
  assert.match(b, /### A sub-heading/);
  assert.match(b, /- one/);
});

test("file names are safe; labels follow the language", () => {
  assert.equal(researchFilename('Ëndrrat & "kujtesa"/2026'), "Ëndrrat kujtesa 2026 - HyperX Research.pdf");
  assert.equal(labelsFor("sq").contents, "Përmbajtja");
  assert.equal(labelsFor("xx").contents, "Contents");
});

test("the press makes a real multi-page PDF with contents, figures and Albanian letters", async () => {
  const body = Array.from({ length: 30 }, () => "Rezonanca e koherencës shfaqet në çdo shkallë të jetës — nga qeliza te ylli.").join(" ");
  const pdf = await renderResearchPdf({ title: "Kujtesa e shpirtit", subtitle: "Një studim", topic: "kujtesa", abstract: body, language: "sq", date: "23 dhjetor 2026", sections: [{ heading: "Themelet", body: `### Nën-titull\n\n${body}\n\n${body}` }, { heading: "Praktika", body }], figures: [], method: "HyperX." });
  const head = Buffer.from(pdf.slice(0, 5)).toString();
  assert.equal(head, "%PDF-");
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.load(pdf);
  assert.ok(doc.getPageCount() >= 4, "cover, contents and body");
  assert.equal(doc.getTitle(), "Kujtesa e shpirtit");
});

test("download only: the file is an attachment, only for its owner; visuals only when asked; fonts travel with the function", () => {
  const dl = read("src/app/api/hyperx/research/[id]/route.ts");
  assert.match(dl, /"content-disposition": `attachment;/);
  assert.match(dl, /job\.userId !== visitor\.user\.id/);
  assert.match(dl, /entry\.userId !== visitor\.user\.id/);
  const press = read("src/lib/server/research-press.ts");
  assert.match(press, /input\.visuals \? figuresFor\(outline, plan\.figures\)/);
  assert.match(press, /You never invent citations/);
  assert.doesNotMatch(press.replace(/never describe yourself as an AI/, ""), /\bAI\b/);
  assert.match(read("next.config.ts"), /outputFileTracingIncludes: \{ "\/api\/hyperx\/research": RESEARCH_FONTS \}/);
  const tab = read("src/components/mirror/world/orb/ResearchTab.tsx");
  assert.match(tab, /\?download=1/);
  assert.doesNotMatch(tab, /<iframe|<embed|<object|window\.open/);
  assert.match(read("src/components/mirror/world/ReflectChamber.tsx"), /\{scope === "hyperx" && <ResearchTab/);
});

import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { labelsFor } from "./research-core.ts";

/* ------------------------------------------------------------------ */
/*  THE RESEARCH PRESS — a precise A4 research document.               */
/*  Cover · abstract · contents (with page numbers) · numbered         */
/*  sections with sub-headings · figures with captions (only when the  */
/*  visitor asked for visuals) · how it was made · page n of N.        */
/*  DejaVu faces (embedded) so every language — Albanian included —    */
/*  is written true.                                                   */
/* ------------------------------------------------------------------ */

export interface ResearchDoc {
  title: string;
  subtitle: string;
  topic: string;
  abstract: string;
  language: string;
  date: string;
  sections: { heading: string; body: string }[];
  /** figures placed after the section they belong to (0-based); JPEG or PNG bytes */
  figures: { after: number; caption: string; bytes: Uint8Array; kind: "jpg" | "png" }[];
  method: string;
}

const A4: [number, number] = [595.28, 841.89];
const MX = 64;
const TOP = 70;
const BOTTOM = 78;
const W = A4[0] - MX * 2;
const INK = rgb(0.12, 0.12, 0.14);
const SOFT = rgb(0.4, 0.4, 0.45);
const ACCENT = rgb(0.32, 0.24, 0.62);
const RULE = rgb(0.78, 0.76, 0.84);

async function font(name: string): Promise<Uint8Array> {
  return new Uint8Array(await readFile(path.join(process.cwd(), "public", "fonts", name)));
}

const clean = (t: string) => t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u200B-\u200F\uFEFF]/g, "").replace(/\t/g, " ");

function wrap(text: string, f: PDFFont, size: number, max: number): string[] {
  const out: string[] = [];
  for (const line of clean(text).split("\n")) {
    const words = line.split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(""); continue; }
    let cur = "";
    for (const w of words) {
      const cand = cur ? `${cur} ${w}` : w;
      if (f.widthOfTextAtSize(cand, size) <= max) { cur = cand; continue; }
      if (cur) out.push(cur);
      let rest = w;
      while (f.widthOfTextAtSize(rest, size) > max && rest.length > 1) {
        let cut = rest.length - 1;
        while (cut > 1 && f.widthOfTextAtSize(rest.slice(0, cut) + "-", size) > max) cut--;
        out.push(rest.slice(0, cut) + "-");
        rest = rest.slice(cut);
      }
      cur = rest;
    }
    if (cur) out.push(cur);
  }
  return out;
}

export async function renderResearchPdf(d: ResearchDoc): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const serif = await doc.embedFont(await font("DejaVuSerif.ttf"), { subset: true });
  const bold = await doc.embedFont(await font("DejaVuSerif-Bold.ttf"), { subset: true });
  doc.setTitle(d.title);
  doc.setSubject(d.topic.slice(0, 200));
  doc.setAuthor("ReflectMe · HyperX");
  doc.setCreator("ReflectMe HyperX Research");
  doc.setProducer("ReflectMe");
  doc.setLanguage(d.language);
  const L = labelsFor(d.language);

  /* ---------- cover ---------- */
  const cover = doc.addPage(A4);
  cover.drawRectangle({ x: 0, y: A4[1] - 12, width: A4[0], height: 12, color: ACCENT });
  let cy = A4[1] - 210;
  cover.drawText(L.kicker, { x: MX, y: cy, size: 10, font: bold, color: ACCENT });
  cy -= 34;
  for (const l of wrap(d.title, bold, 26, W)) { cover.drawText(l, { x: MX, y: cy, size: 26, font: bold, color: INK }); cy -= 34; }
  if (d.subtitle) { cy -= 6; for (const l of wrap(d.subtitle, serif, 13, W)) { cover.drawText(l, { x: MX, y: cy, size: 13, font: serif, color: SOFT }); cy -= 19; } }
  cy -= 22;
  cover.drawLine({ start: { x: MX, y: cy }, end: { x: MX + 120, y: cy }, thickness: 1, color: RULE });
  cy -= 26;
  for (const l of wrap(`${L.area}: ${d.topic}`, serif, 10.5, W)) { cover.drawText(l, { x: MX, y: cy, size: 10.5, font: serif, color: SOFT }); cy -= 15; }
  cover.drawText(d.date, { x: MX, y: BOTTOM + 20, size: 10, font: serif, color: SOFT });
  cover.drawText("ReflectMe · reflectme.space", { x: MX, y: BOTTOM, size: 10, font: serif, color: SOFT });

  /* ---------- body (contents page is inserted afterwards, once page numbers are known) ---------- */
  let page: PDFPage = doc.addPage(A4);
  let y = A4[1] - TOP;
  const newPage = () => { page = doc.addPage(A4); y = A4[1] - TOP; };
  const ensure = (h: number) => { if (y - h < BOTTOM) newPage(); };
  const para = (text: string, size = 10.8, lead = 15.6, color = INK, f = serif) => {
    for (const l of wrap(text, f, size, W)) { ensure(lead); page.drawText(l, { x: MX, y: y - size, size, font: f, color }); y -= lead; }
  };
  const heading = (text: string, size: number, gapBefore: number) => {
    const lines = wrap(text, bold, size, W);
    ensure(gapBefore + lines.length * (size + 6) + 40); // never strand a heading at a page foot
    y -= gapBefore;
    for (const l of lines) { page.drawText(l, { x: MX, y: y - size, size, font: bold, color: INK }); y -= size + 6; }
    y -= 4;
  };
  const body = (text: string) => {
    for (const block of text.split(/\n{2,}/)) {
      const b = block.trim();
      if (!b) continue;
      const sub = b.match(/^#{3,4}\s+(.+)$/m);
      if (sub && b.split("\n").length === 1) { heading(sub[1], 12, 8); continue; }
      if (/^[-•]\s/m.test(b)) {
        for (const item of b.split("\n")) {
          const t = item.replace(/^[-•]\s*/, "").trim();
          if (!t) continue;
          const lines = wrap(t, serif, 10.8, W - 16);
          lines.forEach((l, i) => { ensure(15.6); if (i === 0) page.drawText("•", { x: MX + 2, y: y - 10.8, size: 10.8, font: serif, color: ACCENT }); page.drawText(l, { x: MX + 16, y: y - 10.8, size: 10.8, font: serif, color: INK }); y -= 15.6; });
        }
        y -= 6;
        continue;
      }
      para(b.replace(/\n/g, " "));
      y -= 7;
    }
  };

  const tocEntries: { label: string; page: number }[] = [];
  const at = () => doc.getPageCount(); // the current page's number (the cover is page 1; contents will be inserted as page 2)

  /* abstract */
  heading(L.abstract, 15, 0);
  tocEntries.push({ label: L.abstract, page: at() });
  para(d.abstract || d.subtitle, 10.8, 15.6, INK);
  y -= 10;

  const figs = new Map<number, ResearchDoc["figures"]>();
  for (const f of d.figures) figs.set(f.after, [...(figs.get(f.after) ?? []), f]);
  let figNo = 0;
  const embedded = new Map<Uint8Array, PDFImage>();

  for (let i = 0; i < d.sections.length; i++) {
    const s = d.sections[i];
    const label = `${i + 1}. ${s.heading}`;
    heading(label, 15, 18);
    tocEntries.push({ label, page: at() });
    body(s.body);
    for (const f of figs.get(i) ?? []) {
      figNo += 1;
      let img = embedded.get(f.bytes);
      if (!img) { img = f.kind === "png" ? await doc.embedPng(f.bytes) : await doc.embedJpg(f.bytes); embedded.set(f.bytes, img); }
      const scale = Math.min(W / img.width, 300 / img.height);
      const iw = img.width * scale;
      const ih = img.height * scale;
      const cap = wrap(`${L.figure} ${figNo}. ${f.caption}`, serif, 9.5, W);
      ensure(ih + 14 + cap.length * 13 + 10);
      y -= 6;
      page.drawImage(img, { x: MX + (W - iw) / 2, y: y - ih, width: iw, height: ih });
      y -= ih + 8;
      for (const l of cap) { page.drawText(l, { x: MX, y: y - 9.5, size: 9.5, font: serif, color: SOFT }); y -= 13; }
      y -= 10;
    }
  }

  heading(L.method, 13, 22);
  tocEntries.push({ label: L.method, page: at() });
  para(d.method, 9.8, 14, SOFT);

  /* ---------- contents, inserted as page 2 (every body page moves one on, so the numbers shift by one) ---------- */
  const toc = doc.insertPage(1, A4);
  let ty = A4[1] - TOP;
  toc.drawText(L.contents, { x: MX, y: ty - 15, size: 15, font: bold, color: INK });
  ty -= 40;
  for (const e of tocEntries) {
    const num = String(e.page + 1);
    const nw = serif.widthOfTextAtSize(num, 10.8);
    const lines = wrap(e.label, serif, 10.8, W - 40);
    lines.forEach((l, i) => {
      toc.drawText(l, { x: MX, y: ty - 10.8, size: 10.8, font: serif, color: INK });
      if (i === lines.length - 1) toc.drawText(num, { x: MX + W - nw, y: ty - 10.8, size: 10.8, font: serif, color: SOFT });
      ty -= 17;
    });
    if (ty < BOTTOM + 20) break;
  }

  /* ---------- page numbers on every page but the cover ---------- */
  const total = doc.getPageCount();
  doc.getPages().forEach((p, i) => {
    if (i === 0) return;
    const label = `${d.title.slice(0, 60)}  ·  ${i + 1} / ${total}`;
    const lw = serif.widthOfTextAtSize(label, 8.5);
    p.drawLine({ start: { x: MX, y: BOTTOM - 22 }, end: { x: A4[0] - MX, y: BOTTOM - 22 }, thickness: 0.5, color: RULE });
    p.drawText(label, { x: A4[0] - MX - lw, y: BOTTOM - 38, size: 8.5, font: serif, color: SOFT });
    p.drawText("HyperX Research · ReflectMe", { x: MX, y: BOTTOM - 38, size: 8.5, font: serif, color: SOFT });
  });

  return doc.save();
}

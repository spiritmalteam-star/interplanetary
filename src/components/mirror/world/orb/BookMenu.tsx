"use client";

/* THE BOOK'S SMALL HAND (founder, 2026-12-13) — three dots inside the Book's writing bar:
   · the full page (open or close the Book over the whole screen)
   · download the whole book (every page written so far, as one page to keep, print or save as PDF)
   · keep my place (this page is remembered on this device) / return to my place
   · THE NARRATOR (founder, 2026-12-13/16): read aloud, play · pause · stop, read new pages by themselves, voice and pace — all here
     in the menu (the pill over the pages is gone).
   Nothing leaves the device: the download is made here, from the pages already written. */

import { useEffect, useRef, useState } from "react";
import { BookmarkCheck, BookmarkPlus, Check, Download, Gauge, ImageIcon, Loader2, Maximize2, Mic2, Minimize2, MoreHorizontal, Pause, Play, Square, Volume2 } from "lucide-react";
import { useT } from "@/lib/i18n";
import { BOOK_VOICES, PACES, VOICES, voiceMeta } from "@/lib/i18n/core";
import { useBookNarrator } from "@/lib/orb/book-narrator";
import { useIllustrations } from "@/lib/mirror/illustrate-store";

const MARK_KEY = "rm.book.mark.v1";

export interface BookPage {
  id: string;
  role: "you" | "mirror";
  text: string;
}

function readMark(): string | null {
  try {
    return window.localStorage.getItem(MARK_KEY);
  } catch {
    return null;
  }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** the whole book as one page: the seed as its title, every written page in order */
export function bookHtml(pages: BookPage[], fallbackTitle: string, lang: string): { name: string; html: string } {
  const seed = pages.find((p) => p.role === "you")?.text.trim() ?? "";
  const title = (seed || fallbackTitle).replace(/\s+/g, " ").slice(0, 70);
  const body = pages
    .filter((p) => p.role === "mirror" && p.text.trim())
    .map((p) => p.text.trim().split(/\n{2,}/).map((para) => `<p>${esc(para).replace(/\n/g, "<br>")}</p>`).join("\n"))
    .join('\n<div class="turn" aria-hidden="true">✦</div>\n');
  const html = `<!DOCTYPE html>
<html lang="${esc(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
  body { margin: 0; background: #efe6d2; color: #2b2340; font: 19px/1.8 Georgia, "Iowan Old Style", "Palatino Linotype", serif; }
  main { max-width: 720px; margin: 0 auto; padding: 56px 28px 80px; background: #fbf7ee; box-shadow: 0 0 60px rgb(80 60 20 / .18); min-height: 100vh; }
  h1 { font-weight: 600; font-size: 30px; line-height: 1.25; text-align: center; margin: 0 0 40px; color: #3d2f78; }
  p { text-align: justify; hyphens: auto; margin: 0 0 1em; }
  .turn { text-align: center; color: #c2a46a; margin: 28px 0; }
  footer { margin-top: 56px; text-align: center; font-size: 13px; letter-spacing: .2em; color: #9a8a6c; }
  @media print { body { background: #fff; } main { box-shadow: none; } }
</style></head>
<body><main><h1>${esc(title)}</h1>
${body}
<footer>reflectme.space</footer></main></body></html>`;
  const name = `${title.replace(/[^\p{L}\p{N} _.-]+/gu, "").trim().slice(0, 60) || "book"}.html`;
  return { name, html };
}

/** the written pages a narrator can read (finished pages of the Mirror, in order) */
export function readablePages(pages: (BookPage & { pending?: boolean; song?: unknown })[]): { id: string; text: string }[] {
  return pages.filter((p) => p.role === "mirror" && !p.pending && !p.song && p.text.trim().length > 1).map((p) => ({ id: p.id, text: p.text }));
}

const PACE_NAMES: Record<number, string> = { 0.85: "Slow", 0.95: "Calm", 1.1: "Natural" };

export function BookMenu({
  pages,
  full,
  onFull,
  lang,
  scrollTo,
  topPage,
  place = "bar",
}: {
  pages: BookPage[];
  full: boolean;
  onFull: () => void;
  lang: string;
  /** brings a kept page into view */
  scrollTo: (id: string) => boolean;
  /** the page now at the top of the reader's view */
  topPage: () => string | null;
  /** "top": the full page's corner (the list opens downward); "bar": inside the writing bar */
  place?: "top" | "bar";
}) {
  const t = useT();
  const illu = useIllustrations((st) => st.prefs.book) ?? { on: false, size: "1K" as const };
  const illuPrices = useIllustrations((st) => st.prices);
  const illuCost = illuPrices ? illuPrices[illu.size] : null;
  useEffect(() => {
    useIllustrations.getState().hydrate();
    void useIllustrations.getState().loadPrices();
  }, []);
  const [open, setOpen] = useState(false);
  const [mark, setMark] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMark(readMark());
  }, []);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", key);
    };
  }, [open]);
  useEffect(() => {
    if (!note) return;
    const id = window.setTimeout(() => setNote(null), 2200);
    return () => window.clearTimeout(id);
  }, [note]);

  const written = pages.some((p) => p.role === "mirror" && p.text.trim());
  const narr = useBookNarrator((s) => s.prefs);
  const narrStatus = useBookNarrator((s) => s.status);
  const readFromStart = () => {
    setOpen(false);
    useBookNarrator.getState().readPages(readablePages(pages));
  };
  /* the storytellers first: the Reader, the old lady, the old man; then every other voice */
  const [voices, setVoices] = useState(false);
  const tellers = [...VOICES].sort((a, b) => Number(BOOK_VOICES.includes(b.id)) - Number(BOOK_VOICES.includes(a.id)));
  const nextPace = () => {
    const i = PACES.findIndex((p) => p.value === narr.pace);
    useBookNarrator.getState().setPrefs({ pace: PACES[(i + 1) % PACES.length].value });
  };
  const markLives = !!mark && pages.some((p) => p.id === mark);

  const download = () => {
    setOpen(false);
    const { name, html } = bookHtml(pages, t("The Book"), lang);
    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  const keep = () => {
    setOpen(false);
    const id = topPage();
    if (!id) return;
    try {
      window.localStorage.setItem(MARK_KEY, id);
    } catch {
      /* private mode: kept for this visit only */
    }
    setMark(id);
    setNote(t("Your place is kept."));
  };
  const back = () => {
    setOpen(false);
    if (mark && scrollTo(mark)) setNote(t("Here is where you left off."));
  };

  return (
    <div ref={wrap} className="bk-menu" data-place={place} data-full={full || undefined}>
      <button type="button" className="bk-dots" aria-haspopup="menu" aria-expanded={open} aria-label={t("The book's options")} onClick={() => setOpen((v) => !v)} data-testid="bk-dots">
        <MoreHorizontal aria-hidden="true" />
      </button>
      {open && (
        <div className="bk-list" role="menu" data-testid="bk-list">
          <button type="button" role="menuitem" onClick={() => { setOpen(false); onFull(); }} data-testid="bk-full">
            {full ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
            {full ? t("Close the full page") : t("Open the full page")}
          </button>
          <button type="button" role="menuitem" onClick={download} disabled={!written} data-testid="bk-download">
            <Download aria-hidden="true" />
            {t("Download the whole book")}
          </button>
          <button type="button" role="menuitem" onClick={keep} disabled={!written} data-testid="bk-keep">
            <BookmarkPlus aria-hidden="true" />
            {t("Keep my place here")}
          </button>
          {markLives && (
            <button type="button" role="menuitem" onClick={back} data-testid="bk-return">
              <BookmarkCheck aria-hidden="true" />
              {t("Return to my place")}
            </button>
          )}
          <span className="bk-sep" role="separator" aria-hidden="true" />
          <span className="bk-head">{t("Narrator")}</span>
          {/* the narrator's own play · pause · stop live here, like every other button of the menu (founder, 2026-12-16) */}
          {narrStatus === "idle" ? (
            <button type="button" role="menuitem" onClick={readFromStart} disabled={!written} data-testid="bk-narr-start">
              <Volume2 aria-hidden="true" />
              {t("Read the book aloud")}
            </button>
          ) : (
            <>
              <button type="button" role="menuitem" onClick={() => useBookNarrator.getState().toggle()} data-testid="bk-narr-toggle">
                {narrStatus === "loading" ? <Loader2 className="bk-spin" aria-hidden="true" /> : narrStatus === "playing" ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
                {narrStatus === "playing" ? t("Pause the narrator") : narrStatus === "loading" ? t("The narrator is preparing…") : t("Continue the narrator")}
              </button>
              <button type="button" role="menuitem" onClick={() => useBookNarrator.getState().stop()} data-testid="bk-narr-stop">
                <Square aria-hidden="true" />
                {t("Stop the narrator")}
              </button>
              <button type="button" role="menuitem" onClick={readFromStart} data-testid="bk-narr-start">
                <Volume2 aria-hidden="true" />
                {t("Read again from the beginning")}
              </button>
            </>
          )}
          <button type="button" role="menuitemcheckbox" aria-checked={narr.auto} onClick={() => useBookNarrator.getState().setPrefs({ auto: !narr.auto })} data-testid="bk-narr-auto">
            <Play aria-hidden="true" />
            {t("Read new pages by themselves")}
            <em className="bk-state">{narr.auto ? t("On") : t("Off")}</em>
          </button>
          <button type="button" role="menuitem" aria-expanded={voices} onClick={() => setVoices((v) => !v)} data-testid="bk-narr-voice">
            <Mic2 aria-hidden="true" />
            {t("Voice")}
            <em className="bk-state">{t(voiceMeta(narr.voice).name)}</em>
          </button>
          {voices && (
            <div className="bk-voices" role="group" aria-label={t("Voice")} data-testid="bk-voices">
              {tellers.map((v) => (
                <button key={v.id} type="button" role="menuitemradio" aria-checked={narr.voice === v.id} onClick={() => useBookNarrator.getState().setPrefs({ voice: v.id })} data-testid={`bk-voice-${v.id}`}>
                  <span>
                    <b>{t(v.name)}</b>
                    <small>{t(v.character)}</small>
                  </span>
                  {narr.voice === v.id && <Check aria-hidden="true" />}
                </button>
              ))}
            </div>
          )}
          <button type="button" role="menuitem" onClick={nextPace} data-testid="bk-narr-pace">
            <Gauge aria-hidden="true" />
            {t("Pace")}
            <em className="bk-state">{t(PACE_NAMES[narr.pace] ?? "Calm")}</em>
          </button>
          {/* ILLUSTRATED STORIES (founder, 2026-12-17): only by choice, here in the book's own settings */}
          <button type="button" role="menuitemcheckbox" aria-checked={illu.on} onClick={() => useIllustrations.getState().setPref("book", { on: !illu.on })} data-testid="bk-illustrate">
            <ImageIcon aria-hidden="true" />
            {t("Illustrated pages")}
            <em className="bk-state">{illu.on ? (illuCost !== null ? t("On · +{n} credits a page", { n: illuCost }) : t("On")) : t("Off")}</em>
          </button>
        </div>
      )}
      {note && (
        <span className="bk-note" role="status">
          {note}
        </span>
      )}
    </div>
  );
}

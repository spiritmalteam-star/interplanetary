"use client";

/* ILLUSTRATED ANSWERS on the screen (founder, 2026-12-17)
   · IllustrateToggle — a small switch at the top of each Mirror that uses pictures: on or off, 1K or 2K, and what one
     illustrated answer costs (charged only when pictures are actually painted).
   · IllustratedText — the answer's words, paragraph by paragraph (each marked, so its pictures know where they belong). On
     phones and narrow screens, each paragraph's pictures follow it as small thumbnails — a touch opens them large.
   · IllustrationRail — on wide screens the pictures stand beside the conversation, each at the height of its own paragraph,
     joined to it by a thin cable; they follow the reading as it scrolls.
   · the lightbox — any picture, large, with the others of the same answer a swipe or an arrow away. */

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { ChevronLeft, ChevronRight, ImageIcon, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { paragraphsOf, type Illustration } from "@/lib/mirror/illustrate-shared";
import { useIllustrations } from "@/lib/mirror/illustrate-store";

/* ---------------------------------------------------------------- the lightbox */

export const useLightbox = create<{ shown: { images: Illustration[]; at: number } | null; show: (images: Illustration[], at: number) => void; go: (d: number) => void; close: () => void }>((set, get) => ({
  shown: null,
  show: (images, at) => set({ shown: { images, at } }),
  go: (d) => {
    const s = get().shown;
    if (s) set({ shown: { ...s, at: (s.at + d + s.images.length) % s.images.length } });
  },
  close: () => set({ shown: null }),
}));

export function IllustrationLightbox() {
  const t = useT();
  const shown = useLightbox((s) => s.shown);
  const at = shown?.at ?? 0;
  const go = useLightbox((s) => s.go);
  useEffect(() => {
    if (!shown) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") useLightbox.getState().close();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [shown, go]);
  if (!shown || typeof document === "undefined") return null;
  const img = shown.images[at] ?? shown.images[0];
  const n = shown.images.length;
  return createPortal(
    <div className="il-box" role="dialog" aria-modal="true" aria-label={t("Illustration")} onClick={() => useLightbox.getState().close()} data-testid="il-lightbox">
      <figure onClick={(e) => e.stopPropagation()}>
        <img src={img.src} alt={img.alt} />
        <figcaption>{img.alt}</figcaption>
      </figure>
      {n > 1 && (
        <>
          <button type="button" className="il-box__nav il-box__nav--prev" onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label={t("Previous")}>
            <ChevronLeft aria-hidden="true" />
          </button>
          <button type="button" className="il-box__nav il-box__nav--next" onClick={(e) => { e.stopPropagation(); go(1); }} aria-label={t("Next")}>
            <ChevronRight aria-hidden="true" />
          </button>
        </>
      )}
      <button type="button" className="il-box__close" onClick={() => useLightbox.getState().close()} aria-label={t("Close")}>
        <X aria-hidden="true" />
      </button>
    </div>,
    document.body
  );
}

/* ---------------------------------------------------------------- the switch */

export function IllustrateToggle({ scope, accent }: { scope: string | null; accent: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const pref = useIllustrations((s) => s.prefs[scope ?? "mirror"]) ?? { on: false, size: "1K" as const };
  const prices = useIllustrations((s) => s.prices);
  const avail = useIllustrations((s) => s.open);
  useEffect(() => {
    useIllustrations.getState().hydrate();
    void useIllustrations.getState().loadPrices();
  }, []);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [open]);
  if (avail && !avail.enabled) return null;
  const cost = prices ? prices[pref.size] : null;
  const set = (p: Partial<typeof pref>) => useIllustrations.getState().setPref(scope, p);
  return (
    <div className="il-tg" ref={box} style={{ "--il-c": accent } as CSSProperties}>
      <button
        type="button"
        className="il-tg__orb"
        data-on={pref.on || undefined}
        aria-expanded={open}
        aria-label={pref.on ? t("Illustrations are on") : t("Illustrations are off")}
        title={pref.on ? t("Illustrations are on") : t("Illustrations are off")}
        onClick={() => setOpen((o) => !o)}
        data-testid="il-toggle"
      >
        <ImageIcon aria-hidden="true" />
      </button>
      {open && (
        <div className="il-tg__panel" role="dialog" aria-label={t("Illustrations")} data-testid="il-panel">
          <label className="il-tg__row">
            <span>{t("Illustrate answers")}</span>
            <input type="checkbox" checked={pref.on} onChange={(e) => set({ on: e.target.checked })} data-testid="il-on" />
          </label>
          <div className="il-tg__sizes" role="radiogroup" aria-label={t("Picture size")}>
            {(["1K", "2K"] as const).map((s) => (
              <button key={s} type="button" role="radio" aria-checked={pref.size === s} disabled={s === "2K" && avail ? !avail.allow2k : false} onClick={() => set({ size: s })}>
                {s} <small>{s === "1K" ? t("fast") : t("sharper")}</small>
              </button>
            ))}
          </div>
          <p className="il-tg__cost">
            {cost !== null ? t("+{n} credits for each answer that gets pictures", { n: cost }) : t("Reading the price…")}
          </p>
          <p className="il-tg__note">{t("The Mirror paints 5–8 pictures only when they help the answer — otherwise nothing is charged. The words never wait for them.")}</p>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- the words */

/** the answer's words with each paragraph marked; inline thumbnails after their paragraph when `inline` */
/* remembered: an older answer is not drawn again for every word of the new one */
export const IllustratedText = memo(function IllustratedText({ turnId, text, inline }: { turnId: string; text: string; inline: boolean }) {
  const t = useT();
  const turn = useIllustrations((s) => s.byTurn[turnId]);
  const paras = paragraphsOf(text);
  const images = turn?.images ?? [];
  if (!turn || (paras.length === 0 && !images.length)) return <p>{text}</p>;
  return (
    <p data-illustrated={turn.status} data-testid="il-text">
      {paras.map((para, i) => {
        const mine = images.filter((x) => x.p === i);
        return (
          <span key={i}>
            {i > 0 && (inline && images.some((x) => x.p === i - 1) ? "" : "\n\n")}
            <span className="il-para" data-para={i} data-turn-para={`${turnId}:${i}`}>
              {para}
            </span>
            {inline && mine.length > 0 && (
              <span className="il-thumbs">
                {mine.map((img) => (
                  <button key={img.src.slice(-24)} type="button" className="il-thumb" onClick={() => useLightbox.getState().show(images, images.indexOf(img))} aria-label={t("Open the picture: {alt}", { alt: img.alt })}>
                    <img src={img.src} alt={img.alt} loading="lazy" decoding="async" />
                  </button>
                ))}
              </span>
            )}
          </span>
        );
      })}
      {turn.status === "working" && <span className="il-working" role="status">{"\n\n"}{t("Painting the pictures…")}</span>}
    </p>
  );
});

/* ---------------------------------------------------------------- the rail (wide screens) */

interface Placed {
  key: string;
  src: string;
  alt: string;
  top: number;
  left: number;
  w: number;
  h: number;
  side: "l" | "r";
  ay: number;
  ax: number;
  images: Illustration[];
  at: number;
}

const W = 136; // a picture's width on the narrow rail beside the docked chat (the grid's cells are near square)
const GAP = 12;
const RATIO = 0.92;

/** pictures beside the conversation, each at its paragraph's height, a cable to the paragraph; follows the scroll.
    Docked chat: one rail of small pictures to its left. Wide-open chat (`twoSided`, founder 2026-12-17): the conversation
    stays in the middle and the pictures fill the empty sides — large, alternating left and right, in reading order. */
export function IllustrationRail({ threadRef, talkSelector = ".mq-talk", on, twoSided = false }: { threadRef: RefObject<HTMLElement | null>; talkSelector?: string; on: boolean; twoSided?: boolean }) {
  const t = useT();
  const byTurn = useIllustrations((s) => s.byTurn);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const raf = useRef(0);

  const measure = useCallback(() => {
    raf.current = 0;
    const thread = threadRef.current;
    const talk = thread?.closest(talkSelector) as HTMLElement | null;
    if (!on || !thread || !talk) return setPlaced([]);
    const tr = talk.getBoundingClientRect();
    const vr = thread.getBoundingClientRect();
    const want: Placed[] = [];
    for (const [turnId, turn] of Object.entries(byTurn)) {
      if (turn.status !== "done") continue;
      turn.images.forEach((img, i) => {
        const el = thread.querySelector<HTMLElement>(`[data-turn-para="${CSS.escape(`${turnId}:${img.p}`)}"]`);
        const box = el?.closest("p");
        if (!el || !box) return;
        const r = el.getBoundingClientRect();
        if (r.bottom < vr.top + 8 || r.top > vr.bottom - 8) return; // its paragraph is out of view
        const br = box.getBoundingClientRect();
        const ay = Math.min(Math.max(r.top + 14, vr.top + 6), vr.bottom - 6);
        if (twoSided) {
          const side: "l" | "r" = i % 2 === 0 ? "l" : "r";
          const room = side === "l" ? br.left - tr.left : tr.right - br.right;
          const w = Math.round(Math.min(400, room - 96));
          if (w < 150) return;
          const left = side === "l" ? br.left - 48 - w : br.right + 48;
          want.push({ key: `${turnId}:${i}`, src: img.src, alt: img.alt, top: r.top, left, w, h: Math.round(w * RATIO), side, ay, ax: side === "l" ? br.left - 4 : br.right + 4, images: turn.images, at: i });
        } else {
          const left = tr.left - W - 46;
          if (left < 12) return;
          want.push({ key: `${turnId}:${i}`, src: img.src, alt: img.alt, top: r.top, left, w: W, h: Math.round(W * RATIO), side: "l", ay, ax: r.left - 6, images: turn.images, at: i });
        }
      });
    }
    /* in order, never overlapping on its own side: each picture as close to its paragraph as the ones above allow */
    want.sort((a, b) => a.top - b.top);
    const floor = { l: Math.max(vr.top, 70), r: Math.max(vr.top, 70) };
    for (const p of want) {
      p.top = Math.max(p.top - Math.min(p.h / 2, 60), floor[p.side]);
      floor[p.side] = p.top + p.h + GAP;
    }
    setPlaced(want.filter((p) => p.top + p.h <= window.innerHeight - 8));
  }, [byTurn, on, threadRef, talkSelector, twoSided]);

  const ask = useCallback(() => {
    if (!raf.current) raf.current = window.requestAnimationFrame(measure);
  }, [measure]);

  useLayoutEffect(() => {
    ask();
  }, [ask, byTurn]);
  useEffect(() => {
    const thread = threadRef.current;
    thread?.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    const ro = thread && typeof ResizeObserver !== "undefined" ? new ResizeObserver(ask) : null;
    if (thread && ro) ro.observe(thread);
    return () => {
      thread?.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
      ro?.disconnect();
      if (raf.current) window.cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
  }, [ask, threadRef]);

  if (!on || placed.length === 0 || typeof document === "undefined") return null;
  return createPortal(
    <div className="il-rail" data-two={twoSided || undefined} data-testid="il-rail">
      <svg className="il-rail__wires" aria-hidden="true">
        {placed.map((p) => {
          const x1 = p.side === "l" ? p.left + p.w : p.left;
          const y1 = p.top + Math.min(p.h / 2, 60);
          const dx = (p.ax - x1) / 2;
          return <path key={p.key} d={`M${x1} ${y1} C${x1 + dx} ${y1}, ${p.ax - dx} ${p.ay}, ${p.ax} ${p.ay}`} />;
        })}
        {placed.map((p) => <circle key={`${p.key}-dot`} cx={p.ax} cy={p.ay} r={2.6} />)}
      </svg>
      {placed.map((p) => (
        <button key={p.key} type="button" className="il-rail__pic" style={{ left: p.left, top: p.top, width: p.w, height: p.h }} onClick={() => useLightbox.getState().show(p.images, p.at)} aria-label={t("Open the picture: {alt}", { alt: p.alt })}>
          <img src={p.src} alt={p.alt} decoding="async" />
        </button>
      ))}
    </div>,
    document.body
  );
}

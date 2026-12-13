"use client";

/* THE BOOK, READ LIKE A BOOK (founder, 2026-12-13) — inside the full-screen Book:
   · scrolling down lets every button fade away, so only the page remains; scrolling up a little, or a tap on the page, brings them back
   · a swipe down from the very top edge lights the LAMP: a glowing line to slide along, dimming or brightening the page.
     The light is kept on this device. Nothing here touches the words or leaves the device. */

import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";

const LIGHT_KEY = "rm.book.light.v1";
const readLight = () => {
  try {
    const v = Number(window.localStorage.getItem(LIGHT_KEY));
    return Number.isFinite(v) && v >= 0.3 && v <= 1 ? v : 1;
  } catch {
    return 1;
  }
};

export function BookLamp({ active, scroller, onReading }: { active: boolean; scroller: React.RefObject<HTMLElement | null>; onReading: (reading: boolean) => void }) {
  const t = useT();
  const [light, setLight] = useState(1);
  const [lampOpen, setLampOpen] = useState(false);
  const hideTimer = useRef(0);
  useEffect(() => setLight(readLight()), []);

  /* reading mode: down hides, a little up (or a tap) shows */
  useEffect(() => {
    const el = scroller.current;
    if (!active || !el) {
      onReading(false);
      return;
    }
    let last = el.scrollTop;
    let up = 0;
    const onScroll = () => {
      const y = el.scrollTop;
      const d = y - last;
      last = y;
      if (d > 6 && y > 40) {
        up = 0;
        onReading(true);
      } else if (d < 0) {
        up -= d;
        if (up > 28 || y < 20) onReading(false);
      }
    };
    const onTap = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("button, a, input, textarea, [role='slider']")) return;
      if (window.getSelection()?.toString()) return;
      onReading(false);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("click", onTap);
    return () => {
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("click", onTap);
    };
  }, [active, scroller, onReading]);

  /* the lamp: a pull down from the top edge of the page */
  useEffect(() => {
    const el = scroller.current;
    if (!active || !el) return;
    let startY = -1;
    let startX = 0;
    const onDown = (e: PointerEvent) => {
      const top = el.getBoundingClientRect().top;
      startY = e.clientY - top < 44 ? e.clientY : -1;
      startX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (startY < 0) return;
      if (e.clientY - startY > 34 && Math.abs(e.clientX - startX) < 60) {
        startY = -1;
        setLampOpen(true);
      }
    };
    const onUp = () => {
      startY = -1;
    };
    el.addEventListener("pointerdown", onDown, { passive: true });
    el.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [active, scroller]);

  /* the lamp goes out by itself when left alone */
  useEffect(() => {
    if (!lampOpen) return;
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setLampOpen(false), 3500);
    return () => window.clearTimeout(hideTimer.current);
  }, [lampOpen, light]);

  if (!active) return null;
  const set = (v: number) => {
    const n = Math.max(0.3, Math.min(1, v));
    setLight(n);
    try {
      window.localStorage.setItem(LIGHT_KEY, String(n));
    } catch {
      /* the light still holds for this visit */
    }
  };
  return (
    <>
      <div className="bl-dim" aria-hidden="true" style={{ opacity: (1 - light) * 0.85 }} />
      {lampOpen && (
        <div className="bl-lamp" data-testid="book-lamp">
          <span className="bl-glow" style={{ opacity: 0.35 + light * 0.65 }} aria-hidden="true" />
          <input
            type="range"
            min={0.3}
            max={1}
            step={0.01}
            value={light}
            onChange={(e) => set(Number(e.target.value))}
            aria-label={t("Page light")}
            className="bl-range"
          />
        </div>
      )}
    </>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, Gem, X } from "lucide-react";
import { useMirror } from "@/lib/mirror-store";
import { useFragments } from "@/lib/mirror/fragment-store";
import {
  FRAGMENTS,
  FRAGMENT_BY_ID,
  FRAGMENT_CANVAS,
  FRAGMENT_PLATE,
  centerPct,
  fragmentSrc,
  localClipPath,
  zoomFactor,
  type FragmentDef,
} from "@/lib/mirror/fragments";
import { useT } from "@/lib/i18n";

/* THE MIRROR'S FRAGMENTS — one crystal, fourteen pieces.

   A layer that lives INSIDE the chat's own window. The mosaic is an
   entrance, never a replacement: tapping a piece zooms into it
   (transform + opacity only), calls the very handler the crown's
   hands already call, and the window wears that piece's light, its
   own crystal-cut and a way back. The chat underneath is the same
   chat — typing, sending, every hand works exactly as before. */

const ZOOM_MS = 560;

export default function FragmentLayer() {
  const t = useT();
  const { enabled, open, active } = useFragments();
  const [zoomId, setZoomId] = useState<string | null>(null);
  const timers = useRef<number[]>([]);
  const reduced = useRef(false);

  useEffect(() => {
    useFragments.getState().boot();
    reduced.current = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const ts = timers.current;
    return () => ts.forEach((x) => window.clearTimeout(x));
  }, []);

  const pick = useCallback((f: FragmentDef) => {
    if (zoomId) return;
    const apply = () => {
      const m = useMirror.getState();
      const prior = m.landingScope;
      useFragments.getState().enter(f.id, prior);
      if (f.entrance.kind === "scope") m.setLandingScope(f.entrance.key);
      else m.openToolTab(f.entrance.key);
      setZoomId(null);
    };
    if (reduced.current) return apply();
    setZoomId(f.id);
    timers.current.push(window.setTimeout(apply, ZOOM_MS));
  }, [zoomId]);

  const back = useCallback(() => {
    const m = useMirror.getState();
    const { prior } = useFragments.getState();
    const f = active ? FRAGMENT_BY_ID[active] : null;
    if (f?.entrance.kind === "tab") m.closeWorkspace();
    if (prior.scope) m.setLandingScope(prior.scope as Parameters<typeof m.setLandingScope>[0]);
    useFragments.getState().leave();
  }, [active]);

  useEffect(() => {
    if (!open && !active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (active) back();
      else useFragments.getState().closeMosaic();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, active, back]);

  if (!enabled) return null;
  const frag = active ? FRAGMENT_BY_ID[active] : null;

  return (
    <>
      {/* the launcher — a small crystal at the window's corner */}
      {!open && !frag && (
        <button
          type="button"
          data-testid="fragments-launch"
          aria-label={t("Open the Mirror's fragments")}
          onClick={() => useFragments.getState().openMosaic()}
          className="absolute left-2 top-2 z-[6] flex h-9 w-9 items-center justify-center rounded-full border border-[color-mix(in_srgb,var(--scope-a,#d8b571)_40%,transparent)] bg-background/70 text-[var(--scope-a,#d8b571)] backdrop-blur-sm transition-transform active:scale-95"
        >
          <Gem className="h-4 w-4" aria-hidden="true" />
        </button>
      )}

      {/* the mosaic */}
      {open && (
        <div
          data-testid="fragments-mosaic"
          role="dialog"
          aria-label={t("The Mirror's fragments")}
          className="absolute inset-0 z-[8] flex items-center justify-center overflow-hidden bg-background/95"
          style={{ containerType: "size", opacity: zoomId ? 0 : 1, transition: `opacity ${ZOOM_MS}ms ease-in` }}
        >
          <div
            className="relative"
            style={{
              aspectRatio: `${FRAGMENT_CANVAS.width} / ${FRAGMENT_CANVAS.height}`,
              width: "min(100cqw, 150cqh)",
              ...(zoomId
                ? ({
                    transform: `scale(${zoomFactor(FRAGMENT_BY_ID[zoomId])})`,
                    transformOrigin: `${centerPct(FRAGMENT_BY_ID[zoomId]).x}% ${centerPct(FRAGMENT_BY_ID[zoomId]).y}%`,
                    transition: `transform ${ZOOM_MS}ms cubic-bezier(.5,0,.2,1)`,
                  } as CSSProperties)
                : { animation: "fragSettle 480ms cubic-bezier(.2,.7,.2,1) both" }),
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={FRAGMENT_PLATE} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-30" />
            {FRAGMENTS.map((f) => (
              <button
                key={f.id}
                type="button"
                data-testid={`fragment-${f.id}`}
                aria-label={t(f.label)}
                onClick={() => pick(f)}
                className="group absolute p-0 outline-none transition-transform duration-200 hover:scale-[1.03] focus-visible:scale-[1.03] active:scale-[0.98]"
                style={{
                  left: `${(f.bounds.x / FRAGMENT_CANVAS.width) * 100}%`,
                  top: `${(f.bounds.y / FRAGMENT_CANVAS.height) * 100}%`,
                  width: `${(f.bounds.width / FRAGMENT_CANVAS.width) * 100}%`,
                  height: `${(f.bounds.height / FRAGMENT_CANVAS.height) * 100}%`,
                  clipPath: localClipPath(f),
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={fragmentSrc(f)} alt={f.alt} draggable={false} loading="lazy" className="h-full w-full select-none object-fill" />
              </button>
            ))}
          </div>
          <button
            type="button"
            data-testid="fragments-close"
            aria-label={t("Close")}
            onClick={() => useFragments.getState().closeMosaic()}
            className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-background/70 text-foreground/80"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* the worn fragment — light, cut and the way back; the chat below is untouched */}
      {frag && (
        <>
          <div
            aria-hidden="true"
            data-testid="fragment-frame"
            className="pointer-events-none absolute inset-0 z-[5]"
            style={{
              animation: "fragArrive 600ms cubic-bezier(.2,.7,.2,1) both",
              boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${frag.accent} 45%, transparent), inset 0 0 70px -24px color-mix(in srgb, ${frag.accent} 38%, transparent), inset 0 -90px 90px -70px color-mix(in srgb, ${frag.second} 30%, transparent)`,
            }}
          >
            {/* the piece's own crystal, lying in the corner it was cut from */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fragmentSrc(frag)}
              alt=""
              draggable={false}
              className="absolute -right-[12%] -top-[8%] w-[62%] max-w-[420px] select-none opacity-[0.17]"
              style={{ transform: "rotate(-8deg)" }}
            />
          </div>
          <button
            type="button"
            data-testid="fragment-back"
            aria-label={t("Back to the Mirror")}
            onClick={back}
            className="absolute left-2 top-2 z-[7] flex h-9 items-center gap-1.5 rounded-full border bg-background/75 py-1 pl-2 pr-3 text-xs backdrop-blur-sm transition-transform active:scale-95"
            style={{ borderColor: `color-mix(in srgb, ${frag.accent} 50%, transparent)`, color: frag.accent }}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t(frag.label)}</span>
          </button>
        </>
      )}
    </>
  );
}

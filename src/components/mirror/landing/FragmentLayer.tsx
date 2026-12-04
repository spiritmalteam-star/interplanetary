"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Gem, Maximize2, Minimize2, Volume2, VolumeX, X } from "lucide-react";
import { bootSound, glassBack, glassClick, glassHover, setSoundEnabled, soundEnabled } from "@/lib/mirror/glass-audio";
import { useMirror } from "@/lib/mirror-store";
import { useFragments } from "@/lib/mirror/fragment-store";
import {
  FRAGMENTS,
  FRAGMENT_BY_ID,
  FRAGMENT_CANVAS,
  FRAGMENT_PLATE,
  PROFILE_SHARD,
  centerPct,
  fragmentSrc,
  localClipPath,
  profileClipPath,
  profileShardSrc,
  zoomFactor,
  type FragmentDef,
  type FragmentId,
} from "@/lib/mirror/fragments";
import { useT } from "@/lib/i18n";
import { CrystalOverlayToggle, ScopeExit } from "./CrystalChrome";
import { useCrystalPrefs, useCrystalView } from "@/lib/mirror/crystal-prefs";
import { wornKit } from "@/lib/mirror/crystal-ready";
import { HouseIndex } from "./HouseIndex";

/* THE MIRROR'S FRAGMENTS — one crystal, fourteen pieces.

   A layer that lives INSIDE the chat's own window. The mosaic is an
   entrance, never a replacement: tapping a piece zooms into it
   (transform + opacity only), calls the very handler the crown's
   hands already call, and the window wears that piece's light, its
   own crystal-cut and a way back. The chat underneath is the same
   chat — typing, sending, every hand works exactly as before. */

const ZOOM_MS = 560;

/** pieces that wear a kit and are entered by a landing scope (the Mirror's own default scope is not one) */
const ADOPTED: readonly FragmentId[] = ["hyperx", "quantum"];

export default function FragmentLayer({
  onExpand,
  onMinimize,
  immersive = false,
}: {
  onExpand?: () => void;
  onMinimize?: () => void;
  /** the Mirror is the door: no landing page to fold back to — the house index stands in the corner cluster instead */
  immersive?: boolean;
}) {
  const t = useT();
  const [sound, setSound] = useState(true);
  const scroller = useRef<HTMLDivElement>(null);
  const { enabled, open, active } = useFragments();
  const wornView = useCrystalView(active ?? "none");
  const [zoomId, setZoomId] = useState<string | null>(null);
  const timers = useRef<number[]>([]);
  const reduced = useRef(false);
  const landingScope = useMirror((s) => s.landingScope);

  /* ONE IMPLEMENTATION OF A SCOPE: a workplace that wears a kit wears it
     however the visitor arrived — through the mosaic or through ordinary
     navigation. Arriving by scope adopts the piece; leaving the scope by
     ordinary navigation lets it go (the mosaic stays shut). */
  useEffect(() => {
    if (!enabled || zoomId) return;
    const adopt = ADOPTED.find((id) => {
      const e = FRAGMENT_BY_ID[id]?.entrance;
      return e?.kind === "scope" && e.key === landingScope;
    });
    if (adopt && active !== adopt) useFragments.getState().enter(adopt, "mirror");
    else if (!adopt && active && (ADOPTED as readonly string[]).includes(active)) {
      const e = FRAGMENT_BY_ID[active]?.entrance;
      if (e?.kind === "scope" && e.key !== landingScope) useFragments.getState().release();
    }
  }, [enabled, landingScope, active, zoomId]);

  useEffect(() => {
    useFragments.getState().boot();
    useCrystalPrefs.getState().boot();
    setSound(bootSound());
    reduced.current = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const ts = timers.current;
    return () => ts.forEach((x) => window.clearTimeout(x));
  }, []);

  const pick = useCallback((f: FragmentDef) => {
    if (zoomId) return;
    glassClick(f.position - 1);
    const el = scroller.current;
    if (el) {
      const stageW = el.scrollWidth;
      el.scrollTo({ left: (centerPct(f).x / 100) * stageW - el.clientWidth / 2, behavior: "auto" });
    }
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
    glassBack();
    useFragments.getState().leave();
  }, [active]);

  useEffect(() => {
    if (!open && !active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      /* an open sheet or dialog owns the Escape key: it closes first and the way back stays (CI showed Escape on the hall's
         publish sheet leaving the whole room) */
      if (active && document.querySelector('[role="dialog"][aria-modal="true"], [role="alertdialog"]')) return;
      if (active) back();
      else useFragments.getState().closeMosaic();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, active, back]);

  /* the mosaic is the front door: it stands open on the visit's first full-screen */
  useEffect(() => {
    if (!enabled || !onMinimize || active) return;
    try {
      if (window.sessionStorage.getItem("mirror:fragments-auto-open") === "1") return;
      window.sessionStorage.setItem("mirror:fragments-auto-open", "1");
    } catch {
      /* once per load then */
    }
    useFragments.getState().openMosaic();
  }, [enabled, onMinimize, active]);

  useEffect(() => {
    if (!open) return;
    const el = scroller.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, [open]);

  if (!enabled) return null;
  const toggleSound = () => {
    const next = !soundEnabled();
    setSoundEnabled(next);
    setSound(next);
    if (next) glassClick(3);
  };
  const soundBtn = (cls: string) => (
    <button
      type="button"
      data-testid="fragments-sound"
      aria-pressed={sound}
      aria-label={sound ? t("Glass sound: on") : t("Glass sound: off")}
      onClick={toggleSound}
      className={cls}
    >
      {sound ? <Volume2 className="h-4 w-4" aria-hidden="true" /> : <VolumeX className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
  const fullBtn = (cls: string) =>
    onExpand || onMinimize ? (
      <button
        type="button"
        data-testid="fragments-fullscreen"
        aria-label={onMinimize ? t("Leave full screen") : t("Full screen")}
        onClick={() => (onMinimize ? onMinimize() : onExpand?.())}
        className={cls}
      >
        {onMinimize ? <Minimize2 className="h-4 w-4" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}
      </button>
    ) : null;
  const chip = `scope-exit flex items-center justify-center rounded-full border border-white/20 bg-black/40 text-white/80 backdrop-blur-sm ${immersive ? "h-11 w-11" : "h-9 w-9"}`;
  const frag = active ? FRAGMENT_BY_ID[active] : null;
  /* a piece with its own kit wears the studio instead of the old art:
     no picture over the window, no wash, no crest — only the way back */
  const kitted = frag ? Boolean(wornKit(frag.id)) : false;

  return (
    <>
      {/* the launcher — a small crystal at the window's corner */}
      {!open && !frag && (
        <button
          type="button"
          data-testid="fragments-launch"
          aria-label={t("Open the Mirror's fragments")}
          onClick={() => useFragments.getState().openMosaic()}
          className={`absolute left-2 top-2 z-[6] flex items-center justify-center rounded-full border border-[color-mix(in_srgb,var(--scope-a,#d8b571)_40%,transparent)] bg-background/70 text-[var(--scope-a,#d8b571)] backdrop-blur-sm transition-transform active:scale-95 ${immersive ? "h-11 w-11" : "h-9 w-9"}`}
        >
          <Gem className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      {!open && !frag && (
        <div className={`absolute top-2 z-[6] flex gap-1.5 ${immersive ? "left-14" : "left-12"}`}>
          {soundBtn(chip)}
          {fullBtn(chip)}
          {immersive && <HouseIndex chipClass={chip} />}
        </div>
      )}

      {/* the mosaic */}
      {open && (
        <div
          data-testid="fragments-mosaic"
          role="dialog"
          aria-label={t("The Mirror's fragments")}
          className="absolute inset-0 z-[8] flex items-center justify-center overflow-hidden bg-[#0a0912]"
          style={{ containerType: "size", opacity: zoomId ? 0 : 1, transition: `opacity ${ZOOM_MS}ms ease-in` }}
        >
          <div ref={scroller} className="absolute inset-0 overflow-x-auto overflow-y-hidden overscroll-contain">
          <div
            className="relative mx-auto"
            style={{
              aspectRatio: `${FRAGMENT_CANVAS.width} / ${FRAGMENT_CANVAS.height}`,
              width: "max(100cqw, 150cqh)",
              top: "50%",
              translate: "0 -50%",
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
            <img src={FRAGMENT_PLATE} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-40" />
            {FRAGMENTS.map((f) => (
              <button
                key={f.id}
                type="button"
                data-testid={`fragment-${f.id}`}
                aria-label={t(f.label)}
                onClick={() => pick(f)}
                onPointerEnter={(e) => e.pointerType !== "touch" && glassHover(f.position - 1)}
                onFocus={() => glassHover(f.position - 1)}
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
            {/* THE PROFILE SHARD — the one approved addition: a symbolic portrait in the corner,
                opening the visitor's own page. It sits above the starfield corner of the Healing
                piece and takes nothing from any other piece's art or hit region. */}
            <button
              type="button"
              data-testid="mosaic-profile"
              aria-haspopup="dialog"
              aria-label={t("Profile")}
              title={t("Profile")}
              onClick={() => {
                glassClick(0);
                useMirror.getState().openProfilePage();
              }}
              onPointerEnter={(e) => e.pointerType !== "touch" && glassHover(0)}
              className="group absolute z-[3] p-0 outline-none transition-transform duration-200 hover:scale-[1.06] focus-visible:scale-[1.06] active:scale-[0.97]"
              style={{
                left: `${(PROFILE_SHARD.bounds.x / FRAGMENT_CANVAS.width) * 100}%`,
                top: `${(PROFILE_SHARD.bounds.y / FRAGMENT_CANVAS.height) * 100}%`,
                width: `${(PROFILE_SHARD.bounds.width / FRAGMENT_CANVAS.width) * 100}%`,
                height: `${(PROFILE_SHARD.bounds.height / FRAGMENT_CANVAS.height) * 100}%`,
                clipPath: profileClipPath(),
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={profileShardSrc(false)}
                srcSet={`${profileShardSrc(true)} 240w, ${profileShardSrc(false)} 331w`}
                sizes="(max-width: 700px) 22vw, 10vw"
                alt=""
                draggable={false}
                className="h-full w-full select-none object-fill"
              />
            </button>
          </div>
          </div>
          <div className="absolute right-2 top-2 z-[2] flex gap-1.5">
            {soundBtn(chip)}
            {fullBtn(chip)}
            {immersive && <HouseIndex chipClass={chip} />}
            <button type="button" data-testid="fragments-close" aria-label={t("Close")} onClick={() => useFragments.getState().closeMosaic()} className={chip}>
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* the worn fragment — light, cut and the way back; the chat below is untouched */}
      {frag && (
        <>
          {!kitted && (
          <div
            aria-hidden="true"
            data-testid="fragment-frame"
            data-crystal={wornView === "crystal" ? "on" : "off"}
            className={`pointer-events-none absolute inset-0 z-[5] overflow-hidden ${wornView === "crystal" ? "" : "hidden"}`}
          >
            {/* the opening: the piece's own picture fills the window, then settles */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fragmentSrc(frag)} alt="" draggable={false} className="frag-open absolute inset-0 h-full w-full object-cover" />
            {/* the living atmosphere: the piece's own art stays — wide at the edges, clear in the centre where the words are — and drifts very slowly */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fragmentSrc(frag)} alt="" draggable={false} className="frag-atmos absolute inset-0 h-full w-full select-none object-cover" />
            {/* the fragment's own colour washes the whole window, so the chat below is lit by it */}
            <div
              className="absolute inset-0"
              style={{ background: `linear-gradient(158deg, color-mix(in srgb, ${frag.accent} 20%, transparent), transparent 42%, color-mix(in srgb, ${frag.second} 18%, transparent))` }}
            />
            <div
              className="absolute inset-0"
              style={{
                boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${frag.accent} 55%, transparent), inset 0 0 90px -20px color-mix(in srgb, ${frag.accent} 45%, transparent), inset 0 -110px 100px -80px color-mix(in srgb, ${frag.second} 40%, transparent)`,
              }}
            />
          </div>
          )}
          {/* the crest: whose room this is, in the fragment's own light */}
          {!kitted && (
          <div
            data-testid="fragment-crest"
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-2 z-[6] hidden -translate-x-1/2 items-baseline gap-2 whitespace-nowrap rounded-full border px-3.5 py-1 backdrop-blur-sm lg:flex"
            style={{
              borderColor: `color-mix(in srgb, ${frag.accent} 45%, transparent)`,
              background: `color-mix(in srgb, ${frag.accent} 10%, color-mix(in srgb, var(--background) 62%, transparent))`,
              boxShadow: `0 0 22px -10px ${frag.accent}`,
            }}
          >
            <span className="text-[13px] tracking-[0.14em]" style={{ color: frag.accent }}>{t(frag.label)}</span>
            <span className="text-[11px] opacity-70">{t(frag.alt)}</span>
          </div>
          )}
          <div className="absolute left-1.5 right-1.5 top-1 z-[7] flex items-center gap-1.5">
            <div data-testid="fragment-back" className="min-w-0">
              <ScopeExit label={t(frag.label)} onExit={back} color={frag.accent} compact iconOnly={kitted} />
            </div>
            <div className="ml-auto flex shrink-0 gap-1">
              {soundBtn(chip)}
              {fullBtn(chip)}
              <CrystalOverlayToggle scope={frag.id} className="h-9 w-9" />
            </div>
          </div>
        </>
      )}
    </>
  );
}

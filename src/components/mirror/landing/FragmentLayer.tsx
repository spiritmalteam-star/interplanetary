"use client";

import { WORKSPACES, WORKSPACE_ORDER } from "@/lib/mirror/workspaces";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Compass, FileText, Gem, Info, Landmark, UserRound, Users } from "lucide-react";
import { bootSound, glassBack, glassClick, glassHover, setSoundEnabled, soundEnabled } from "@/lib/mirror/glass-audio";
import { useMirror } from "@/lib/mirror-store";
import { HOME_FRAGMENT, MOSAIC_HIDDEN, useFragments } from "@/lib/mirror/fragment-store";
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
import { ControlsShard, ScopeExit } from "./CrystalChrome";
import { useCrystalPrefs, useCrystalView } from "@/lib/mirror/crystal-prefs";
import { wornKit } from "@/lib/mirror/crystal-ready";
import dynamic from "next/dynamic";
import { worldFor, SYSTEM_WORLD } from "@/lib/mirror/crystal-worlds";
import { CrystalWorld } from "../world/CrystalWorld";
import { WorldHands } from "../world/WorldHands";
import { SystemRoom } from "../SimpleMirrorRoom";
import { HouseIndex, HOUSE_PAGES } from "./HouseIndex";
/* the dock rides in its own chunk — the first paint never carries the music room's code */
const AetherMixDock = dynamic(() => import("../music/AetherMix").then((m) => m.AetherMixDock), { ssr: false });
const ReflectChamber = dynamic(() => import("../world/ReflectChamber"), { ssr: false });
const MercuryField = dynamic(() => import("../world/MercuryField").then((m) => m.MercuryField), { ssr: false });
const CrystalWorldHost = dynamic(() => import("../world/CrystalWorldHost"), { ssr: false });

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
  /* THE CURTAIN: from the moment a piece is chosen until the room it opens truly stands (its code may still be crossing on the first visit),
     the mosaic's own dark ground stays up — the old conversation never shows through a room still in flight. It fades over the standing room. */
  const [curtain, setCurtain] = useState<"up" | "fading" | null>(null);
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

  /* home is the central Mirror: a scope left in this tab's memory (HyperX, Quantum…) must not carry the visit into another room */
  useEffect(() => {
    if (!MOSAIC_HIDDEN) return;
    const m = useMirror.getState();
    if (useFragments.getState().active === HOME_FRAGMENT && m.landingScope !== "mirror") m.setLandingScope("mirror");
  }, []);

  useEffect(() => {
    useFragments.getState().boot();
    useCrystalPrefs.getState().boot();
    /* the sound's own flag lives outside React's render — the read is
       deferred a breath so the effect never sets state synchronously */
    timers.current.push(window.setTimeout(() => setSound(bootSound()), 0));
    reduced.current = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const ts = timers.current;
    return () => ts.forEach((x) => window.clearTimeout(x));
  }, []);

  const pick = useCallback((f: FragmentDef) => {
    if (zoomId) return;
    /* THE ROOM'S OWN HEAD START — the chosen room's code begins its
       own crossing the moment the hand touches the piece: during the
       zoom the chunk arrives, and when the mosaic parts the room
       already stands — no frame of the bare chat shines beneath a
       room still in flight (the same prefetch warms the very chunk
       the host's dynamic import will use). */
    if (worldFor(f.id)) void import("../world/CrystalWorldHost").catch(() => {});
    else if (f.id === "mirror-core") void import("../world/ReflectChamber").catch(() => {});
    else if (f.entrance.kind === "tab") void import("../living/ToolWorkspace").catch(() => {});
    setCurtain("up");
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
      else if (!worldFor(f.id)) m.openToolTab(f.entrance.key);
      setZoomId(null);
    };
    if (reduced.current) return apply();
    setZoomId(f.id);
    timers.current.push(window.setTimeout(apply, ZOOM_MS));
  }, [zoomId]);

  useEffect(() => {
    if (open && !zoomId) { setCurtain(null); return; }
    if (curtain !== "up" || zoomId) return;
    /* the mosaic has parted: wait for the room's own frame to stand and paint (a breath at least, two seconds at most) */
    const started = performance.now();
    let raf = 0;
    let done = false;
    const standing = () => !!document.querySelector(".kf-frame, .ae-frame, .crystal-world, .rc-room, [data-testid='tool-workspace']");
    const tick = () => {
      if (done) return;
      const waited = performance.now() - started;
      if ((standing() && waited > 160) || waited > 2200) {
        /* two frames so the room has painted beneath the curtain */
        raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => { if (!done) setCurtain("fading"); }); });
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { done = true; cancelAnimationFrame(raf); };
  }, [curtain, zoomId, open]);
  useEffect(() => {
    if (curtain !== "fading") return;
    const id = window.setTimeout(() => setCurtain(null), 360);
    return () => window.clearTimeout(id);
  }, [curtain]);

  /* NO BARE FLOOR: in the full-screen Mirror the old chat floor (the canopy's "what do you wish to remember" page) must never stand on its
     own. Whenever nothing is worn, no room or page stands, and the mosaic is shut — after signing in, after a deep-linked room closes, after
     a scope is let go — the mosaic (the home) opens again. Laid before paint, so not even one frame of the old floor shows. The conventional
     landing (?landing=1, ?mosaic=0) keeps its own slot. */
  const toolOpen = useMirror((s) => s.activeToolTab !== null);
  const pageOpen = useMirror((s) => s.profilePageOpen || s.gatheringPortalOpen);
  const fullscreen = useMirror((s) => s.portalFullscreen);
  useLayoutEffect(() => {
    if (!enabled || open || active || zoomId || curtain) return;
    /* the central Mirror is home while the mosaic is hidden: no bare floor anywhere, fullscreen or not */
    if (!fullscreen && !immersive && !MOSAIC_HIDDEN) return;
    if (toolOpen || pageOpen) return;
    if (/[?&](landing=(1|true|yes)|mosaic=0)(&|$)/.test(window.location.search)) return;
    useFragments.getState().openMosaic();
  }, [enabled, open, active, zoomId, curtain, fullscreen, immersive, toolOpen, pageOpen]);

  /* THE WARM HALLS: while the visitor looks at the mosaic, the rooms' code crosses quietly one by one in idle moments, so the first touch opens a room that is
     already here (never on a saving or slow line, never while the page is busy). */
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType ?? "")) return;
    const jobs: Array<() => Promise<unknown>> = [
      () => import("../world/CrystalWorldHost"),
      () => import("../world/ReflectChamber"),
      () => import("../living/ToolWorkspace"),
      ...WORKSPACE_ORDER.map((id) => () => WORKSPACES[id].loader()),
    ];
    let cancelled = false;
    let handle = 0;
    const idle = (fn: () => void) => {
      const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
      handle = w.requestIdleCallback ? w.requestIdleCallback(fn, { timeout: 1500 }) : window.setTimeout(fn, 250);
    };
    const next = () => {
      if (cancelled) return;
      const job = jobs.shift();
      if (!job) return;
      job().catch(() => undefined).finally(() => idle(next));
    };
    idle(next);
    return () => {
      cancelled = true;
      const w = window as Window & { cancelIdleCallback?: (h: number) => void };
      if (w.cancelIdleCallback) w.cancelIdleCallback(handle);
      window.clearTimeout(handle);
    };
  }, [open]);

  const back = useCallback(() => {
    const m = useMirror.getState();
    const { prior } = useFragments.getState();
    const f = active ? FRAGMENT_BY_ID[active] : null;
    if (f?.entrance.kind === "tab" && !worldFor(f.id)) m.closeWorkspace();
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
      /* the mosaic is the home: Escape leaves a worn room, and never closes the home itself (nor the central Mirror while it is home) */
      if (active && !(MOSAIC_HIDDEN && active === HOME_FRAGMENT)) back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, active, back]);



  useEffect(() => {
    if (!open) return;
    const el = scroller.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, [open]);

  const systemOpen = useMirror((s) => s.activeToolTab === "system");

  if (!enabled) return null;
  const toggleSound = () => {
    const next = !soundEnabled();
    setSoundEnabled(next);
    setSound(next);
    if (next) glassClick(3);
  };
  /* ONE CONTROLS SHARD holds the glass sound, the full screen and (inside a worn fragment) the crystal/normal view */
  const doorPill = "rm-pill sh-item";
  const homeDoors = (
    <>
      <button type="button" data-testid="home-profile" className={doorPill} onClick={() => useMirror.getState().openProfilePage()}>
        <UserRound className="h-4 w-4" aria-hidden="true" />
        <span>{t("Profile and sign in")}</span>
      </button>
      <button type="button" data-testid="home-gathering" className={doorPill} onClick={() => useMirror.getState().openGatheringPortal()}>
        <Users className="h-4 w-4" aria-hidden="true" />
        <span>{t("The Gathering")}</span>
      </button>
      <button type="button" data-testid="house-system" className={doorPill} onClick={() => useMirror.getState().openToolTab("system")}>
        <Landmark className="h-4 w-4" aria-hidden="true" />
        <span>{t("System — how institutions and societies work")}</span>
      </button>
      <button type="button" data-testid="home-about" className={doorPill} onClick={() => useMirror.getState().openAbout()}>
        <Info className="h-4 w-4" aria-hidden="true" />
        <span>{t("About us, privacy and terms")}</span>
      </button>
      <button type="button" data-testid="house-tour" className={doorPill} onClick={() => useMirror.getState().openTour()}>
        <Compass className="h-4 w-4" aria-hidden="true" />
        <span>{t("Welcome tour")}</span>
      </button>
      {HOUSE_PAGES.map((pg) => (
        <a key={pg.href} href={pg.href} className={doorPill}>
          <FileText className="h-4 w-4" aria-hidden="true" />
          <span>{t(pg.label)}</span>
        </a>
      ))}
      <a href="/?landing=1" data-testid="house-landing" className={doorPill}>
        <FileText className="h-4 w-4" aria-hidden="true" />
        <span>{t("The long introduction")}</span>
      </a>
    </>
  );
  const controls = (crystalScope?: string, accent?: string, art?: string, extra?: ReactNode, theme = false) => (
    <ControlsShard
      theme={theme}
      extra={extra}
      accent={accent}
      art={art}
      sound={sound}
      onSound={toggleSound}
      fullOn={onExpand || onMinimize ? Boolean(onMinimize) : undefined}
      onFull={onExpand || onMinimize ? () => (onMinimize ? onMinimize() : onExpand?.()) : undefined}
      crystalScope={crystalScope}
    />
  );
  const chip = "sh-shard sh-shard--tool";
  const frag = active ? FRAGMENT_BY_ID[active] : null;
  const world = frag ? worldFor(frag.id) : null;
  const chamber = frag?.id === "mirror-core";
  /* a piece with its own kit wears the studio instead of the old art:
     no picture over the window, no wash, no crest — only the way back */
  const kitted = frag ? Boolean(wornKit(frag.id)) : false;

  return (
    <>
      {/* the Aether Mix keeps playing while other realms are explored — a small indicator with a pause hand */}
      <AetherMixDock />
      {/* the launcher — a small crystal at the window's corner */}
      {!open && !frag && (
        <button
          type="button"
          data-testid="fragments-launch"
          aria-label={t("Open the Mirror's fragments")}
          onClick={() => useFragments.getState().openMosaic()}
          style={{ "--sh-accent": "var(--scope-a, #d8b571)" } as CSSProperties}
          className="sh-shard sh-shard--gem absolute left-2 top-2 z-[6]"
        >
          <Gem className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      {!open && !frag && (
        <div className="absolute left-[4.25rem] top-2 z-[6] flex items-center gap-2">
          {controls()}
          {immersive && <HouseIndex chipClass={chip} labelled />}
        </div>
      )}

      {/* the curtain — the mosaic's own ground, held until the chosen room stands */}
      {curtain && !open && (
        <div
          aria-hidden="true"
          data-testid="fragments-curtain"
          className="pointer-events-none absolute inset-0 z-[8] bg-[#0a0912]"
          style={{ opacity: curtain === "fading" ? 0 : 1, transition: "opacity 320ms ease-out" }}
        />
      )}

      {/* the mosaic */}
      {open && (
        <div
          data-testid="fragments-mosaic"
          role="dialog"
          aria-label={t("The Mirror's fragments")}
          className="absolute inset-0 z-[8] flex items-center justify-center overflow-hidden bg-[#0a0912]"
          style={{ containerType: "size" }}
        >
          {/* the pieces fade INTO the mosaic's own dark ground, never into whatever stands beneath it (the old chat floor showed through the
              fading container for a breath before the category opened): the container itself stays opaque until the room replaces it */}
          <div
            ref={scroller}
            className="absolute inset-0 overflow-x-auto overflow-y-hidden overscroll-contain"
            style={{ opacity: zoomId ? 0 : 1, transition: `opacity ${ZOOM_MS}ms ease-in` }}
          >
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
                className="mosaic-swim group absolute p-0 outline-none transition-transform duration-200 hover:scale-[1.03] focus-visible:scale-[1.03] active:scale-[0.98]"
                style={{
                  ["--wx" as string]: (f.bounds.x + f.bounds.width / 2) / FRAGMENT_CANVAS.width,
                  ["--wy" as string]: (f.bounds.y + f.bounds.height / 2) / FRAGMENT_CANVAS.height,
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
          {/* the liquid veil — a nearly transparent mercury sheen over the pieces; it never takes a touch */}
          <MercuryField variant="veil" className="mosaic-veil" />
          {/* home: ONE Configuration jewel — Profile, the Gathering, About / Terms / Privacy and the view settings live inside it */}
          <div className="absolute right-2 top-2 z-[2] flex items-center gap-2" style={{ top: "max(0.5rem, env(safe-area-inset-top))", right: "max(0.5rem, env(safe-area-inset-right))" }}>
            {controls(undefined, undefined, undefined, homeDoors, true)}
          </div>
        </div>
      )}

      {/* the worn fragment — light, cut and the way back; the chat below is untouched */}
      {/* a crystal world: the rim, the jewels, the plate and the hands are one thing (its own full-viewport shell) */}
      {frag && world && <CrystalWorldHost def={world} onBack={back} controls={controls(frag.id, frag.accent)} />}
      {!frag && systemOpen && (
        <CrystalWorld
          def={SYSTEM_WORLD}
          active="explore"
          onPick={() => {}}
          onBack={() => { useMirror.getState().closeWorkspace(); useFragments.getState().openMosaic(); }}
          controls={<WorldHands>{controls()}</WorldHands>}
        >
          <div className="cc-scroll nice-scroll" data-testid="system-room"><SystemRoom /></div>
        </CrystalWorld>
      )}
      {frag && chamber && <ReflectChamber onBack={back} controls={controls(frag.id, frag.accent)} />}
      {frag && !world && !chamber && (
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
          {/* the strip spans the top edge only to hold its two hands: it lets every touch between them fall through to the room's own tools */}
          <div className="pointer-events-none absolute left-2 right-2 top-1.5 z-[7] flex items-center gap-2">
            <div data-testid="fragment-back" className="pointer-events-auto min-w-0">
              <ScopeExit label={t(frag.label)} onExit={back} color={frag.accent} compact iconOnly={kitted} />
            </div>
            <div className="pointer-events-auto ml-auto flex shrink-0 items-center gap-2">{controls(frag.id, frag.accent)}</div>
          </div>
        </>
      )}
    </>
  );
}

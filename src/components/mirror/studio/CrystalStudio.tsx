"use client";

import { MercuryField } from "../world/MercuryField";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { X } from "lucide-react";
import { worldBg } from "@/lib/mirror/crystal-worlds";
import { useT } from "@/lib/i18n";
import { useMirror } from "@/lib/mirror-store";
import { KITS, kitSrc, type KitId } from "@/lib/mirror/crystal-kit";
import { GEO } from "@/lib/mirror/crystal-geometry";
import { ART_GEO } from "@/lib/mirror/crystal-art";
import { CrystalHostContext, CrystalKitContext } from "@/lib/mirror/crystal-context";
import { usePublished } from "@/lib/mirror/workspace-actions";
import { usePublishedScenes } from "@/lib/mirror/scene-store";
import { compose, isTall, type Rect } from "@/lib/mirror/crystal-compose";
import { bindingOf, type Binding } from "@/lib/mirror/tool-board";
import { useWorkspace } from "@/lib/mirror/workspace-store";
import { useLandingBridge } from "@/lib/mirror/landing-bridge";
import ToolBoardPanel from "./ToolBoardPanel";
import { kitEnter, kitHover, kitTool } from "@/lib/mirror/glass-audio";
import dynamic from "next/dynamic";

/* THE QUANTUM LAB — the instruments' own page of code: the bench travels
   only when its jewel is opened, never with the cover. */
const ScopeLabDeck = dynamic(
  () => import("../ScopeLabDeck").then((m) => ({ default: m.ScopeLabDeck })),
  { ssr: false, loading: () => null }
);

/* THE CRYSTAL STUDIO — one workplace, one crystal.

   A large central plate holds the live room (or the open tool); the
   complementary fragments stand assembled against its edges. Choosing a
   fragment makes it the plate and the old plate takes its place; once
   the visitor reads or speaks, the fragments settle into a compact
   arrangement so the words have the room. On a phone the same pieces
   reassemble vertically.

   The art is built from the supplied pieces: every fragment is its
   native crystal; the plate is the kit's own rim, drawn at the plate's
   size from measured slices, with its centre cut clear so live words,
   images and controls stand INSIDE it. Art never takes a tap (pointer
   events none, aria-hidden, no text in it); the fragment's silhouette is
   its hit area, and the window inside the plate owns scrolling, selection
   and typing.

   The tree is the same with or without a kit — root, frame, item 0 (the
   room), so wearing or leaving a kit never remounts the chamber. */

/** a piece's measured outline: finished jewels (art kits) have their own; plates and classic pieces use the kit's rim geometry */
const pieceGeo = (kit: KitId, art: boolean, key: string) => (art && key !== "main" ? ART_GEO[kit]?.[key] : null) ?? GEO[kit][key];

const poly = (p: number[][]) => `polygon(${p.map(([x, y]) => `${x}% ${y}%`).join(",")})`;

/** The rim's inner opening, mapped through the nine-slice to this plate's size:
    returns the window box (px, relative to the plate) and its clip polygon. */
function windowGeom(g: { w: number; h: number; inner: number[][] }, W: number, H: number, sc: number) {
  const T = g.h * 0.4;
  const L = g.w * 0.2;
  const mx = (px: number) => (px < L ? px * sc : px > g.w - L ? W - (g.w - px) * sc : L * sc + ((px - L) * (W - 2 * L * sc)) / (g.w - 2 * L));
  const my = (py: number) => (py < T ? py * sc : py > g.h - T ? H - (g.h - py) * sc : T * sc + ((py - T) * (H - 2 * T * sc)) / (g.h - 2 * T));
  const pts = g.inner.map(([x, y]) => [mx((x / 100) * g.w), my((y / 100) * g.h)]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  // the largest rectangle inside the opening (content stands here; the glass fills the rest)
  const inside = (x: number, y: number) => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const bw = x1 - x0, bh = y1 - y0;
  // the content stands as wide as the opening allows: the rim is a translucent glass edge, so the
  // corners may meet its slant by a hair (the clip below still follows the opening exactly)
  const tolX = 0.035 * bw, tolY = (bw / bh < 1.1 ? 0.09 : 0.07) * bh;
  const padX = Math.max(8, Math.round(0.025 * bw));
  let ty = 0;
  while (
    ty < 0.45 &&
    !([[x0 + padX + tolX, y0 + ty * bh + tolY], [x1 - padX - tolX, y0 + ty * bh + tolY], [x0 + padX + tolX, y1 - ty * bh - tolY], [x1 - padX - tolX, y1 - ty * bh - tolY]].every(([x, y]) => inside(x, y)))
  ) ty += 0.01;
  const padY = Math.round(ty * bh + 2);
  const padB = padY + Math.round(0.035 * bh);
  const clip = `polygon(${pts.map(([x, y]) => `${(x - x0).toFixed(1)}px ${(y - y0).toFixed(1)}px`).join(",")})`;
  return { x: x0, y: y0, w: bw, h: bh, clip, padX, padY, padB };
}

/** label size that keeps the longest word whole inside the fragment */
function labelSize(text: string, w: number) {
  const longest = text.split(/\s+/).reduce((m, t) => Math.max(m, [...t].length), 1);
  return Math.max(9.5, Math.min(15, w * 0.075, (w * 0.84) / (longest * 0.6)));
}

interface Item {
  /** kit tool number (1-based); 0 = the room */
  n: number;
  binding: Binding | null;
  label: string;
}

export default function CrystalStudio({
  kit,
  className,
  style,
  children,
}: {
  kit: KitId | undefined;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const t = useT();
  const k = kit ? KITS[kit] : null;
  /* the kit's own Compact Crystal control skins (action / input / toggle); the shared set stays the default */
  const skinDir = kit === "aether-music" ? "aether" : kit;
  const skin = (skinDir
    ? { "--cx-action": `url(/crystal-world/ui/${skinDir}/action.webp)`, "--cx-input": `url(/crystal-world/ui/${skinDir}/input-night.webp)`, "--cx-toggle-on": `url(/crystal-world/ui/${skinDir}/toggle-on.webp)`, "--cx-toggle-off": `url(/crystal-world/ui/${skinDir}/toggle-off.webp)` }
    : {}) as CSSProperties;
  const areaRef = useRef<HTMLDivElement>(null);
  const roomRef = useRef<HTMLDivElement | null>(null);
  const [roomEl, setRoomEl] = useState<HTMLElement | null>(null);
  const holdRoom = useCallback((el: HTMLDivElement | null) => {
    roomRef.current = el;
    setRoomEl(el);
  }, []);
  const [size, setSize] = useState({ W: 0, H: 0 });
  const [h, setH] = useState(0);
  const { tool, mode: chosen, pick, setMode, boot } = useWorkspace();
  // the soft keyboard: the crystal gives the composer the whole visible window (content leads, art follows)
  const areaW0 = useRef(1000);
  const [kb, setKb] = useState<{ h: number; top: number } | null>(null);
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!vv) return;
    const onVv = () => {
      const typing = document.activeElement instanceof HTMLElement && /^(TEXTAREA|INPUT)$/.test(document.activeElement.tagName);
      const shrunk = window.innerHeight - vv.height > 140;
      setKb(typing && shrunk ? { h: Math.round(vv.height), top: Math.round(vv.offsetTop) } : null);
    };
    vv.addEventListener("resize", onVv);
    vv.addEventListener("scroll", onVv);
    document.addEventListener("focusout", onVv);
    return () => {
      vv.removeEventListener("resize", onVv);
      vv.removeEventListener("scroll", onVv);
      document.removeEventListener("focusout", onVv);
    };
  }, []);
  const [areaH, setAreaH] = useState(0);
  // a keyboard, or a window too short to share: the work takes the whole crystal
  const mode = kb || (areaH > 0 && areaH < 430 && areaW0.current < 700) ? "focus" : chosen;
  const openToolTab = useMirror((s) => s.openToolTab);
  const turns = useLandingBridge((b) => b.turns.length);
  const busy = useLandingBridge((b) => b.busy);
  const speak = useLandingBridge((b) => b.speak);

  useEffect(() => boot(), [boot]);
  // a different kit starts assembled at its room
  useEffect(() => {
    pick(null);
    setMode("assembled");
  }, [kit, pick, setMode]);

  useEffect(() => {
    const el = areaRef.current;
    if (!el || !k) return;
    const measure = () => { areaW0.current = el.clientWidth; setAreaH(el.clientHeight); setSize({ W: Math.round(el.clientWidth), H: Math.round(el.clientHeight) }); };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [k]);

  // the real actions the open workplace has published: a jewel stands only for something that works
  const published = usePublished(kit);
  /* a workplace whose fragments stand for real pictures publishes them: the fragment wears the picture instead of the kit's decoration */
  const liveScenes = usePublishedScenes(kit);
  const isArt = Boolean(k?.art);
  const items: Item[] = useMemo(() => {
    if (!k || !kit) return [{ n: 0, binding: null, label: "" }];
    const list: Item[] = [{ n: 0, binding: null, label: k.name }];
    for (const tl of k.tools) {
      const b = bindingOf(kit, tl.n);
      if (!b || b.kind === "room") continue;
      if (b.kind === "action" && !published?.[b.id]) continue;
      list.push({ n: tl.n, binding: b, label: tl.label });
    }
    return list;
  }, [k, kit, published]);

  const primary = Math.max(0, items.findIndex((i) => i.n === (tool ?? 0)));
  const aspects = useMemo(() => (kit ? items.map((i) => pieceGeo(kit, isArt, i.n === 0 ? "main" : String(i.n))).map((g) => g.w / g.h) : []), [kit, items, isArt]);
  const rects: Rect[] = useMemo(
    () => (k && size.W && size.H && items.length ? compose({ W: size.W, H: size.H, aspects, mode, primary, arrange: k.arrange }) : []),
    [k, size, aspects, mode, primary, items.length]
  );

  // reading or speaking settles the fragments (once per growth of the conversation)
  const seen = useRef(0);
  useEffect(() => {
    const now = turns + (busy ? 1 : 0);
    if (now > seen.current && chosen === "assembled") setMode("settled");
    seen.current = now;
  }, [turns, busy, chosen, setMode]);

  useEffect(() => {
    const el = roomRef.current;
    if (!el || !k) return;
    const measure = () => setH(Math.round(el.clientHeight));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [k, primary, mode]);

  // the workplace's own acoustic: a soft root-and-fifth on arrival, one scale step per piece (only after a tap, only if sound is on)
  useEffect(() => { if (kit) kitEnter(kit); }, [kit]);

  const choose = (it: Item) => {
    if (kit) kitTool(kit, it.n);
    if (it.n === 0) pick(null);
    else if (it.binding?.kind === "action") published?.[it.binding.id]?.run();
    else if (it.binding?.kind === "tab") {
      openToolTab(it.binding.key);
      pick(null);
    } else pick(it.n);
  };

  const active = items[primary];
  const board = active && active.n !== 0 && active.binding?.kind === "board" ? active.binding : null;
  const roomPrimary = primary === 0;

  // the tool plate covers the room only visually: the chamber stays mounted, unseen and unreachable
  useEffect(() => {
    const el = roomRef.current;
    if (!el) return;
    if (!roomPrimary) {
      el.setAttribute("inert", "");
      el.setAttribute("aria-hidden", "true");
    } else {
      el.removeAttribute("inert");
      el.removeAttribute("aria-hidden");
    }
  }, [roomPrimary]);

  // the crystal adapts to the content: the rim is drawn only as thick as this plate can spare
  const rimScale = (r: Rect) => Math.max(0.42, Math.min(1.1, Math.min(r.w, r.h * 1.3) / 800));
  const tall = size.W > 0 && isTall(size.W, size.H);
  /* AETHER MUSIC wears the final design: one continuous rim around the whole viewport, the violet palace behind it, and the room's own
     instruments (player, channeler, library, Ethermix) INSIDE — no detached fragments, no composed tool jewels. The same single room
     instance (one audio element, one set of jobs) is mounted here. */
  if (kit === "aether-music" && k) {
    return (
      <div className={`cs-root dark ${className ?? ""}`} data-testid="crystal-studio" style={{ ...skin, ...(kb ? { ...style, height: kb.h, transform: `translateY(${kb.top}px)` } : style) }}>
        <div
          className="cs-frame ae-frame"
          data-kit={kit}
          data-mode="settled"
          style={{ "--cs-accent": k.accent, "--cs-outer": k.outer, "--cw-base": k.outer, "--cw-accent": k.accent, ...worldBg("aether") } as CSSProperties}
        >
          <div className="cw-scene" aria-hidden="true" />
          <div className="ae-rim" aria-hidden="true" />
          <header className="ae-head">
            <h2>{t("Aether Music")}</h2>
          </header>
          <div ref={holdRoom} className="cs-room ae-room" data-testid="cs-room" style={h ? ({ "--app-h": `${h}px` } as CSSProperties) : undefined}>
            <CrystalKitContext.Provider value={kit}><CrystalHostContext.Provider value={roomEl}>{children}</CrystalHostContext.Provider></CrystalKitContext.Provider>
          </div>
        </div>
      </div>
    );
  }

  /* EVERY CATEGORY WEARS THE SAME FRAME — the Aether Music frame: one continuous rim around the whole viewport, the category's own backdrop
     (with its quiet mercury surface) inside it, the room's words and composer flowing straight on that backdrop (no middle plate), and the
     category's tools as buttons INSIDE the frame. The open tool's board stands over the room (the room stays mounted, unseen). */
  if (k && kit) {
    const tools = items.filter((it) => it.n !== 0);
    const toolOpen = !roomPrimary;
    return (
      <div className={`cs-root dark ${className ?? ""}`} data-testid="crystal-studio" style={{ ...skin, ...(kb ? { ...style, height: kb.h, transform: `translateY(${kb.top}px)` } : style) }}>
        <div
          className="cs-frame ae-frame kf-frame"
          data-kit={kit}
          data-mode="flow"
          data-tool-open={toolOpen ? "true" : undefined}
          style={{ "--cs-accent": k.accent, "--cs-outer": k.outer, "--cw-base": k.outer, "--cw-accent": k.accent, ...worldBg(kit) } as CSSProperties}
        >
          <div className="cw-scene" aria-hidden="true" />
          <MercuryField variant="scene" className="cw-mercury" />
          <div className="ae-rim" aria-hidden="true" />
          <header className="ae-head">
            <h2>{t(k.name)}</h2>
          </header>
          {tools.length > 0 && (
            <nav className="kf-rail" aria-label={t(k.name)} data-testid="kf-rail">
              {items.map((it) => {
                const act = it.binding?.kind === "action" ? published?.[it.binding.id] : undefined;
                const pressed = it.n === 0 ? roomPrimary : act && act.active !== undefined ? act.active : active?.n === it.n;
                return (
                  <button
                    key={it.n}
                    type="button"
                    className="kf-btn"
                    data-testid={it.n === 0 ? "kf-room" : "cs-tool"}
                    data-tool={it.n === 0 ? "room" : (k.tools[it.n - 1]?.id ?? "")}
                    aria-pressed={pressed}
                    aria-busy={act?.busy ? true : undefined}
                    aria-disabled={act?.disabled ? true : undefined}
                    title={it.n === 0 ? t("Back to the conversation") : t(k.tools[it.n - 1]?.summary ?? "")}
                    onClick={() => { if (!act?.disabled) choose(it); }}
                    onPointerEnter={(e) => { if (e.pointerType !== "touch") kitHover(kit, it.n); }}
                  >
                    {it.n === 0 ? t("Conversation") : t(it.label)}
                  </button>
                );
              })}
            </nav>
          )}
          <div className="kf-stage">
            <div className="cs-win kf-win" data-bare="true">
              <div
                ref={holdRoom}
                className="cs-room kf-room"
                data-testid="cs-room"
                data-covered={roomPrimary ? "false" : "true"}
                style={h ? ({ "--app-h": `${h}px` } as CSSProperties) : undefined}
              >
                <CrystalKitContext.Provider value={kit}><CrystalHostContext.Provider value={roomEl}>{children}</CrystalHostContext.Provider></CrystalKitContext.Provider>
              </div>
            </div>
            {toolOpen && active && (
              <div className="cs-win kf-panel" data-open="true">
                {kit === "quantum" && k.tools[active.n - 1]?.id === "experiment" ? (
                  <div className="cw-panel" data-testid="quantum-lab-plate">
                    <header className="cw-panel__head">
                      <div className="cw-panel__title">
                        <p>{t("The room's own instruments — prepare, measure, and hand a finding to the conversation.")}</p>
                      </div>
                    </header>
                    <ScopeLabDeck scope="quantum" accent={k.accent} onAsk={(q) => speak?.(q)} disabled={busy} />
                  </div>
                ) : (
                  board && <ToolBoardPanel kit={kit} n={active.n} binding={board} onClose={() => pick(null)} />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`cs-root dark ${className ?? ""}`}
      data-testid={k ? "crystal-studio" : undefined}
      style={{ ...skin, ...(kb ? { ...style, height: kb.h, transform: `translateY(${kb.top}px)` } : style) }}
    >
      <div
        className="cs-frame"
        data-kit={kit}
        data-mode={mode}
        data-primary={primary}
        style={k && kit ? ({ "--cs-accent": k.accent, "--cs-outer": k.outer, "--cs-scene": `url(${kitSrc(kit, isArt ? "art/scene.webp" : "main-plate-480.webp")})` } as CSSProperties) : undefined}
      >
        {k && kit && <MercuryField variant="scene" className="cs-mercury" />}
        <div ref={areaRef} className="cs-area">
          {items.map((it, i) => {
            const r = rects[i];
            const geoKey = it.n === 0 ? "main" : String(it.n);
            const g = kit ? pieceGeo(kit, isArt, geoKey) : null;
            const isPrimary = i === primary;
            const rg = kit ? GEO[kit].main : null; // the working plate always wears the kit's own adaptive rim
            const sc = r ? rimScale(r) : 1;
            const wg = rg && r && isPrimary ? windowGeom(rg, r.w, r.h, sc) : null;
            const tl = it.n === 0 ? null : k?.tools[it.n - 1];
            const sceneFile = it.n === 0 ? "main-plate-480.webp" : `tool-${it.n}-480.webp`;
            const sceneUrl = (it.n === 0 ? liveScenes?.main : tl ? liveScenes?.[tl.id] : undefined) ?? (kit ? kitSrc(kit, sceneFile) : "");
            const act = it.binding?.kind === "action" ? published?.[it.binding.id] : undefined;
            const style: CSSProperties = !k
              ? { left: 0, top: 0, width: "100%", height: "100%" }
              : r
              ? {
                  left: r.x,
                  top: r.y,
                  width: r.w,
                  height: r.h,
                  zIndex: r.z,
                  opacity: r.show,
                  transform: `rotate(${isPrimary ? 0 : r.rot}deg)`,
                  pointerEvents: r.show ? undefined : "none",
                }
              : { display: "none" };
            return (
              <div key={it.n} className="cs-item" data-testid={i === 0 ? "cs-item-room" : "cs-item"} data-tool={it.n || undefined} data-primary={isPrimary ? "true" : "false"} style={style}>
                {/* the fragment standing among the others: its own crystal */}
                {kit && g && isArt && tl && (
                  <div className="cs-sat cs-sat--jewel" aria-hidden="true" data-busy={act?.busy ? "true" : undefined} data-active={act?.active ? "true" : undefined} data-disabled={act?.disabled ? "true" : undefined}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={kitSrc(kit, `art/${tl.id}-${tl.widths[tl.widths.length - 1]}.webp`)}
                      srcSet={tl.widths.map((w) => `${kitSrc(kit, `art/${tl.id}-${w}.webp`)} ${w}w`).join(", ")}
                      sizes={r ? `${Math.round(r.w)}px` : "240px"}
                      alt=""
                      draggable={false}
                      decoding="async"
                    />
                    <span className="cs-sat__label" style={r ? { fontSize: labelSize(t(it.label), r.w) } : undefined}>{t(it.label)}</span>
                  </div>
                )}
                {kit && g && !isArt && (
                  <div className="cs-sat" aria-hidden="true">
                    <span className="cs-sat__scene" style={{ backgroundImage: `url(${sceneUrl})`, clipPath: poly(g.outer) }} />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={kitSrc(kit, `rim-${geoKey}.webp`)} alt="" draggable={false} decoding="async" />
                    <span className="cs-sat__label" style={r ? { fontSize: labelSize(t(it.label), r.w) } : undefined}>{t(it.label)}</span>
                  </div>
                )}
                {/* the same piece as the working plate: the kit's rim at this size, centre clear */}
                {kit && rg && r && (!isArt || it.n === 0) && (
                  <>
                    <span
                      className="cs-pl__scene"
                      aria-hidden="true"
                      style={{ backgroundImage: `url(${sceneUrl})` }}
                    />
                    <span
                      className="cs-pl__rim"
                      aria-hidden="true"
                      style={{
                        /* every room wears the same shared frame (the Aether Music rim) */
                        borderWidth: `${Math.max(12, Math.round(22 * sc))}px`,
                        borderImageSource: "url(/crystal-world/final/shared/stretchable_rim.webp)",
                        borderImageSlice: "30",
                        borderImageWidth: `${Math.max(12, Math.round(22 * sc))}px`,
                      }}
                    />
                  </>
                )}
                {/* the fragment's silhouette is its hit area */}
                {!isPrimary && g && (
                  <button
                    type="button"
                    className="cs-hit"
                    data-testid="cs-tool"
                    data-tool={it.n === 0 ? "room" : (k?.tools[it.n - 1].id ?? "")}
                    aria-label={it.n === 0 ? t("Back to the conversation") : `${t(it.label)} — ${t(k?.tools[it.n - 1].summary ?? "")}`}
                    style={{ clipPath: poly(g.outer) }}
                    aria-disabled={act?.disabled ? true : undefined}
                    aria-busy={act?.busy ? true : undefined}
                    aria-pressed={act && it.binding?.kind === "action" && act.active !== undefined ? act.active : undefined}
                    onClick={() => { if (!act?.disabled) choose(it); }}
                    onPointerEnter={(e) => { if (kit && e.pointerType !== "touch") kitHover(kit, it.n); }}
                  />
                )}
                {/* the window: live content inside the crystal */}
                <div
                  className="cs-win"
                  data-bare={k ? undefined : "true"}
                  data-open={isPrimary ? "true" : "false"}
                  aria-hidden={isPrimary ? undefined : true}
                  style={wg ? ({ left: wg.x, top: wg.y, width: wg.w, height: wg.h, clipPath: wg.clip, "--px": `${wg.padX}px`, "--py": `${wg.padY}px`, "--pb": `${wg.padB}px` } as CSSProperties) : undefined}
                >
                  {isPrimary && k && (
                    <header className="cs-wh">
                      <h2>{t(k?.name ?? "")}</h2>
                    </header>
                  )}
                  {it.n === 0 ? (
                    <div
                      ref={holdRoom}
                      className="cs-room"
                      data-testid="cs-room"
                      data-covered={roomPrimary ? "false" : "true"}
                      style={h ? ({ "--app-h": `${h}px` } as CSSProperties) : undefined}
                    >
                      <CrystalKitContext.Provider value={kit ?? null}><CrystalHostContext.Provider value={roomEl}>{children}</CrystalHostContext.Provider></CrystalKitContext.Provider>
                    </div>
                  ) : isPrimary && kit === "quantum" && k?.tools[it.n - 1]?.id === "experiment" ? (
                    /* THE QUANTUM LAB'S OWN HOME — the lab left the
                       conversation's quiet floor (the old chat frame's own
                       section): it lives behind the Experiments jewel now,
                       the same home the HealX instruments keep behind
                       theirs. Its hands speak into the one conversation. */
                    <div className="cw-panel" data-testid="quantum-lab-plate">
                      <header className="cw-panel__head">
                        <div className="cw-panel__title">
                          <p>{t("The room's own instruments — prepare, measure, and hand a finding to the conversation.")}</p>
                          <button
                            type="button"
                            className="cw-close"
                            aria-label={t("Back to the conversation")}
                            onClick={() => pick(null)}
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                            <span>{t("Conversation")}</span>
                          </button>
                        </div>
                      </header>
                      <ScopeLabDeck
                        scope="quantum"
                        accent={k.accent}
                        onAsk={(q) => speak?.(q)}
                        disabled={busy}
                      />
                    </div>
                  ) : (
                    isPrimary && board && kit && <ToolBoardPanel kit={kit} n={it.n} binding={board} onClose={() => pick(null)} />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

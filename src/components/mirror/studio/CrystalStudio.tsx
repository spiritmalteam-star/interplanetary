"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Maximize2, Minimize2, ChevronsUpDown as Unfold, ChevronsDownUp as Fold } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useMirror } from "@/lib/mirror-store";
import { KITS, kitSrc, type KitId } from "@/lib/mirror/crystal-kit";
import { GEO } from "@/lib/mirror/crystal-geometry";
import { compose, type Rect } from "@/lib/mirror/crystal-compose";
import { bindingOf, type Binding } from "@/lib/mirror/tool-board";
import { useWorkspace } from "@/lib/mirror/workspace-store";
import { useLandingBridge } from "@/lib/mirror/landing-bridge";
import ToolBoardPanel from "./ToolBoardPanel";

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

const poly = (p: number[][]) => `polygon(${p.map(([x, y]) => `${x}% ${y}%`).join(",")})`;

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
  const areaRef = useRef<HTMLDivElement>(null);
  const roomRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ W: 0, H: 0 });
  const [h, setH] = useState(0);
  const { tool, mode, pick, setMode, boot } = useWorkspace();
  const openToolTab = useMirror((s) => s.openToolTab);
  const turns = useLandingBridge((b) => b.turns.length);
  const busy = useLandingBridge((b) => b.busy);

  useEffect(() => boot(), [boot]);
  // a different kit starts assembled at its room
  useEffect(() => {
    pick(null);
    setMode("assembled");
  }, [kit, pick, setMode]);

  useEffect(() => {
    const el = areaRef.current;
    if (!el || !k) return;
    const measure = () => setSize({ W: Math.round(el.clientWidth), H: Math.round(el.clientHeight) });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [k]);

  const items: Item[] = useMemo(() => {
    if (!k || !kit) return [{ n: 0, binding: null, label: "" }];
    const list: Item[] = [{ n: 0, binding: null, label: k.name }];
    for (const tl of k.tools) {
      const b = bindingOf(kit, tl.n);
      if (b && b.kind !== "room") list.push({ n: tl.n, binding: b, label: tl.label });
    }
    return list;
  }, [k, kit]);

  const primary = Math.max(0, items.findIndex((i) => i.n === (tool ?? 0)));
  const aspects = useMemo(() => (kit ? items.map((i) => GEO[kit][i.n === 0 ? "main" : String(i.n)]).map((g) => g.w / g.h) : []), [kit, items]);
  const rects: Rect[] = useMemo(
    () => (k && size.W && size.H && items.length ? compose({ W: size.W, H: size.H, aspects, mode, primary }) : []),
    [k, size, aspects, mode, primary, items.length]
  );

  // reading or speaking settles the fragments (once per growth of the conversation)
  const seen = useRef(0);
  useEffect(() => {
    const now = turns + (busy ? 1 : 0);
    if (now > seen.current && mode === "assembled") setMode("settled");
    seen.current = now;
  }, [turns, busy, mode, setMode]);

  useEffect(() => {
    const el = roomRef.current;
    if (!el || !k) return;
    const measure = () => setH(Math.round(el.clientHeight));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [k, primary, mode]);

  const choose = (it: Item) => {
    if (it.n === 0) pick(null);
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

  const rimScale = (r: Rect) => Math.max(0.7, Math.min(1.15, r.w / 620));

  return (
    <div
      className={`cs-root ${className ?? ""}`}
      data-testid={k ? "crystal-studio" : undefined}
      style={style}
    >
      <div
        className="cs-frame"
        data-kit={kit}
        data-mode={mode}
        data-primary={primary}
        style={k ? ({ "--cs-accent": k.accent } as CSSProperties) : undefined}
      >
        <div ref={areaRef} className="cs-area">
          {items.map((it, i) => {
            const r = rects[i];
            const geoKey = it.n === 0 ? "main" : String(it.n);
            const g = kit ? GEO[kit][geoKey] : null;
            const isPrimary = i === primary;
            const rg = kit ? GEO[kit].main : null;
            const sc = r ? rimScale(r) : 1;
            const insetY = rg ? Math.round(rg.d * sc * 0.95) : 0;
            const insetX = rg ? Math.round(rg.d * sc * 1.5) : 0;
            const T = rg ? Math.round(rg.h * 0.4) : 0;
            const L = rg ? Math.round(rg.w * 0.2) : 0;
            const scene = it.n === 0 ? "main-plate-480.webp" : `tool-${it.n}-480.webp`;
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
                  ["--ix" as string]: `${insetX}px`,
                  ["--iy" as string]: `${insetY}px`,
                  ["--ch" as string]: `${Math.round(Math.min(r.w, r.h) * 0.05)}px`,
                }
              : { display: "none" };
            return (
              <div key={it.n} className="cs-item" data-testid={i === 0 ? "cs-item-room" : "cs-item"} data-tool={it.n || undefined} data-primary={isPrimary ? "true" : "false"} style={style}>
                {/* the fragment standing among the others: its own crystal */}
                {kit && g && (
                  <div className="cs-sat" aria-hidden="true">
                    <span className="cs-sat__scene" style={{ backgroundImage: `url(${kitSrc(kit, scene)})`, clipPath: poly(g.outer) }} />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={kitSrc(kit, `rim-${geoKey}.webp`)} alt="" draggable={false} decoding="async" />
                    <span className="cs-sat__label">{t(it.label)}</span>
                  </div>
                )}
                {/* the same piece as the working plate: the kit's rim at this size, centre clear */}
                {kit && rg && r && (
                  <>
                    <span
                      className="cs-pl__scene"
                      aria-hidden="true"
                      style={{ backgroundImage: `url(${kitSrc(kit, scene)})` }}
                    />
                    <span
                      className="cs-pl__rim"
                      aria-hidden="true"
                      style={{
                        borderWidth: `${Math.round(T * sc)}px ${Math.round(L * sc)}px`,
                        borderImageSource: `url(${kitSrc(kit, "rim-main.webp")})`,
                        borderImageSlice: `${T} ${L}`,
                        borderImageWidth: `${Math.round(T * sc)}px ${Math.round(L * sc)}px`,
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
                    onClick={() => choose(it)}
                  />
                )}
                {/* the window: live content inside the crystal */}
                <div className="cs-win" data-bare={k ? undefined : "true"} data-open={isPrimary ? "true" : "false"} aria-hidden={isPrimary ? undefined : true}>
                  {isPrimary && k && (
                    <header className="cs-wh">
                      <h2>{t(it.label)}</h2>
                      <div className="cs-wh__hands">
                        {mode === "settled" && (
                          <button type="button" className="cs-hand" aria-label={t("Show all the fragments")} onClick={() => setMode("assembled")}>
                            <Unfold />
                          </button>
                        )}
                        {mode === "assembled" && items.length > 1 && (
                          <button type="button" className="cs-hand" aria-label={t("Settle the fragments")} onClick={() => setMode("settled")}>
                            <Fold />
                          </button>
                        )}
                        <button
                          type="button"
                          data-testid="cs-focus"
                          className="cs-hand"
                          aria-pressed={mode === "focus"}
                          aria-label={mode === "focus" ? t("Show the fragments") : t("Focus on the work")}
                          onClick={() => setMode(mode === "focus" ? "settled" : "focus")}
                        >
                          {mode === "focus" ? <Minimize2 /> : <Maximize2 />}
                        </button>
                      </div>
                    </header>
                  )}
                  {it.n === 0 ? (
                    <div
                      ref={roomRef}
                      className="cs-room"
                      data-testid="cs-room"
                      data-covered={roomPrimary ? "false" : "true"}
                      style={h ? ({ "--app-h": `${h}px` } as CSSProperties) : undefined}
                    >
                      {children}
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

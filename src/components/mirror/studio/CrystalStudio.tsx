"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Maximize2, Minimize2, Wrench } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useMirror } from "@/lib/mirror-store";
import { KITS, kitSrc, kitSrcSet, type KitId, type KitTool } from "@/lib/mirror/crystal-kit";
import { bindingOf, type Binding } from "@/lib/mirror/tool-board";
import { useWorkspace } from "@/lib/mirror/workspace-store";
import ToolBoardPanel from "./ToolBoardPanel";

/* THE CRYSTAL STUDIO — a workplace wearing its own kit.

   The window the visitor already has (the one conversation, or the
   existing tool workspace) stands inside a plate; around it stand the
   kit's crown and tool fragments. The art is decoration only — pointer
   events none, aria-hidden, never carrying words; the title, the tool
   names and every control are real HTML. Opening a tool puts its
   working plate over the room, which stays mounted beneath it (nothing
   typed or streaming is lost) and is one tap away.

   The tree is the same with or without a kit — wrapper, slot, room,
   chamber — so wearing or leaving a kit never remounts the chamber. */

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
  const roomRef = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(0);
  const { tool, sheet, focus, pick, setSheet, setFocus, boot } = useWorkspace();
  const openToolTab = useMirror((s) => s.openToolTab);

  useEffect(() => boot(), [boot]);
  // a different kit starts at its room, tools closed
  useEffect(() => {
    pick(null);
    setFocus(false);
  }, [kit, pick, setFocus]);

  useEffect(() => {
    const el = roomRef.current;
    if (!el || !k) return;
    const measure = () => setH(Math.round(el.clientHeight));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [k]);

  const tools = useMemo(
    () =>
      k && kit
        ? k.tools.flatMap((tl) => {
            const b = bindingOf(kit, tl.n);
            return b ? [{ tl, b }] : [];
          })
        : [],
    [k, kit]
  );

  const choose = (tl: KitTool, b: Binding) => {
    if (b.kind === "room") pick(null);
    else if (b.kind === "tab") {
      openToolTab(b.key);
      pick(null);
    } else pick(tool === tl.n ? null : tl.n);
  };

  const activeBinding = kit && tool ? bindingOf(kit, tool) : null;
  const board = activeBinding && activeBinding.kind === "board" ? activeBinding : null;

  // the chamber stays mounted under an open tool — only unseen and unreachable
  useEffect(() => {
    const el = roomRef.current;
    if (!el) return;
    if (board) {
      el.setAttribute("inert", "");
      el.setAttribute("aria-hidden", "true");
    } else {
      el.removeAttribute("inert");
      el.removeAttribute("aria-hidden");
    }
  }, [board]);

  return (
    <div
      className={`cs-root ${className ?? ""}`}
      data-testid={k ? "crystal-studio" : undefined}
      style={{ ...style, ...(k ? ({ containerType: "size", containerName: "cs" } as CSSProperties) : null) }}
    >
     <div
      className="cs-frame"
      data-kit={kit}
      data-focus={focus ? "true" : "false"}
      data-tools={tools.length ? "on" : "off"}
      style={k ? ({ "--cs-accent": k.accent } as CSSProperties) : undefined}
     >
      {k && kit && (
        <>
          <header className="cs-crown" data-testid="cs-crown">
            <div className="cs-crown__art" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={kitSrc(kit, "main-plate-480.webp")}
                srcSet={kitSrcSet(kit, "main-plate", k.crown.widths)}
                sizes="(min-width: 1024px) 150px, 112px"
                width={k.crown.w}
                height={k.crown.h}
                alt=""
                draggable={false}
                decoding="async"
              />
            </div>
            <div className="cs-crown__title">
              <h2>{t(k.name)}</h2>
              <p>{t(k.plate)}</p>
            </div>
            <div className="cs-crown__hands">
              {tools.length > 0 && (
                <button type="button" className="cs-hand cs-hand--tools" aria-expanded={sheet} aria-controls="cs-tools" onClick={() => setSheet(!sheet)}>
                  <Wrench className="h-4 w-4" aria-hidden="true" />
                  <span>{t("Tools")}</span>
                </button>
              )}
              <button type="button" data-testid="cs-focus" className="cs-hand" aria-pressed={focus} aria-label={focus ? t("Show the tools") : t("Focus on the work")} onClick={() => setFocus(!focus)}>
                {focus ? <Minimize2 className="h-4 w-4" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </header>

          {tools.length > 0 && (
            <>
              {sheet && <button type="button" className="cs-scrim" aria-label={t("Close the tools")} onClick={() => setSheet(false)} />}
              <nav id="cs-tools" data-testid="cs-tools" className="cs-tools" data-open={sheet ? "true" : "false"} aria-label={t("Tools")}>
                {tools.map(({ tl, b }) => {
                  const current = b.kind === "room" ? tool === null : tool === tl.n;
                  return (
                    <button
                      key={tl.n}
                      type="button"
                      data-testid="cs-tool"
                      data-tool={tl.id}
                      aria-pressed={current}
                      aria-label={`${t(tl.label)} — ${t(tl.summary)}`}
                      className="cs-tile"
                      style={{ aspectRatio: `${tl.w} / ${tl.h}` }}
                      onClick={() => choose(tl, b)}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={kitSrc(kit, `tool-${tl.n}-480.webp`)}
                        srcSet={kitSrcSet(kit, `tool-${tl.n}`, tl.widths)}
                        sizes="(min-width: 1024px) 204px, 160px"
                        alt=""
                        aria-hidden="true"
                        draggable={false}
                        loading="lazy"
                        decoding="async"
                      />
                      <span className="cs-tile__label">{t(tl.label)}</span>
                    </button>
                  );
                })}
              </nav>
            </>
          )}
        </>
      )}

      <div className="cs-slot">
        <div className="cs-plate">
          <div
            ref={roomRef}
            className="cs-room"
            data-testid={k ? "cs-room" : undefined}
            style={k && h ? ({ "--app-h": `${h}px` } as CSSProperties) : undefined}
            data-covered={board ? "true" : "false"}
          >
            {children}
          </div>
          {k && kit && board && tool && <ToolBoardPanel kit={kit} n={tool} binding={board} onClose={() => pick(null)} />}
        </div>
      </div>
     </div>
    </div>
  );
}

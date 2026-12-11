"use client";

import { MercuryField } from "../world/MercuryField";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { worldBg } from "@/lib/mirror/crystal-worlds";
import { useT } from "@/lib/i18n";
import { useMirror } from "@/lib/mirror-store";
import { KITS, type KitId } from "@/lib/mirror/crystal-kit";
import { CrystalHostContext, CrystalKitContext } from "@/lib/mirror/crystal-context";
import { usePublished } from "@/lib/mirror/workspace-actions";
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
          <MercuryField variant="scene" className="cw-mercury" />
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
          {tools.length === 0 && (
            <header className="ae-head">
              <h2>{t(k.name)}</h2>
            </header>
          )}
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

  /* no kit: the bare room, one item, nothing around it */
  return (
    <div className={`cs-root dark ${className ?? ""}`} style={{ ...skin, ...(kb ? { ...style, height: kb.h, transform: `translateY(${kb.top}px)` } : style) }}>
      <div className="cs-frame" data-mode={mode}>
        <div ref={areaRef} className="cs-area">
          <div className="cs-item" data-testid="cs-item-room" data-primary="true" style={{ left: 0, top: 0, width: "100%", height: "100%" }}>
            <div className="cs-win" data-bare="true" data-open="true">
              <div ref={holdRoom} className="cs-room" data-testid="cs-room" data-covered="false" style={h ? ({ "--app-h": `${h}px` } as CSSProperties) : undefined}>
                <CrystalKitContext.Provider value={null}><CrystalHostContext.Provider value={roomEl}>{children}</CrystalHostContext.Provider></CrystalKitContext.Provider>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

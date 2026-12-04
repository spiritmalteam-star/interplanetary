"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { useLandingBridge } from "@/lib/mirror/landing-bridge";
import { useWorkspace } from "@/lib/mirror/workspace-store";
import { HYPERX_COMPOSITION, CORE_HUB, compactSlot, type Facet } from "@/lib/mirror/crystal-compose";
import { STAGE_ORDER, type StageKey } from "@/lib/mirror/hyperx-board";
import { WORKSPACE_BASE } from "@/lib/mirror/crystal-workspaces";
import StagePanel from "./HyperxStagePanel";

/* THE HYPERX CRYSTAL — a workplace assembled the way the Mirror is:
   the tunnel's own light at the centre (the conversation), six cut
   facets around it (the stages). Entering shows the whole assembly;
   choosing a stage opens its working surface; talking settles every
   piece into a compact strip so the conversation takes the room. The
   same conversation, the same HyperX, throughout. */

const C = HYPERX_COMPOSITION;
const BAND = 54; // the compact strip's height; the landing leaves the same room above the chat

export default function CrystalWorkspace({ accent, crystal }: { accent: string; crystal: boolean }) {
  const t = useT();
  const root = useRef<HTMLDivElement>(null);
  const [tall, setTall] = useState(false);
  const { mode, stage, runs, open, boot } = useWorkspace();
  const speak = useLandingBridge((b) => b.speak);
  const [ask, setAsk] = useState("");

  useEffect(() => {
    boot();
    useWorkspace.getState().open("hub");
    const el = root.current;
    if (!el) return;
    const measure = () => setTall(el.clientWidth < 700 || el.clientHeight > el.clientWidth * 1.05);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [boot]);

  const hub = mode === "hub";
  const names = useMemo(() => Object.fromEntries(C.facets.map((f) => [f.key, f.label])) as Record<StageKey, string>, []);
  const submitAsk = () => {
    const text = ask.trim();
    if (!text || !speak) return;
    speak(text);
    setAsk("");
    open("chat");
  };

  const piece = (f: Facet | null, index: number) => {
    const slot = compactSlot(index, tall);
    const isCore = f === null;
    const arr = isCore ? (tall ? CORE_HUB.tall : CORE_HUB.wide) : tall ? f.tall : f.wide;
    const [x, y, w, rot] = isCore ? [arr[0], arr[1], arr[2], 0] : (arr as number[]);
    const aspect = isCore ? "478 / 325" : "16 / 9";
    const current = isCore ? mode === "chat" : mode === "stage" && stage === f.key;
    const label = isCore ? t("Conversation") : t(f.label);
    const done = !isCore && runs.some((r) => r.stage === f.key);
    const style: React.CSSProperties = hub
      ? { left: `${x}%`, top: `${y}%`, width: `${w}%`, transform: `translate(-50%,-50%) rotate(${rot}deg)`, aspectRatio: aspect }
      : { left: `${slot.x}%`, top: `${BAND / 2}px`, width: `min(${slot.w}cqw, ${tall ? 56 : 84}px)`, transform: "translate(-50%,-50%) rotate(0deg)", aspectRatio: aspect };
    return (
      <button
        key={isCore ? "core" : f.key}
        type="button"
        data-testid={isCore ? "cw-core" : "cw-facet"}
        data-stage={isCore ? "chat" : f.key}
        data-current={current ? "true" : "false"}
        aria-label={label}
        aria-current={current ? "true" : undefined}
        title={label}
        onClick={() => (isCore ? open("chat") : open("stage", f.key))}
        className="cw-piece pointer-events-auto absolute block cursor-pointer border-0 bg-transparent p-0"
        style={{ ...style, zIndex: current ? 3 : 2, ["--cw-accent" as string]: accent }}
      >
        {crystal ? (
          isCore ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={C.core} alt="" aria-hidden="true" draggable={false} className="absolute inset-0 h-full w-full object-contain" />
          ) : (
            <>
              <span
                aria-hidden="true"
                className="cw-art absolute inset-0"
                style={{ clipPath: f.poly, backgroundImage: `url(${C.core})`, backgroundSize: "300% 300%", backgroundPosition: f.bp }}
              />
              <span aria-hidden="true" className="cw-scrim absolute inset-0" style={{ clipPath: f.poly }} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${WORKSPACE_BASE}/${C.kit}/${f.file}-frame.webp`} alt="" aria-hidden="true" draggable={false} className="absolute inset-0 h-full w-full" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${WORKSPACE_BASE}/${C.kit}/${f.file}-icon.webp`} alt="" aria-hidden="true" draggable={false} className="cw-icon absolute left-1/2 top-[40%] h-[44%] -translate-x-1/2 -translate-y-1/2" />
            </>
          )
        ) : (
          <span aria-hidden="true" className="cw-plain absolute inset-0" />
        )}
        <span className={`cw-label ${hub ? "" : "cw-label--small"} ${!hub && tall ? "sr-only" : ""}`}>
          <b>{label}</b>
          {hub && <i>{isCore ? t("Talk it through") : t(f.sub)}</i>}
        </span>
        {done && <span aria-hidden="true" className="cw-done" />}
      </button>
    );
  };

  return (
    <div
      ref={root}
      data-testid="crystal-workspace"
      data-mode={mode}
      data-crystal={crystal ? "on" : "off"}
      data-tall={tall ? "true" : "false"}
      className="cw-root pointer-events-none absolute inset-x-0 bottom-0 top-[44px] z-[6]"
      style={{ ["--cw-accent" as string]: accent, containerType: "size" }}
    >
      {/* the ground: whole in the hub and stages, only the strip while talking */}
      <div aria-hidden="true" className={`cw-ground pointer-events-auto absolute inset-0 ${mode === "chat" ? "cw-ground--strip" : ""}`} data-mode={mode} />
      {crystal && hub && !tall && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={C.ring} alt="" aria-hidden="true" draggable={false} className="cw-ring pointer-events-none absolute left-1/2 top-[46%] w-[64%] max-w-none -translate-x-1/2 -translate-y-1/2" />
      )}

      {piece(null, 0)}
      {C.facets.map((f, i) => piece(f, i + 1))}

      {/* the ask: speak straight into the conversation */}
      <form
        data-testid="cw-ask"
        aria-hidden={hub ? undefined : true}
        onSubmit={(e) => {
          e.preventDefault();
          submitAsk();
        }}
        className="cw-ask absolute left-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ top: tall ? "90%" : "89%", width: tall ? "88%" : "36%", minWidth: 250, maxWidth: 560, opacity: hub ? 1 : 0, pointerEvents: hub ? "auto" : "none" }}
      >
        {crystal && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={C.wideControl} alt="" aria-hidden="true" draggable={false} className="absolute inset-0 h-full w-full" />
        )}
        <input
          value={ask}
          onChange={(e) => setAsk(e.target.value)}
          tabIndex={hub ? 0 : -1}
          placeholder={t("Ask HyperX anything…")}
          aria-label={t("Ask HyperX")}
          className="cw-ask__input"
          maxLength={2000}
        />
      </form>

      {mode === "stage" && <StagePanel stage={stage} names={names} accent={accent} order={STAGE_ORDER} />}
    </div>
  );
}

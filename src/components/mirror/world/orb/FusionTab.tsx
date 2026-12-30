"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Combine } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useMiniMirrors } from "@/lib/mirror/mini-mirror-store";
import { FUSION_LENSES, FUSION_MAX, FUSION_MIN, fusionLabel, toggleLens } from "@/lib/mirror/hyperx-fusion";

/* HYPERX FUSION (founder, 2026-12-30: "a small button that opens categories … after that the output focuses on that") — two to four
   lenses are joined and every HyperX question, written or spoken, is answered from where they cross, until they are let go. */
export function FusionTab({ accent, onOpen }: { accent: string; onOpen: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const fusion = useMiniMirrors((s) => s.fusion);
  const setFusion = useMiniMirrors((s) => s.setFusion);
  const box = useRef<HTMLDivElement>(null);
  const armed = fusion.length >= FUSION_MIN;

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <div className="il-tg fx-tg" ref={box} style={{ "--il-c": accent } as CSSProperties}>
      <button type="button" className="il-tg__orb" data-on={armed || undefined} aria-expanded={open} aria-label={armed ? `${t("Fusion")}: ${fusionLabel(fusion)}` : t("Fusion")} title={armed ? fusionLabel(fusion) : t("Fusion")} onClick={() => { if (!open) onOpen(); setOpen(!open); }} data-testid="hyperx-fusion">
        <Combine aria-hidden="true" />
      </button>
      {open && (
        <div className="il-tg__panel rs-panel fx-panel nice-scroll" role="dialog" aria-label={t("Fusion")} data-testid="hyperx-fusion-panel">
          <p className="rs-title">{t("Fusion — choose 2 to 4 lenses")}</p>
          <div className="fx-grid">
            {FUSION_LENSES.map((l) => {
              const on = fusion.includes(l.id);
              return (
                <button key={l.id} type="button" className="fx-lens" style={{ "--fx": l.color } as CSSProperties} aria-pressed={on} disabled={!on && fusion.length >= FUSION_MAX} onClick={() => setFusion(toggleLens(fusion, l.id))} data-testid={`fusion-${l.id}`}>
                  <strong>{l.name}</strong>
                  <small>{t(l.hint)}</small>
                </button>
              );
            })}
          </div>
          <p className="rs-fine" role="status">{armed ? t("Now ask: one revelation, born where your lenses cross.") : t("Join two lenses or more — the crossing begins at two.")}</p>
          {fusion.length > 0 && (
            <button type="button" className="fx-clear" onClick={() => setFusion([])} data-testid="fusion-clear">{t("Clear the fusion")}</button>
          )}
        </div>
      )}
    </div>
  );
}

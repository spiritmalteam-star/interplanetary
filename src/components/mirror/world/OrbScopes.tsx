"use client";

/* THE ORB'S SCOPES — hold the chamber's orb (or touch the small light beneath it) and eleven smaller orbs rise around it: the mini
   Mirrors. Choosing one turns the chamber to it; the centre always returns to the central Mirror. Escape, a touch outside, or a choice
   closes the ring. No frame loop: the ring is plain buttons placed once on a circle. */

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useT } from "@/lib/i18n";
import { MINI_MIRRORS, MINI_BY_KEY, type MiniMirrorKey } from "@/lib/mirror/mini-mirrors";
import { Lock } from "lucide-react";
import { useOrbDoors } from "@/lib/orb/orb-doors";
import { useProfileNav } from "@/lib/mirror/profile-nav";
import { useMirror } from "@/lib/mirror-store";

const HOLD_MS = 450;

export function OrbScopes({
  current,
  onChoose,
  children,
}: {
  current: MiniMirrorKey | null;
  onChoose: (k: MiniMirrorKey | null) => void;
  children: ReactNode;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const cancelHold = () => {
    if (hold.current) window.clearTimeout(hold.current.timer);
    hold.current = null;
  };

  /* press and hold the orb: the ring rises (a small move cancels, so a scroll is never mistaken for a hold) */
  const onDown = (e: React.PointerEvent) => {
    if (open) return;
    cancelHold();
    hold.current = {
      x: e.clientX,
      y: e.clientY,
      timer: window.setTimeout(() => {
        hold.current = null;
        setOpen(true);
        try {
          navigator.vibrate?.(12);
        } catch {
          /* no hand to buzz */
        }
      }, HOLD_MS),
    };
  };
  const onMove = (e: React.PointerEvent) => {
    const h = hold.current;
    if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 10) cancelHold();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onAway = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onAway);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onAway);
    };
  }, [open]);

  const pick = useCallback(
    (k: MiniMirrorKey | null) => {
      setOpen(false);
      onChoose(k);
    },
    [onChoose]
  );

  const cur = current ? MINI_BY_KEY[current] : null;
  /* the founder's tiers: a locked scope shows its lock and, when touched, opens the membership shop instead */
  const doorsOpen = useOrbDoors((s) => s.open);
  const doorsEnforced = useOrbDoors((s) => s.enforced);
  useEffect(() => {
    if (open) void useOrbDoors.getState().load();
  }, [open]);
  const lockedKey = (k: MiniMirrorKey) => doorsEnforced && !!doorsOpen && !doorsOpen.includes(k);
  const toShop = useCallback(() => {
    setOpen(false);
    useProfileNav.getState().ask("credits", "membership");
    useMirror.getState().openProfilePage();
  }, []);
  const n = MINI_MIRRORS.length;

  return (
    <div ref={wrapRef} className="mm-orb" data-open={open || undefined}>
      <div className="mm-orb__stack">
        <div
          className="mm-orb__hold"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={cancelHold}
          onPointerLeave={cancelHold}
          onPointerCancel={cancelHold}
          onContextMenu={(e) => e.preventDefault()}
        >
          {children}
        </div>
        {open && (
          <div className="mm-ring" role="menu" aria-label={t("Choose a focused Mirror")} data-testid="mm-ring">
            <button type="button" role="menuitemradio" aria-checked={current === null} className="mm-ring__center" onClick={() => pick(null)} data-testid="mm-pick-mirror">
              <span className="mm-ring__core" aria-hidden="true" />
              <span className="mm-ring__label">{t("The Mirror")}</span>
            </button>
            {MINI_MIRRORS.map((m, i) => {
              const a = (i / n) * Math.PI * 2 - Math.PI / 2;
              const locked = lockedKey(m.key);
              return (
                <button
                  key={m.key}
                  type="button"
                  role="menuitemradio"
                  aria-checked={current === m.key}
                  className="mm-ring__orb"
                  data-locked={locked || undefined}
                  style={{ "--mm-x": Math.cos(a).toFixed(3), "--mm-y": Math.sin(a).toFixed(3), "--mm-c": m.accent, "--mm-d": `${i * 22}ms` } as CSSProperties}
                  onClick={() => (locked ? toShop() : pick(m.key))}
                  title={locked ? `${t(m.line)} · ${t("Unlocks with membership")}` : t(m.line)}
                  data-testid={`mm-pick-${m.key}`}
                >
                  <span className="mm-ring__ball" aria-hidden="true">{locked && <Lock className="mm-ring__lock" aria-hidden="true" />}</span>
                  <span className="mm-ring__label">{t(m.name)}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* the small light beneath the orb: the same ring for a tap, and the name of the Mirror now speaking */}
      <button
        type="button"
        className="mm-scope"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((v) => !v)}
        data-testid="mm-scope"
        style={cur ? ({ "--mm-dot": cur.accent } as CSSProperties) : undefined}
      >
        <span className="mm-scope__dot" aria-hidden="true" />
        {cur ? t(cur.name) : t("The Mirror")}
      </button>
    </div>
  );
}

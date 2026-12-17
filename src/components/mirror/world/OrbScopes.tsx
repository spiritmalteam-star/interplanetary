"use client";

/* THE ORB'S TOUCH (founder, 2026-12-13): one tap wakes the line (entangle) or puts it to sleep; a double tap — or a long hold — opens
   the scopes. The small light beneath the orb stays for keyboards and screen readers only.

   THE ORB'S SCOPES — hold the chamber's orb (or touch the small light beneath it) and eleven smaller orbs rise around it: the mini
   Mirrors. Choosing one turns the chamber to it; the centre always returns to the central Mirror. Escape, a touch outside, or a choice
   closes the ring. No frame loop: the ring is plain buttons placed once on a circle. */

import { openLockedScope } from "@/lib/orb/sign-in-gate";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useT } from "@/lib/i18n";
import { MINI_MIRRORS, MINI_BY_KEY, type MiniMirrorKey } from "@/lib/mirror/mini-mirrors";
import { Lock } from "lucide-react";
import { useOrbDoors } from "@/lib/orb/orb-doors";
import { useProfileNav } from "@/lib/mirror/profile-nav";
import { useMirror } from "@/lib/mirror-store";
import { ORB_SPIN_EVENT } from "./LivingMirrorSphere";

const HOLD_MS = 450;
const DOUBLE_MS = 280; // a second tap within this opens the scopes instead of waking the line
const TAP_MS = 320; // longer than this is not a tap
/** after a swipe, the Orb rests this long before it can turn again (each turn asks for fresh suggestions) */
export const SWIPE_REST_MS = 6000;

export function OrbScopes({
  current,
  onChoose,
  onTap,
  onSwipe,
  awake = false,
  children,
}: {
  current: MiniMirrorKey | null;
  onChoose: (k: MiniMirrorKey | null) => void;
  /** one tap on the orb (the chamber wakes or sleeps the line) */
  onTap?: () => void;
  /** a sideways swipe across the orb: it turns, and new suggestions come (-1 left, 1 right) */
  onSwipe?: (dir: -1 | 1) => void;
  awake?: boolean;
  children: ReactNode;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null);
  const press = useRef<{ x: number; y: number; at: number } | null>(null);
  const tapTimer = useRef<number | null>(null);
  const opened = useRef(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const cancelHold = () => {
    if (hold.current) window.clearTimeout(hold.current.timer);
    hold.current = null;
  };

  /* press and hold the orb: the ring rises (a small move cancels, so a scroll is never mistaken for a hold) */
  const onDown = (e: React.PointerEvent) => {
    if (open) return;
    cancelHold();
    opened.current = false;
    press.current = { x: e.clientX, y: e.clientY, at: Date.now() };
    hold.current = {
      x: e.clientX,
      y: e.clientY,
      timer: window.setTimeout(() => {
        hold.current = null;
        opened.current = true;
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
    /* a move cancels the hold (it may be a swipe — the press is kept to judge it on release) */
    if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 10) cancelHold();
  };
  /* a short press without moving is a tap: the first waits a moment for a second (double tap → scopes), else it wakes/sleeps */
  /* THE SWIPE'S REST (founder): after a turn the Orb shows, in seconds, when it can turn again */
  const [restUntil, setRestUntil] = useState(0);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!restUntil) return;
    const id = window.setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= restUntil) setRestUntil(0);
    }, 200);
    return () => window.clearInterval(id);
  }, [restUntil]);
  const restLeft = restUntil ? Math.max(0, restUntil - (now || Date.now())) : 0;
  const onUp = (e: React.PointerEvent) => {
    cancelHold();
    const p = press.current;
    press.current = null;
    if (!p || opened.current || open) return;
    /* a sideways swipe: the orb turns that way and new suggestions come */
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (onSwipe && Math.abs(dx) > 48 && Math.abs(dy) < Math.abs(dx) * 0.6 && Date.now() - p.at < 700) {
      /* resting: the swipe waits for its light (the counter shows when) */
      if (restUntil && Date.now() < restUntil) return;
      const dir: -1 | 1 = dx < 0 ? -1 : 1;
      /* the sphere spins around its own vertical axis — left or right, never over the top */
      window.dispatchEvent(new CustomEvent(ORB_SPIN_EVENT, { detail: dir }));
      const until = Date.now() + SWIPE_REST_MS;
      setNow(Date.now());
      setRestUntil(until);
      onSwipe(dir);
      return;
    }
    if (Date.now() - p.at > TAP_MS || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) return;
    if (tapTimer.current !== null) {
      window.clearTimeout(tapTimer.current);
      tapTimer.current = null;
      setOpen(true);
      return;
    }
    tapTimer.current = window.setTimeout(() => {
      tapTimer.current = null;
      onTap?.();
    }, DOUBLE_MS);
  };
  useEffect(() => () => {
    if (tapTimer.current !== null) window.clearTimeout(tapTimer.current);
  }, []);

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
  /* a locked scope: guests sign in first, members whose plan does not reach it meet the plans; the scope opens by itself after
     (founder, 2026-12-14 — sign-in-gate.ts openLockedScope / resumeNextStep) */
  const toShop = useCallback((k: MiniMirrorKey) => {
    setOpen(false);
    openLockedScope(k, t(MINI_BY_KEY[k].name));
  }, [t]);
  const n = MINI_MIRRORS.length;

  return (
    <div ref={wrapRef} className="mm-orb" data-open={open || undefined}>
      <div className="mm-orb__stack">
        <div
          className="mm-orb__hold"
          role={onTap ? "button" : undefined}
          tabIndex={onTap ? 0 : undefined}
          aria-pressed={onTap ? awake : undefined}
          aria-label={onTap ? (awake ? t("Touch the orb to let the Mirror sleep") : t("Touch the orb to speak with the Mirror")) : undefined}
          onKeyDown={(e) => {
            if (!onTap) return;
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onTap();
            }
          }}
          data-awake={awake || undefined}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={cancelHold}
          onPointerCancel={cancelHold}
          onContextMenu={(e) => e.preventDefault()}
        >
          {children}
        </div>
        {onSwipe && restLeft > 0 && (
          <span className="mm-rest" role="status" aria-label={t("The orb can turn again in {s} seconds", { s: Math.ceil(restLeft / 1000) })} style={{ "--rest": restLeft / SWIPE_REST_MS } as CSSProperties} data-testid="mm-rest">
            <span aria-hidden="true">{Math.ceil(restLeft / 1000)}</span>
          </span>
        )}
        {/* the ring's size, always measurable (open or not): the cables keep their chips outside it */}
        <span className="mm-ring-probe" aria-hidden="true" />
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
                  onClick={() => (locked ? toShop(m.key) : pick(m.key))}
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

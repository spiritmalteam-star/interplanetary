"use client";

/* THE MIRROR RING (founder, 2026-12-20 — "ReflectMe_Mirror_Ring" brief): the eleven focused Mirrors stand always visible around the
   live Orb as glass planets on a luminous circle, clockwise from 12 o'clock. One tap, click, Enter or Space on a planet opens its
   Mirror (locked planets keep their lock: guests sign in, members meet the plans). The Orb itself answers ONE tap at once — it
   opens the central Mirror (founder, 2026-12-20; the call has its own Call / End button under the Mirror's name); no hold, no
   double tap. A sideways swipe still turns the Orb for new suggestions; a drag on the ring turns the planets. The circle and the planets never move; only a gentle shimmer passes over the glass (none with reduced motion). */

import { openLockedScope } from "@/lib/orb/sign-in-gate";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useT } from "@/lib/i18n";
import { MINI_MIRRORS, MINI_BY_KEY, type MiniMirrorKey } from "@/lib/mirror/mini-mirrors";
import { Atom, BookOpen, Leaf, Lightbulb, Lock, Music, Orbit, Paintbrush, Plus, Pyramid, Sparkle, Zap, type LucideIcon } from "lucide-react";
import { useMirror } from "@/lib/mirror-store";
import { useOrbDoors } from "@/lib/orb/orb-doors";
import { ORB_SPIN_EVENT } from "./LivingMirrorSphere";

const TAP_MS = 450; // longer than this is not a tap
/** after a swipe, the Orb rests this long before it can turn again (each turn asks for fresh suggestions) */
export const SWIPE_REST_MS = 6000;

/** each planet's glass colour and sign (the brief's picture); the Orb takes the same colour when its Mirror is open */
export const PLANETS: Record<MiniMirrorKey, { icon: LucideIcon; color: string }> = {
  akashic: { icon: Sparkle, color: "#a57cf2" },
  book: { icon: BookOpen, color: "#e3b648" },
  invent: { icon: Lightbulb, color: "#f0943a" },
  manifest: { icon: Pyramid, color: "#ec8779" },
  healx: { icon: Leaf, color: "#58c46a" },
  hyperx: { icon: Zap, color: "#5a7cf0" },
  interplanetary: { icon: Orbit, color: "#4aa2e6" },
  aether: { icon: Music, color: "#e67cc2" },
  artx: { icon: Paintbrush, color: "#ef6f7c" },
  evolvemed: { icon: Plus, color: "#38b5a5" },
  particlex: { icon: Atom, color: "#9a7cf0" },
};

export function planetColor(k: MiniMirrorKey | null): string | null {
  return k ? PLANETS[k]?.color ?? MINI_BY_KEY[k]?.accent ?? null : null;
}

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
  /** one tap on the orb (the chamber wakes or ends the call) */
  onTap?: () => void;
  /** a sideways swipe across the orb: it turns, and new suggestions come (-1 left, 1 right) */
  onSwipe?: (dir: -1 | 1) => void;
  awake?: boolean;
  children: ReactNode;
}) {
  const t = useT();
  const press = useRef<{ x: number; y: number; at: number } | null>(null);

  const onDown = (e: React.PointerEvent) => {
    press.current = { x: e.clientX, y: e.clientY, at: Date.now() };
  };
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
    const p = press.current;
    press.current = null;
    if (!p) return;
    /* a sideways swipe: the orb turns that way and new suggestions come */
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (onSwipe && Math.abs(dx) > 48 && Math.abs(dy) < Math.abs(dx) * 0.6 && Date.now() - p.at < 700) {
      if (restUntil && Date.now() < restUntil) return;
      const dir: -1 | 1 = dx < 0 ? -1 : 1;
      window.dispatchEvent(new CustomEvent(ORB_SPIN_EVENT, { detail: dir }));
      setNow(Date.now());
      setRestUntil(Date.now() + SWIPE_REST_MS);
      onSwipe(dir);
      return;
    }
    /* one short touch without moving is a tap: the call answers at once */
    if (Date.now() - p.at > TAP_MS || Math.hypot(dx, dy) > 12) return;
    onTap?.();
  };

  /* THE RING TURNS UNDER A FINGER (founder, 2026-12-20: "allow the user to rotate the ring of planets — for the sensation, not a
     function"): a drag on the circle or a planet turns the whole ring around the Orb (names stay upright), with a little momentum
     when let go (none with reduced motion). A drag never opens a planet; a plain touch still does. */
  const navRef = useRef<HTMLElement>(null);
  const [spin, setSpinState] = useState(0);
  const spinRef = useRef(0);
  const turnRaf = useRef(0);
  const turned = useRef(false);
  const drag = useRef<{ id: number; s0: number; total: number; la: number; lt: number; v: number; moved: boolean } | null>(null);
  const setSpin = (v: number) => {
    spinRef.current = v;
    setSpinState(v);
  };
  const angleAt = (x: number, y: number) => {
    const r = navRef.current?.getBoundingClientRect();
    return r ? Math.atan2(y - (r.top + r.height / 2), x - (r.left + r.width / 2)) : 0;
  };
  const turnStart = (e: React.PointerEvent) => {
    cancelAnimationFrame(turnRaf.current);
    turned.current = false;
    const a = angleAt(e.clientX, e.clientY);
    drag.current = { id: e.pointerId, s0: spinRef.current, total: 0, la: a, lt: performance.now(), v: 0, moved: false };
  };
  const turnMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const a = angleAt(e.clientX, e.clientY);
    let step = a - d.la;
    if (step > Math.PI) step -= Math.PI * 2;
    if (step < -Math.PI) step += Math.PI * 2;
    const now = performance.now();
    d.v = step / Math.max(1, now - d.lt);
    d.la = a;
    d.lt = now;
    d.total += step;
    if (!d.moved && Math.abs(d.total) > 0.08) {
      d.moved = true;
      try {
        (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      } catch {
        /* the pointer is already gone */
      }
    }
    if (d.moved) setSpin(d.s0 + d.total);
  };
  const turnEnd = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    turned.current = true;
    window.setTimeout(() => (turned.current = false), 0);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    /* a little momentum, fading */
    let v = Math.max(-0.02, Math.min(0.02, d.v)); // radians per millisecond
    let last = performance.now();
    const glide = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      v *= Math.pow(0.94, dt / 16);
      if (Math.abs(v) < 0.00004) return;
      setSpin(spinRef.current + v * dt);
      turnRaf.current = requestAnimationFrame(glide);
    };
    turnRaf.current = requestAnimationFrame(glide);
  };
  useEffect(() => () => cancelAnimationFrame(turnRaf.current), []);
  const turnHands = { onPointerDown: turnStart, onPointerMove: turnMove, onPointerUp: turnEnd, onPointerCancel: turnEnd };

  const cur = current ? MINI_BY_KEY[current] : null;
  /* the founder's tiers: a locked planet shows its lock and, when touched, opens sign-in or the plans instead */
  const doorsOpen = useOrbDoors((s) => s.open);
  const doorsEnforced = useOrbDoors((s) => s.enforced);
  useEffect(() => {
    void useOrbDoors.getState().load();
  }, []);
  /* a guest only needs to sign in; a plan is named only to an account it still asks one from (founder, 2026-12-26) */
  const guest = useMirror((s) => !s.me || s.me.provider === "anon" || s.me.email.startsWith("anon:"));
  const lockWords = guest ? t("Sign in to open this Mirror.") : t("Unlocks with membership");
  const lockedKey = (k: MiniMirrorKey) => doorsEnforced && !!doorsOpen && !doorsOpen.includes(k);
  const toShop = useCallback((k: MiniMirrorKey) => openLockedScope(k, t(MINI_BY_KEY[k].name)), [t]);
  const n = MINI_MIRRORS.length;

  return (
    <div className="mm-orb" data-testid="mm-orb">
      <div className="mm-orb__stack">
        {/* the luminous circle behind the Orb (decorative: touches pass through it) */}
        <span className="mm-plate" aria-hidden="true" {...turnHands} />
        <div
          className="mm-orb__hold"
          role={onTap ? "button" : undefined}
          tabIndex={onTap ? 0 : undefined}
          aria-label={onTap ? t("Open the central Mirror") : undefined}
          onKeyDown={(e) => {
            if (!onTap) return;
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onTap();
            }
          }}
          aria-current={!current ? "true" : undefined}
          data-home={!current || undefined}
          data-awake={awake || undefined}
          onPointerDown={onDown}
          onPointerUp={onUp}
          onPointerCancel={() => (press.current = null)}
          onContextMenu={(e) => e.preventDefault()}
        >
          {children}
        </div>
        {onSwipe && restLeft > 0 && (
          <span className="mm-rest" role="status" aria-label={t("The orb can turn again in {s} seconds", { s: Math.ceil(restLeft / 1000) })} style={{ "--rest": restLeft / SWIPE_REST_MS } as CSSProperties} data-testid="mm-rest">
            <span aria-hidden="true">{Math.ceil(restLeft / 1000)}</span>
          </span>
        )}
        {/* the ring's size, always measurable: the cables keep their chips outside it */}
        <span className="mm-ring-probe" aria-hidden="true" />
        <nav ref={navRef} className="mm-planets" aria-label={t("Choose a focused Mirror")} data-testid="mm-ring">
          {MINI_MIRRORS.map((m, i) => {
            const a = (i / n) * Math.PI * 2 - Math.PI / 2 + spin;
            const locked = lockedKey(m.key);
            const P = PLANETS[m.key];
            const Icon = P?.icon ?? Sparkle;
            return (
              <button
                key={m.key}
                type="button"
                className="mm-planet"
                aria-current={current === m.key ? "true" : undefined}
                data-locked={locked || undefined}
                data-key={m.key}
                style={{ "--px": Math.cos(a).toFixed(4), "--py": Math.sin(a).toFixed(4), "--pc": P?.color ?? m.accent, "--pd": `${(i * 0.37).toFixed(2)}s` } as CSSProperties}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  turnStart(e);
                }}
                onPointerMove={turnMove}
                onPointerUp={turnEnd}
                onPointerCancel={turnEnd}
                onClick={(e) => {
                  e.stopPropagation();
                  if (turned.current) return; // the ring was turned, not a planet chosen
                  if (locked) toShop(m.key);
                  else onChoose(m.key);
                }}
                title={locked ? `${t(m.line)} · ${lockWords}` : t(m.line)}
                aria-label={locked ? `${t(m.name)} · ${lockWords}` : t(m.name)}
                data-testid={`mm-pick-${m.key}`}
              >
                <span className="mm-planet__ball" aria-hidden="true">
                  <Icon className="mm-planet__icon" aria-hidden="true" />
                  {locked && <Lock className="mm-planet__lock" aria-hidden="true" />}
                </span>
                <span className="mm-planet__label" aria-hidden="true">{t(m.name)}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* the name of the Mirror now speaking, under the Orb; inside a focused Mirror one touch returns to the central Mirror */}
      <button
        type="button"
        className="mm-scope"
        onClick={() => onChoose(null)}
        aria-label={cur ? t("Return to the central Mirror") : t("The Mirror")}
        title={cur ? t("Return to the central Mirror") : undefined}
        data-testid="mm-scope"
        data-away={cur ? "true" : undefined}
        style={cur ? ({ "--mm-dot": planetColor(cur.key) ?? cur.accent } as CSSProperties) : undefined}
      >
        {cur ? t(cur.name) : t("The Mirror")}
      </button>
    </div>
  );
}

"use client";

/* THE SUGGESTIONS' OWN ROW (founder, 2026-12-20 — the ring brief): under the header, above the Mirror ring, two live suggestions
   side by side (one on very narrow rows). The same source as the Orb's cables: after a reply, its ideas and new paths; before one,
   the evolving introductions. The row keeps one height whatever loads (two lines a chip), so the ring below never moves. They turn
   to the next pair every few seconds — never while a finger, the pointer or the keyboard is on the row; a sideways swipe or the
   arrow keys turn them by hand. A touch asks at once. The Mirrors themselves are the planets now, so no "Open …" chips here. */

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ArrowUpRight, Lightbulb } from "lucide-react";
import { useT } from "@/lib/i18n";
import type { MiniMirrorKey } from "@/lib/mirror/mini-mirrors";
import type { CableKind } from "@/lib/orb/orb-profile";
import { useOrbCables } from "@/lib/orb/orb-cables-store";
import { usePerfMode } from "@/lib/perf-mode";

const TURN_MS = 9000;

interface Item {
  id: string;
  kind: "idea" | "path";
  text: string;
}

export function SuggestionRow({
  accent,
  allowed,
  onAsk,
  idle,
}: {
  accent: string;
  allowed: readonly CableKind[];
  onAsk: (question: string) => void;
  /** kept for the same call as the cables; the row offers no scope doors (the planets are the doors) */
  onOpenScope?: (scope: MiniMirrorKey) => void;
  idle?: { text: string; scope?: MiniMirrorKey }[];
}) {
  const t = useT();
  const lite = usePerfMode((s) => s.lite);
  const all = useOrbCables((s) => s.cables);
  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    for (const c of all) {
      if (!allowed.includes(c.kind)) continue;
      if (c.kind === "suggest") c.questions.forEach((q, i) => out.push({ id: `${c.id}-q${i}`, kind: "path", text: q }));
      if (c.kind === "idea") c.points.forEach((p, i) => out.push({ id: `${c.id}-i${i}`, kind: "idea", text: p }));
    }
    (idle ?? []).forEach((x, i) => {
      if (x.text && !x.scope) out.push({ id: `idle-${i}`, kind: "path", text: x.text });
    });
    const seen = new Set<string>();
    return out.filter((x) => (seen.has(x.text) ? false : (seen.add(x.text), true))).slice(0, 12);
  }, [all, allowed, idle]);

  /* one or two at a time, by the row's own width */
  const rowRef = useRef<HTMLDivElement>(null);
  const [per, setPer] = useState(2);
  useEffect(() => {
    const el = rowRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setPer(el.clientWidth < 330 ? 1 : 2));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const pages = Math.max(1, Math.ceil(items.length / per));
  const [page, setPage] = useState(0);
  /* a new reply brings new suggestions: the row starts again from its first pair */
  const first = items[0]?.text ?? "";
  const [firstSeen, setFirstSeen] = useState(first);
  if (first !== firstSeen) {
    setFirstSeen(first);
    setPage(0);
  }
  const at = page % pages;

  /* turning by itself, never under a hand */
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held || pages < 2) return;
    const id = window.setInterval(() => setPage((p) => p + 1), TURN_MS);
    return () => window.clearInterval(id);
  }, [held, pages]);

  const turn = (d: 1 | -1) => setPage((p) => (((p + d) % pages) + pages) % pages);
  const press = useRef<{ x: number; y: number } | null>(null);

  if (items.length === 0) return <div ref={rowRef} className="sr-row" aria-hidden="true" data-testid="suggestion-row" />;
  const shown = items.slice(at * per, at * per + per);

  return (
    <div
      ref={rowRef}
      className="sr-row"
      role="group"
      aria-roledescription={t("Suggestions")}
      aria-label={t("Suggestions")}
      data-still={lite || undefined}
      data-testid="suggestion-row"
      style={{ "--sr-c": accent } as CSSProperties}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setHeld(false);
      }}
      onPointerDown={(e) => {
        press.current = { x: e.clientX, y: e.clientY };
        setHeld(true);
      }}
      onPointerUp={(e) => {
        const p = press.current;
        press.current = null;
        if (e.pointerType !== "mouse") window.setTimeout(() => setHeld(false), 4000);
        if (!p) return;
        const dx = e.clientX - p.x;
        if (Math.abs(dx) > 40 && Math.abs(e.clientY - p.y) < Math.abs(dx)) turn(dx < 0 ? 1 : -1);
      }}
      onKeyDown={(e) => {
        if (pages < 2) return;
        if (e.key === "ArrowRight") { e.preventDefault(); turn(1); }
        if (e.key === "ArrowLeft") { e.preventDefault(); turn(-1); }
      }}
    >
      <div className="sr-row__track" data-per={per} key={`${at}-${per}`}>
        {shown.map((c) => (
          <button
            key={c.id}
            type="button"
            className="sr-chip"
            title={c.text}
            onClick={() => (c.kind === "idea" ? onAsk(t("Tell me more about: {topic}", { topic: c.text })) : onAsk(c.text))}
            data-testid="sr-chip"
          >
            {c.kind === "idea" ? <Lightbulb className="sr-chip__ico" aria-hidden="true" /> : <ArrowUpRight className="sr-chip__ico" aria-hidden="true" />}
            <span className="sr-chip__text">{c.text}</span>
          </button>
        ))}
      </div>
      {pages > 1 && (
        <span className="sr-row__dots" aria-hidden="true">
          {Array.from({ length: Math.min(pages, 6) }, (_, i) => (
            <span key={i} data-on={i === at % 6 || undefined} />
          ))}
        </span>
      )}
      <span className="sr-only" aria-live="polite">{t("Suggestions {n} of {m}", { n: at + 1, m: pages })}</span>
    </div>
  );
}

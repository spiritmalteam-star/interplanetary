"use client";

/* THE CRYSTAL CHAT'S SHARED PIECES — the short welcome a world opens on (its own few first questions, not a site-wide tree) and the
   return-to-latest hand. The room's real engine answers every question; nothing here simulates a reply. */

import { useMemo, useState, type ReactNode, type RefObject, useEffect } from "react";
import { ArrowDown, Shuffle } from "lucide-react";
import { useT } from "@/lib/i18n";
import { CRYSTAL_WORLDS } from "@/lib/mirror/crystal-worlds";

/* THE CONVERSATION SCOPES' OWN WELCOMES — the quantum and HyperX fields
   are pure conversations (no crystal world of jewels), and their quiet
   floor wears the same new-board welcome the crystal rooms open on:
   the field's own words, its own few first questions, nothing else —
   no old dashboard, no instrument card standing inside the chat. */
const SCOPE_WELCOMES: Record<string, { title: string; lede: string; ask: string[] }> = {
  quantum: {
    title: "Unfold reality, quanta by quanta",
    lede: "Ask about states, fields and the laws beneath them — what is measured stands apart from what is modelled.",
    ask: [
      "What does a measurement actually do?",
      "Why can two particles share one fate?",
      "Which law of physics is closest to breaking?",
      "What is the smallest thing reality is woven from?",
    ],
  },
  hyperx: {
    title: "What truth shall we uncover?",
    lede: "Bold, precise questions into the unseen — advanced discovery, the illumination path, the underlying truths.",
    ask: [
      "What is the true nature of dark matter?",
      "What actually happens at the edge of a black hole?",
      "What is consciousness made of?",
      "Why does time move forward only?",
    ],
  },
};

const SHOWN = 4;

export function CrystalEmpty({ worldId, onAsk, disabled, extra }: { worldId: string; onAsk: (q: string) => void; disabled?: boolean; extra?: ReactNode }) {
  const t = useT();
  const w = CRYSTAL_WORLDS[worldId]?.welcome ?? SCOPE_WELCOMES[worldId];
  const [turn, setTurn] = useState(0);
  const pool = w?.ask ?? [];
  const shown = useMemo(() => {
    if (!pool.length) return [];
    return Array.from({ length: Math.min(SHOWN, pool.length) }, (_, i) => pool[(turn * SHOWN + i) % pool.length]);
  }, [pool, turn]);
  if (!w) return null;
  return (
    <div className="cc-empty" data-testid="cc-empty">
      <h2 className="cc-empty-title">{t(w.title)}</h2>
      <p className="cc-empty-lede">{t(w.lede)}</p>
      {extra && <div className="cc-empty-extra">{extra}</div>}
      <ul className="cc-ask" aria-label={t("Questions to begin with")}>
        {shown.map((q) => (
          <li key={q}>
            <button type="button" className="cc-ask-btn" disabled={disabled} onClick={() => onAsk(t(q))} data-testid="cc-ask">
              {t(q)}
            </button>
          </li>
        ))}
      </ul>
      {pool.length > SHOWN && (
        <button type="button" className="cc-ask-more" onClick={() => setTurn((n) => n + 1)} data-testid="cc-ask-more">
          <Shuffle className="size-3.5" aria-hidden="true" />
          {t("Other questions")}
        </button>
      )}
    </div>
  );
}

/** shows only when the reader has left the latest words; one touch returns there */
export function ReturnToLatest({ scrollRef }: { scrollRef: RefObject<HTMLDivElement | null> }) {
  const t = useT();
  const [away, setAway] = useState(false);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const on = () => setAway(el.scrollHeight - el.scrollTop - el.clientHeight > 320);
    on();
    el.addEventListener("scroll", on, { passive: true });
    return () => el.removeEventListener("scroll", on);
  }, [scrollRef]);
  if (!away) return null;
  return (
    <button
      type="button"
      className="cc-latest"
      data-testid="cc-latest"
      aria-label={t("Return to latest")}
      title={t("Return to latest")}
      onClick={() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" })}
    >
      <ArrowDown className="size-4" aria-hidden="true" />
      <span className="cc-latest__words">{t("Return to latest")}</span>
    </button>
  );
}

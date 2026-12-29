"use client";

/* THE CODEX LENS (founder, 2026-12-17) — the Interplanetary Mirror's own mechanism, open by default when the visitor enters it:
   a 3D, virtual-reality-like slideshow of every civilisation (250, each with four artworks: its being, its world, its life,
   its technology) and every interdimensional record (80, each with original subject, locus, geometry and encounter art). The profiles stand on a slowly turning ring of light; the one in
   front is the one you meet. Drag, swipe, the arrows or the keyboard turn the ring; moving the pointer (or the phone) tilts
   the whole view like a window into another space.
   Each profile has its own BRIDGE: a real conversation with the energy of that civilisation or entity, its own thread kept
   on this device, spoken through the Mirror from the record's own nature (/api/codex-chat). */

import { Channeling } from "../orb/Channeling";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, MessageCircle, Pause, Play, Search, Send, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { usePerfMode } from "@/lib/perf-mode";
import { ART_VIEW_LABELS, activeArtView, artViews, cardArtUrl, loadCivilisations, loadDetail, loadEntities, type CodexArtView, type CodexCard, type CodexDetail, type CodexKind } from "@/lib/codex/codex-data";

const NEAR = 3; // profiles kept each side of the one in front (the outermost only preloads its picture, unseen)

type Line = { role: "user" | "assistant"; text: string };
const threadKey = (id: string) => `rm.codex.bridge.${id}`;
function readThread(id: string): Line[] {
  try {
    const raw = JSON.parse(localStorage.getItem(threadKey(id)) ?? "[]");
    return Array.isArray(raw) ? (raw as Line[]).filter((x) => x && typeof x.text === "string").slice(-40) : [];
  } catch {
    return [];
  }
}
function keepThread(id: string, lines: Line[]) {
  try {
    localStorage.setItem(threadKey(id), JSON.stringify(lines.slice(-40)));
  } catch {
    /* a private window keeps it for this visit */
  }
}

export function CodexLens({ onClose, lang }: { onClose: () => void; lang: string }) {
  const t = useT();
  const lite = usePerfMode((s) => s.lite);
  const [kind, setKind] = useState<CodexKind>("civ");
  const [all, setAll] = useState<Record<CodexKind, CodexCard[]>>({ civ: [], entity: [] });
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const [view, setView] = useState<CodexArtView>("being");
  const currentView = activeArtView(kind, view);
  const [detail, setDetail] = useState<CodexDetail | null>(null);
  const [auto, setAuto] = useState(false);
  const [bridge, setBridge] = useState(false);
  /* the tilt and the drag never re-render anything: they write two CSS variables on the ring, at most once a frame */
  const ringRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; at: number; dx: number } | null>(null);
  const lean = useRef({ x: 0, y: 0, raf: 0 });
  const paint = useCallback(() => {
    const l = lean.current;
    if (l.raf) return;
    l.raf = window.requestAnimationFrame(() => {
      l.raf = 0;
      const el = ringRef.current;
      if (!el) return;
      const dx = drag.current?.dx ?? 0;
      el.style.setProperty("--cx-tx", `${(l.y * -4).toFixed(2)}deg`);
      el.style.setProperty("--cx-ty", `${(l.x * 5 + dx / 22).toFixed(2)}deg`);
    });
  }, []);

  useEffect(() => {
    let alive = true;
    void Promise.all([loadCivilisations(), loadEntities()]).then(([c, e]) => alive && setAll({ civ: c, entity: e }));
    return () => {
      alive = false;
    };
  }, []);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const src = all[kind];
    return needle ? src.filter((c) => `${c.name} ${c.epithet} ${c.star ?? ""} ${c.category ?? ""}`.toLowerCase().includes(needle)) : src;
  }, [all, kind, q]);
  const n = list.length;
  const idx = n ? ((at % n) + n) % n : 0;
  const card = list[idx] ?? null;

  /* the one in front is read in full (its own chunk, only now) */
  useEffect(() => {
    let alive = true;
    setDetail(null);
    if (card) void loadDetail(card).then((d) => alive && setDetail(d));
    return () => {
      alive = false;
    };
  }, [card]);

  const turn = useCallback((d: number) => setAt((a) => a + d), []);
  useEffect(() => {
    setAt(0);
    setBridge(false);
  }, [kind, q]);

  /* the slideshow drifts by itself when asked (never in the light visuals, never while the bridge is open) */
  useEffect(() => {
    if (!auto || lite || bridge) return;
    const id = window.setInterval(() => turn(1), 5200);
    return () => window.clearInterval(id);
  }, [auto, lite, bridge, turn]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest("input, textarea")) return;
      if (e.key === "ArrowRight") turn(1);
      else if (e.key === "ArrowLeft") turn(-1);
      else if (e.key === "Escape") (bridge ? setBridge(false) : onClose());
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [turn, onClose, bridge]);



  const body = (
    <div className="cx" role="dialog" aria-modal="true" aria-label={t("The Codex")} data-testid="codex-lens" data-lite={lite || undefined} data-bridge={bridge || undefined}>
      <div className="cx-sky" aria-hidden="true" />
      <header className="cx-head">
        <strong className="cx-title">{t("The Codex")}</strong>
        <div className="cx-tabs" role="tablist" aria-label={t("Records")}>
          {(["civ", "entity"] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={kind === k} className="cx-tab" onClick={() => setKind(k)} data-testid={`codex-tab-${k}`}>
              {k === "civ" ? t("Civilisations") : t("Entities")} <span className="cx-count">{all[k].length || ""}</span>
            </button>
          ))}
        </div>
        <label className="cx-search">
          <Search aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search a name, a star…")} aria-label={t("Search the Codex")} />
        </label>
        <button type="button" className="cx-icon" onClick={() => setAuto((a) => !a)} aria-pressed={auto} aria-label={auto ? t("Stop the slideshow") : t("Play the slideshow")} title={auto ? t("Stop the slideshow") : t("Play the slideshow")}>
          {auto ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </button>
        <button type="button" className="cx-icon" onClick={onClose} aria-label={t("Close the Codex")} title={t("Close the Codex")} data-testid="codex-close">
          <X aria-hidden="true" />
        </button>
      </header>

      <div
        className="cx-stage"
        onPointerMove={(e) => {
          if (drag.current) {
            drag.current.dx = e.clientX - drag.current.x;
            paint();
            return;
          }
          if (lite || bridge || e.pointerType !== "mouse") return;
          const r = e.currentTarget.getBoundingClientRect();
          lean.current.x = ((e.clientX - r.left) / r.width) * 2 - 1;
          lean.current.y = ((e.clientY - r.top) / r.height) * 2 - 1;
          paint();
        }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button.cx-nav")) return;
          drag.current = { x: e.clientX, at, dx: 0 };
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          paint();
          if (!d) return;
          const dx = e.clientX - d.x;
          if (Math.abs(dx) > 40) turn(dx < 0 ? Math.max(1, Math.round(-dx / 260)) : -Math.max(1, Math.round(dx / 260)));
        }}
        onPointerCancel={() => {
          drag.current = null;
          paint();
        }}
        onPointerLeave={() => {
          drag.current = null;
          lean.current.x = 0;
          lean.current.y = 0;
          paint();
        }}
        onWheel={(e) => {
          if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 30) turn(e.deltaX > 0 ? 1 : -1);
        }}
      >
        {n === 0 ? (
          <p className="cx-empty">{all[kind].length ? t("Nothing matches that search.") : t("Opening the Codex…")}</p>
        ) : (
          <div className="cx-ring" ref={ringRef}>
            {Array.from({ length: Math.min(n, NEAR * 2 + 1) }, (_, j) => j - Math.min(NEAR, Math.floor((Math.min(n, NEAR * 2 + 1) - 1) / 2))).map((off) => {
              const c = list[(((idx + off) % n) + n) % n];
              const front = off === 0;
              const frameView = front ? currentView : artViews(c.kind)[0];
              const src = cardArtUrl(c, frameView);
              const unseen = Math.abs(off) > 2; // drawn only to load its picture before it turns into view
              return (
                <button
                  key={c.id}
                  type="button"
                  className="cx-card"
                  data-front={front || undefined}
                  data-unseen={unseen || undefined}
                  aria-hidden={unseen || undefined}
                  style={{ "--off": off, "--d": Math.min(4, Math.abs(off)), "--x": off === 0 ? 0 : Math.sign(off) * (0.56 + (Math.abs(off) - 1) * 0.16), "--ry": off === 0 ? 0 : -Math.sign(off) * 36, "--z": 10 - Math.abs(off), "--h": c.hue, "--acc": c.accent ?? `hsl(${c.hue} 80% 70%)` } as CSSProperties}
                  onClick={() => (front ? undefined : turn(off))}
                  aria-label={front ? c.name : t("Turn to {name}", { name: c.name })}
                  tabIndex={front || unseen ? -1 : 0}
                >
                  {src ? (
                    <img src={src} alt={front ? `${c.name} — ${t(ART_VIEW_LABELS[frameView])}` : ""} decoding="async" fetchPriority={front ? "high" : "low"} draggable={false} />
                  ) : (
                    <span className="cx-sigil" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </span>
                  )}
                  <span className="cx-card__name">{c.name}</span>
                </button>
              );
            })}
          </div>
        )}
        {n > 1 && (
          <>
            <button type="button" className="cx-nav cx-nav--prev" onClick={() => turn(-1)} aria-label={t("Previous")}>
              <ChevronLeft aria-hidden="true" />
            </button>
            <button type="button" className="cx-nav cx-nav--next" onClick={() => turn(1)} aria-label={t("Next")} data-testid="codex-next">
              <ChevronRight aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {card && (
        <section className="cx-profile" aria-live="polite" data-testid="codex-profile">
          <div className="cx-profile__head">
            <div>
              <h2 className="cx-name">{card.name}</h2>
              {/* some civilisations share a name at different stars: the star always stands beside the name */}
              <p className="cx-epithet">{card.epithet}{card.kind === "civ" && card.star ? ` · ${card.star}` : ""}</p>
              <p className="cx-pos">{t("{i} of {n}", { i: idx + 1, n })}</p>
            </div>
            <button type="button" className="cx-speak" onClick={() => setBridge(true)} data-testid="codex-speak">
              <MessageCircle aria-hidden="true" /> {card.kind === "civ" ? t("Speak with this civilisation") : t("Speak with this entity")}
            </button>
          </div>
          <div className="cx-views" role="tablist" aria-label={t("Views")}>
            {artViews(card.kind).map((v) => (
              <button key={v} type="button" role="tab" aria-selected={currentView === v} className="cx-view" onClick={() => setView(v)} data-testid={`codex-view-${v}`}>
                {t(ART_VIEW_LABELS[v])}
              </button>
            ))}
          </div>
          {!detail ? (
            <p className="cx-reading">{t("Reading the record…")}</p>
          ) : (
            <>
              {detail.quote && (
                <blockquote className="cx-quote">
                  “{detail.quote.text}”{detail.quote.source && <cite> — {detail.quote.source}</cite>}
                </blockquote>
              )}
              <dl className="cx-facts">
                {detail.facts.map((f) => (
                  <div key={f.label}>
                    <dt>{t(f.label)}</dt>
                    <dd>{f.value}</dd>
                  </div>
                ))}
              </dl>
              {detail.thesis && <p className="cx-text">{detail.thesis}</p>}
              {detail.society && <p className="cx-text">{detail.society}</p>}
              {detail.chronicle && <p className="cx-text cx-text--soft">{detail.chronicle}</p>}
              {detail.technology && (
                <p className="cx-text cx-text--soft">
                  <b>{detail.technology.name}</b>
                  {detail.technology.domain ? ` · ${detail.technology.domain}` : ""} — {detail.technology.summary}
                </p>
              )}
            </>
          )}
        </section>
      )}

      {bridge && card && detail && <Bridge key={card.id} card={card} voice={detail.voice} lang={lang} onClose={() => setBridge(false)} />}
    </div>
  );
  /* above everything the hall draws (its panels can never overlap the lens or its bridge) */
  return typeof document === "undefined" ? body : createPortal(body, document.body);
}

/** the bridge: a real conversation with the energy of one civilisation or entity — its own thread, kept on this device */
function Bridge({ card, voice, lang, onClose }: { card: CodexCard; voice: Record<string, string>; lang: string; onClose: () => void }) {
  const t = useT();
  const [lines, setLines] = useState<Line[]>(() => readThread(card.id));
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  /* the log scrolls itself — never the lens behind it (scrollIntoView moved the whole page and made the bridge jump) */
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines, busy]);

  const send = async () => {
    const message = draft.trim();
    if (!message || busy) return;
    setDraft("");
    setErr("");
    const next = [...lines, { role: "user" as const, text: message }];
    setLines(next);
    keepThread(card.id, next);
    setBusy(true);
    try {
      const r = await fetch("/api/codex-chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ record: voice, message, history: lines.slice(-8), language: lang }),
      });
      const d = (await r.json().catch(() => ({}))) as { reply?: string; error?: string };
      if (r.ok && d.reply) {
        const done = [...next, { role: "assistant" as const, text: d.reply }];
        setLines(done);
        keepThread(card.id, done);
      } else setErr(d.error ?? t("The bridge is quiet just now — try again in a moment."));
    } catch {
      setErr(t("The bridge is quiet just now — try again in a moment."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="cx-bridge" style={{ "--acc": card.accent ?? `hsl(${card.hue} 80% 70%)` } as CSSProperties} aria-label={t("The bridge to {name}", { name: card.name })} data-testid="codex-bridge">
      <header className="cx-bridge__head">
        <div>
          <strong>{card.name}</strong>
          <span>{t("The bridge — speaking with their energy")}</span>
        </div>
        <button type="button" className="cx-icon" onClick={onClose} aria-label={t("Close the bridge")}>
          <X aria-hidden="true" />
        </button>
      </header>
      <div ref={log} className="cx-bridge__log nice-scroll" role="log" aria-live="polite">
        {lines.length === 0 && <p className="cx-bridge__hint">{t("Ask them anything — about their world, their way, or what they see in you.")}</p>}
        {lines.map((l, i) => (
          <p key={i} className="cx-line" data-role={l.role}>
            {l.text}
          </p>
        ))}
        {busy && <Channeling scene="interplanetary" />}
        {err && <p className="cx-err">{err}</p>}
      </div>
      <form
        className="cx-bridge__form"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={1200} placeholder={t("Speak to {name}…", { name: card.name })} aria-label={t("Your words")} data-testid="codex-bridge-input" />
        <button type="submit" disabled={!draft.trim() || busy} aria-label={t("Send")}>
          <Send aria-hidden="true" />
        </button>
      </form>
    </aside>
  );
}

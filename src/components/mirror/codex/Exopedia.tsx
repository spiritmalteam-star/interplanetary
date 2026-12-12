"use client";

/* THE EXOPEDIA — the Codex's living deck of star-kind.

   One civilization at a time, its own being standing in the centre of a gilded lens, its world glowing faintly behind. Swipe (or the
   arrows, or the keyboard) to meet the next; touch Being · World · Life · Craft to turn the lens; read their essence, their form, their
   society and their chronicle; and open THE BRIDGE — a conversation with the energy of that civilization, carried through the Mirror.

   Data: public/chronoscope/exopedia.json (built by tools/codex/build_exopedia.py from the art that truly stands on disk) for the deck,
   and public/chronoscope/details/chunk-NNN.json for each full profile, fetched on arrival and kept for the visit.
   Calm: no frame loop, one transform while the finger moves, the next and previous beings preloaded, nothing else. */

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import { ChevronLeft, ChevronRight, Orbit, Search, Shuffle, Sparkles, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import type { CivRecord } from "@/components/landing/Chronoscope";

const CivilizationChat = dynamic(() => import("@/components/landing/CivilizationChat"), { ssr: false });

type Role = "being" | "world" | "life" | "technology";
const ROLES: { key: Role; label: string }[] = [
  { key: "being", label: "Being" },
  { key: "world", label: "World" },
  { key: "life", label: "Life" },
  { key: "technology", label: "Craft" },
];

interface Profile {
  i: string;
  n: string;
  e?: string;
  s?: string;
  h?: string;
  d?: number | null;
  k?: string | null;
  b?: string | null;
  hue?: number;
  c: number;
  x: number;
  art: Partial<Record<Role, string>>;
}

const ART = (file: string) => `/chronoscope/art/${file}`;
const SWIPE_AT = 64;
const POS_KEY = "exopedia:at";

function hueAccent(h = 220): string {
  return `hsl(${h} 82% 72%)`;
}

export function Exopedia() {
  const t = useT();
  const [deck, setDeck] = useState<Profile[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [at, setAt] = useState(0);
  const [role, setRole] = useState<Role>("being");
  const [record, setRecord] = useState<CivRecord | null>(null);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [bridge, setBridge] = useState(false);
  const [leaving, setLeaving] = useState<0 | 1 | -1>(0);
  const chunks = useRef(new Map<number, CivRecord[]>());
  const cardRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; id: number; horizontal: boolean | null } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  /* the deck arrives once */
  useEffect(() => {
    let alive = true;
    fetch("/chronoscope/exopedia.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { profiles: Profile[] }) => {
        if (!alive) return;
        setDeck(d.profiles);
        try {
          const saved = Number(sessionStorage.getItem(POS_KEY));
          if (Number.isFinite(saved) && saved > 0 && saved < d.profiles.length) setAt(saved);
        } catch {
          /* the walk begins at the first */
        }
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  const p = deck?.[at] ?? null;
  const total = deck?.length ?? 0;

  /* the full profile of the one standing in the lens */
  useEffect(() => {
    if (!p) return;
    let alive = true;
    const cached = chunks.current.get(p.c);
    if (cached) {
      queueMicrotask(() => alive && setRecord(cached[p.x] ?? null));
    } else {
      queueMicrotask(() => alive && setRecord(null));
      fetch(`/chronoscope/details/chunk-${String(p.c).padStart(3, "0")}.json`)
        .then((r) => r.json())
        .then((rows: CivRecord[]) => {
          chunks.current.set(p.c, rows);
          if (alive) setRecord(rows[p.x] ?? null);
        })
        .catch(() => alive && setRecord(null));
    }
    try {
      sessionStorage.setItem(POS_KEY, String(at));
    } catch {
      /* quiet */
    }
    scrollRef.current?.scrollTo({ top: 0 });
    return () => {
      alive = false;
    };
  }, [p, at]);

  /* the neighbours' beings wait in the browser's cache, so a swipe lands on a ready face */
  useEffect(() => {
    if (!deck || !total) return;
    for (const k of [at + 1, at - 1, at + 2]) {
      const q = deck[(k + total) % total];
      const f = q?.art.being;
      if (f) {
        const img = new Image();
        img.decoding = "async";
        img.src = ART(f);
      }
    }
  }, [deck, at, total]);

  const go = useCallback(
    (dir: 1 | -1) => {
      if (!total || leaving) return;
      setLeaving(dir);
      const el = cardRef.current;
      if (el) {
        /* the card leaves the way the finger sent it… */
        el.style.transition = "transform .2s ease-in, opacity .2s ease-in";
        el.style.transform = `translateX(${dir * -110}%) rotate(${dir * -6}deg)`;
        el.style.opacity = "0";
      }
      window.setTimeout(() => {
        setAt((a) => (a + dir + total) % total);
        setRole("being");
        setLeaving(0);
        if (!el) return;
        /* …and the next one rises in its place */
        el.style.transition = "none";
        el.style.transform = `translateX(${dir * 40}px)`;
        requestAnimationFrame(() => {
          el.style.transition = "transform .26s ease-out, opacity .26s ease-out";
          el.style.transform = "";
          el.style.opacity = "";
        });
      }, 200);
    },
    [total, leaving]
  );

  const jump = useCallback((k: number) => {
    setAt(k);
    setRole("being");
    setSearchOpen(false);
    setQuery("");
  }, []);

  /* the keys walk the deck too */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (bridge || searchOpen) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, bridge, searchOpen]);

  /* the swipe: horizontal moves carry the card, vertical ones are left to the page's own scroll */
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button, a, input")) return;
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, horizontal: null };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (d.horizontal === null && Math.hypot(dx, dy) > 8) {
      d.horizontal = Math.abs(dx) > Math.abs(dy) * 1.2;
      if (d.horizontal) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (!d.horizontal) return;
    const el = cardRef.current;
    if (el) {
      el.style.transition = "none";
      el.style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`;
    }
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId || !d.horizontal) return;
    const dx = e.clientX - d.x;
    const el = cardRef.current;
    if (Math.abs(dx) > SWIPE_AT) go(dx < 0 ? 1 : -1);
    else if (el) {
      el.style.transition = "transform .22s ease-out";
      el.style.transform = "";
    }
  };

  const matches = useMemo(() => {
    if (!deck || query.trim().length < 2) return [];
    const q = query.trim().toLowerCase();
    const out: { k: number; p: Profile }[] = [];
    for (let k = 0; k < deck.length && out.length < 8; k++) {
      const x = deck[k];
      if (x.n.toLowerCase().includes(q) || (x.s ?? "").toLowerCase().includes(q) || (x.e ?? "").toLowerCase().includes(q)) out.push({ k, p: x });
    }
    return out;
  }, [deck, query]);

  if (failed) {
    return (
      <div className="xp-root xp-root--quiet" data-testid="exopedia">
        <p className="xp-quiet">{t("The Exopedia is resting for a moment — open it again soon.")}</p>
      </div>
    );
  }
  if (!deck || !p) {
    return (
      <div className="xp-root xp-root--quiet" data-testid="exopedia" aria-busy="true">
        <p className="xp-quiet">{t("The lens is turning toward the stars…")}</p>
      </div>
    );
  }

  const accent = hueAccent(p.hue);
  const lensFile = p.art[role] ?? p.art.being;
  const backFile = p.art.world ?? p.art.being;
  const facts: { label: string; value?: string | null }[] = [
    { label: t("Star"), value: record?.star ?? p.s },
    { label: t("Distance"), value: p.d != null ? `${p.d} ${t("light-years")}` : null },
    { label: t("Development"), value: record?.kard ?? (p.k ? `${t("Type")} ${p.k}` : null) },
    { label: t("Biochemistry"), value: record?.bio ?? p.b },
    { label: t("Home"), value: record?.home ?? p.h },
  ];

  return (
    <div className="xp-root" data-testid="exopedia" style={{ "--xp-accent": accent, "--xp-h": String(p.hue ?? 220) } as CSSProperties}>
      {/* their world, faint behind everything */}
      {backFile && <img className="xp-back" src={ART(backFile)} alt="" aria-hidden="true" decoding="async" />}

      <header className="xp-head">
        <div className="xp-head__title">
          <Orbit className="h-4 w-4" aria-hidden="true" />
          <span>{t("Exopedia")}</span>
          <span className="xp-count" aria-live="polite">
            {at + 1} / {total}
          </span>
        </div>
        <div className="xp-head__tools">
          <button type="button" className="xp-tool" aria-label={t("Search the Exopedia")} aria-expanded={searchOpen} onClick={() => setSearchOpen((v) => !v)} data-testid="exopedia-search-toggle">
            {searchOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Search className="h-4 w-4" aria-hidden="true" />}
          </button>
          <button type="button" className="xp-tool" aria-label={t("Meet a civilization by chance")} onClick={() => jump(Math.floor(Math.random() * total))} data-testid="exopedia-shuffle">
            <Shuffle className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {searchOpen && (
        <div className="xp-search">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("A name, a star, a gift…")}
            aria-label={t("Search the Exopedia")}
            className="xp-search__input"
            data-testid="exopedia-search"
          />
          {matches.length > 0 && (
            <ul className="xp-search__list" role="listbox">
              {matches.map(({ k, p: m }) => (
                <li key={m.i}>
                  <button type="button" role="option" aria-selected={k === at} className="xp-search__item" onClick={() => jump(k)}>
                    <img src={ART(m.art.being!)} alt="" aria-hidden="true" loading="lazy" decoding="async" />
                    <span>
                      <span className="xp-search__name">{m.n}</span>
                      <span className="xp-search__sub">{m.s}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div ref={scrollRef} className="xp-scroll nice-scroll">
        <div
          ref={cardRef}
          className="xp-card"
          data-leaving={leaving || undefined}
          data-dir={leaving}
          role="group"
          aria-roledescription={t("profile")}
          aria-label={p.n}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => {
            drag.current = null;
            if (cardRef.current) cardRef.current.style.transform = "";
          }}
          data-testid="exopedia-card"
        >
          {/* THE LENS — their own image in the centre */}
          <figure className="xp-lens">
            <div className="xp-lens__frame">
              {lensFile && <img key={lensFile} src={ART(lensFile)} alt={`${p.n} — ${t(ROLES.find((r) => r.key === role)?.label ?? "Being")}`} className="xp-lens__img" decoding="async" draggable={false} />}
            </div>
            <figcaption className="xp-roles" role="tablist" aria-label={t("Turn the lens")}>
              {ROLES.filter((r) => p.art[r.key]).map((r) => (
                <button key={r.key} type="button" role="tab" aria-selected={role === r.key} className="xp-role" onClick={() => setRole(r.key)}>
                  {t(r.label)}
                </button>
              ))}
            </figcaption>
          </figure>

          <div className="xp-name">
            <h2 className="xp-name__n">{p.n}</h2>
            {p.e && <p className="xp-name__e">{p.e}</p>}
          </div>

          {/* THE BRIDGE — their energy, met through the Mirror */}
          <button type="button" className="xp-bridge" onClick={() => setBridge(true)} disabled={!record} data-testid="exopedia-bridge">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
            <span className="xp-bridge__words">
              <span className="xp-bridge__title">{t("Open the bridge")}</span>
              <span className="xp-bridge__sub">{t("Feel their energy and let them reflect you")}</span>
            </span>
          </button>

          <dl className="xp-facts">
            {facts
              .filter((f) => f.value)
              .map((f) => (
                <div key={f.label} className="xp-fact">
                  <dt>{f.label}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
          </dl>

          {record ? (
            <div className="xp-text">
              {record.thesis && <Section title={t("Their essence")} body={record.thesis} />}
              {record.q?.t && (
                <blockquote className="xp-quote">
                  <p>“{record.q.t}”</p>
                  {record.q.s && <cite>{record.q.s}</cite>}
                </blockquote>
              )}
              {(record.morph || record.anat) && <Section title={t("Their form")} body={[record.morph, record.anat].filter(Boolean).join(" — ")} />}
              {record.society && <Section title={t("Their society")} body={record.society} />}
              <dl className="xp-facts xp-facts--small">
                {[
                  [t("Kinship with us"), record.kinship],
                  [t("Governance"), record.gov],
                  [t("Communication"), record.comm],
                  [t("Population"), record.pop],
                  [t("Atmosphere"), record.atm],
                  [t("Sector"), record.sector],
                ]
                  .filter(([, v]) => v)
                  .map(([l, v]) => (
                    <div key={String(l)} className="xp-fact">
                      <dt>{l}</dt>
                      <dd>{String(v)}</dd>
                    </div>
                  ))}
              </dl>
              {record.chron && <Section title={t("Their chronicle")} body={record.chron} />}
            </div>
          ) : (
            <p className="xp-quiet">{t("Their record is arriving…")}</p>
          )}
        </div>
      </div>

      <button type="button" className="xp-arrow xp-arrow--prev" aria-label={t("The one before")} onClick={() => go(-1)} data-testid="exopedia-prev">
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <button type="button" className="xp-arrow xp-arrow--next" aria-label={t("The next one")} onClick={() => go(1)} data-testid="exopedia-next">
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
      <p className="xp-hint" aria-hidden="true">{t("Swipe to meet the next")}</p>

      {bridge && record && <CivilizationChat civ={record} accent={accent} beingFile={p.art.being} onClose={() => setBridge(false)} />}
    </div>
  );
}

function Section({ title, body }: { title: string; body: string }) {
  return (
    <section className="xp-sec">
      <h3>{title}</h3>
      <p>{body}</p>
    </section>
  );
}

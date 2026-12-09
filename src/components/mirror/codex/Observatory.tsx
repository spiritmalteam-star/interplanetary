"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, MessageCircle, Search, Send, Shuffle } from "lucide-react";
import { useT, useUiLanguage } from "@/lib/i18n";
import { useMirror } from "@/lib/mirror-store";
import { usePublishActions } from "@/lib/mirror/workspace-actions";
import { usePublishScenes } from "@/lib/mirror/scene-store";
import { useCrystalKit } from "@/lib/mirror/crystal-context";
import {
  DIMENSIONS,
  EPISTEMIC,
  REFERENCE_FRAME,
  REGIONS,
  RELATION_LABEL,
  countByRegion,
  dimensionArt,
  loadArchiveIndex,
  loadRecord,
  readyMap,
  regionOf,
  relationsOf,
  searchRows,
  systemsIn,
  type ArchiveIndex,
  type ArchiveRow,
  type Dimension,
  type Epistemic,
  type ObservatoryView,
} from "@/lib/chronoscope/archive";
import type { CivRecord } from "@/components/landing/Chronoscope";

/* INTERPLANETARY — the observatory.

   Codex Exobiologica is not a separate book any more: it is the archive of
   this greater vessel — its civilizations, worlds, technologies, forms of life
   and star systems — and the crystal's six fragments are its six ways of
   looking at it. Every view reads the SAME archive the Codex has always held
   (public/chronoscope: the index of every profile, the finished artwork, the
   full records) and the SAME conversation endpoint (/api/codex-chat). Nothing
   is rewritten, replaced or invented here.

   Three kinds of statement are never allowed to blur, on every view:
     ● Established — measured or observed by science
     ◐ Theoretical — reasoned from known physics, not observed
     ✦ Imagined   — a civilization profile of this archive
   Artwork that does not exist yet says it is pending; it is never a
   neighbour's picture. The six fragments' pictures are real archive artwork
   (the most recent record that has it) — they are emblems of the views, not a
   claim about the record being read. */

const VIEW_LABEL: Record<ObservatoryView, string> = {
  civilizations: "Civilizations",
  worlds: "Worlds",
  technology: "Technology",
  life: "Life",
  systems: "Star systems",
  discovery: "Discovery",
};

const VIEW_LEDE: Record<ObservatoryView, string> = {
  civilizations: "Every profile of the archive — being, world, technology and life.",
  worlds: "Homeworlds and the skies above them.",
  technology: "The signature technology of each civilization, as the archive imagines it.",
  life: "Native life and the way a people lives.",
  systems: "Where the profiles sit, by distance from the Sun.",
  discovery: "Search the archive, follow its links, and see where it stops.",
};

const DIM_LABEL: Record<Dimension, string> = { being: "Being", world: "World", technology: "Technology", life: "Life" };

const MARK: Record<Epistemic, string> = { established: "●", theoretical: "◐", imagined: "✦" };

const hueColor = (hue: number | null | undefined) => `hsl(${typeof hue === "number" ? hue : 232} 72% 74%)`;
const fmtD = (d: number | null | undefined) =>
  typeof d !== "number" ? "" : d < 100 ? `${d.toFixed(d < 10 ? 2 : 1)} ly` : `${Math.round(d).toLocaleString("en-US")} ly`;

/* the star name stands on the left of an orbit by a stable pseudo-angle: ONLY the distance is real data */
function angleOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 3600) / 3600 * Math.PI * 2;
}

/* ----------------------------- small pieces ----------------------------- */

function Badge({ kind, children }: { kind: Epistemic; children?: ReactNode }) {
  const t = useT();
  return (
    <span className="ob-badge" data-epi={kind} title={t(EPISTEMIC[kind].gist)}>
      <span aria-hidden="true">{MARK[kind]}</span>
      {children ?? t(EPISTEMIC[kind].label)}
    </span>
  );
}

function EpistemicKey() {
  const t = useT();
  return (
    <ul className="ob-key" aria-label={t("How well each thing is known")} data-testid="ob-key">
      {(Object.keys(EPISTEMIC) as Epistemic[]).map((k) => (
        <li key={k}>
          <Badge kind={k} />
        </li>
      ))}
    </ul>
  );
}

function Plate({ src, label, pending, onClick, active }: { src: string | null; label: string; pending: string; onClick?: () => void; active?: boolean }) {
  const inner = src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" loading="lazy" decoding="async" draggable={false} />
  ) : (
    <span className="ob-pending">{pending}</span>
  );
  const cls = "ob-plate";
  return onClick ? (
    <button type="button" className={cls} data-pending={src ? undefined : "true"} aria-pressed={active} onClick={onClick}>
      {inner}
      <span className="ob-plate__label">{label}</span>
    </button>
  ) : (
    <div className={cls} data-pending={src ? undefined : "true"}>
      {inner}
      <span className="ob-plate__label">{label}</span>
    </div>
  );
}

function Facts({ rows }: { rows: [string, string | number | null | undefined][] }) {
  const clean = rows.filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== "");
  if (!clean.length) return null;
  return (
    <dl className="ob-facts">
      {clean.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{String(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

function Prose({ title, body }: { title: string; body?: string | null }) {
  if (!body) return null;
  return (
    <section className="ob-prose">
      <h4>{title}</h4>
      <p>{body}</p>
    </section>
  );
}

function RowButton({ row, active, art, onPick }: { row: ArchiveRow; active: boolean; art: Map<string, string>; onPick: (id: string) => void }) {
  const t = useT();
  const pic = dimensionArt(art, row.i, "being");
  return (
    <button type="button" className="ob-row" aria-pressed={active} data-testid="ob-row" data-id={row.i} onClick={() => onPick(row.i)} style={{ ["--ob-hue" as string]: hueColor(row.hue) }}>
      <span className="ob-row__pic" aria-hidden="true">
        {pic ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pic} alt="" loading="lazy" decoding="async" draggable={false} />
        ) : (
          <span className="ob-row__dot" />
        )}
      </span>
      <span className="ob-row__text">
        <span className="ob-row__name">{row.n}</span>
        <span className="ob-row__meta">
          {[row.s, fmtD(row.d)].filter(Boolean).join(" · ") || t("Location not recorded")}
        </span>
      </span>
    </button>
  );
}

/* ---------------------- speak with a civilization ----------------------
   The same endpoint and the same record fields the Codex's own conversation uses
   (/api/codex-chat): the words are generated from the record alone, and the room says so. */
interface Msg { role: "user" | "assistant"; text: string }
const STARTERS = ["What do you hold most sacred?", "What would you ask of us?", "How do you meet a stranger?"];

function Dialogue({ civ, onClose }: { civ: CivRecord; onClose: () => void }) {
  const t = useT();
  const language = useUiLanguage((s) => s.language);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [msgs, busy]);

  const send = useCallback(
    async (text: string) => {
      const message = text.trim();
      if (!message || busy) return;
      setError(null);
      setDraft("");
      const history = msgs;
      setMsgs((m) => [...m, { role: "user", text: message }]);
      setBusy(true);
      const ctl = new AbortController();
      abort.current = ctl;
      try {
        const res = await fetch("/api/codex-chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          signal: ctl.signal,
          body: JSON.stringify({
            record: {
              id: civ.i,
              name: civ.n,
              epithet: civ.e,
              star: civ.star,
              home: civ.home,
              development: civ.kard,
              biochemistry: civ.bio,
              morphology: civ.morph,
              communication: civ.comm,
              governance: civ.gov,
              thesis: civ.thesis,
              society: civ.society,
              quote: civ.q?.t,
            },
            message,
            history,
            language,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string; message?: string };
        if (!res.ok || !data.reply) setError(data.message || data.error || t("The line is quiet just now — try again in a moment."));
        else setMsgs((m) => [...m, { role: "assistant", text: data.reply as string }]);
      } catch (e) {
        if ((e as Error)?.name !== "AbortError") setError(t("The line is quiet just now — try again in a moment."));
      } finally {
        setBusy(false);
      }
    },
    [busy, msgs, civ, language, t]
  );

  return (
    <section className="ob-talk" data-testid="civ-chat" aria-label={`${t("Speak with")} ${civ.n}`}>
      <div className="ob-talk__top">
        <button type="button" className="rm-pill" data-testid="civ-chat-close" onClick={onClose}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t("Back to the record")}
        </button>
        <Badge kind="imagined">{t("Speculative lore — imagination, not fact about the real universe")}</Badge>
      </div>
      <div className="ob-talk__log" aria-live="polite" data-testid="civ-chat-log">
        {msgs.length === 0 && (
          <div className="ob-talk__starters">
            {STARTERS.map((q) => (
              <button key={q} type="button" className="rm-chip" data-testid="civ-chat-starter" onClick={() => void send(t(q))}>
                {t(q)}
              </button>
            ))}
          </div>
        )}
        {msgs.map((m, i) => (
          <p key={i} className="ob-talk__msg" data-role={m.role} data-testid={m.role === "user" ? "civ-chat-user" : "civ-chat-reply"}>
            {m.text}
          </p>
        ))}
        {busy && <p className="ob-talk__wait">{t("The field gathers its words…")}</p>}
        {error && (
          <p role="alert" className="ob-talk__err">
            {error}
          </p>
        )}
        <div ref={endRef} />
      </div>
      <form
        className="ob-talk__form"
        onSubmit={(e) => {
          e.preventDefault();
          void send(draft);
        }}
      >
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(draft);
            }
          }}
          rows={1}
          maxLength={1200}
          data-testid="civ-chat-input"
          aria-label={t("Your words to this civilization")}
          placeholder={t("Speak to this civilization…")}
        />
        <button type="submit" className="rm-pill rm-pill--icon" disabled={busy || !draft.trim()} data-testid="civ-chat-send" aria-label={t("Send")}>
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}

/* ------------------------------ the record ------------------------------ */

function RecordBody({ civ, dim }: { civ: CivRecord; dim: Dimension }) {
  const t = useT();
  const tech = (civ.tech ?? {}) as Record<string, string>;
  const metrics = (civ.tech?.metrics ?? {}) as Record<string, number>;
  const biota = (civ.biota ?? {}) as Record<string, string>;
  const vista = (civ.vista ?? {}) as Record<string, string>;
  if (dim === "being")
    return (
      <>
        <Prose title={t("Thesis")} body={civ.thesis} />
        <Prose title={t("Anatomy")} body={civ.anat} />
        <Prose title={t("Society")} body={civ.society} />
        <Prose title={t("Chronicle")} body={civ.chron} />
        <Facts
          rows={[
            [t("Kinship"), civ.kinship],
            [t("Morphology"), civ.morph],
            [t("Biochemistry"), civ.bio],
            [t("Governance"), civ.gov],
            [t("Communication"), civ.comm],
            [t("Population"), civ.pop],
          ]}
        />
        {civ.q?.t && (
          <blockquote className="ob-quote">
            <p>“{civ.q.t}”</p>
            {civ.q.s && <cite>— {civ.q.s}</cite>}
          </blockquote>
        )}
      </>
    );
  if (dim === "world")
    return (
      <>
        {vista.title && <h4 className="ob-name">{vista.title}</h4>}
        <Prose title={t("Homeworld vista")} body={vista.cap} />
        <Facts
          rows={[
            [t("Homeworld"), civ.home],
            [t("Star"), civ.star],
            [t("Sector"), civ.sector],
            [t("Gravity"), civ.g],
            [t("Atmosphere"), civ.atm],
            [t("Location"), vista.loc],
            [t("Architecture"), vista.style],
            [t("Elevation / orbit"), vista.elev],
            [t("Star spectrum"), vista.starSpec],
          ]}
        />
        <Prose title={t("Analysis")} body={vista.analysis} />
        {vista.sensory && <p className="ob-whisper">{vista.sensory}</p>}
      </>
    );
  if (dim === "technology")
    return tech.name ? (
      <>
        <h4 className="ob-name">{tech.name}</h4>
        <Prose title={t("Summary")} body={tech.sum} />
        <Prose title={t("Mechanism")} body={tech.mech} />
        <Facts rows={[[t("Domain"), tech.domain], [t("Energy output"), tech.energy], [t("Frequency"), tech.freq], [t("Materials"), tech.mat], [t("Schematic"), tech.schem]]} />
        {Object.keys(metrics).length > 0 && (
          <ul className="ob-metrics" aria-label={t("Measures")}>
            {Object.entries(metrics).map(([k, v]) => (
              <li key={k}>
                <span>{k}</span>
                <b>{v}</b>
                <i style={{ ["--ob-w" as string]: `${Math.max(0, Math.min(100, Number(v)))}%` }} aria-hidden="true" />
              </li>
            ))}
          </ul>
        )}
        {tech.notes && <p className="ob-whisper">{tech.notes}</p>}
      </>
    ) : (
      <p className="ob-empty">{t("This record carries no technology entry yet.")}</p>
    );
  return biota.name ? (
    <>
      <h4 className="ob-name">
        {biota.name}
        {biota.sci ? <em> {biota.sci}</em> : null}
      </h4>
      <Prose title={t("Summary")} body={biota.sum} />
      <Facts rows={[[t("Kingdom"), biota.kingdom], [t("Trophic method"), biota.trophic], [t("Typical scale"), biota.scale], [t("Bioluminescence"), biota.lum], [t("Anatomy"), biota.anat]]} />
      <Prose title={t("Ecology")} body={biota.eco} />
      <Prose title={t("Symbiosis")} body={biota.sym} />
    </>
  ) : (
    <p className="ob-empty">{t("This record carries no native-life entry yet.")}</p>
  );
}

function Dossier({
  row,
  civ,
  recFail,
  art,
  dim,
  setDim,
  rows,
  onPick,
  onTalk,
  onBack,
  showBack,
}: {
  row: ArchiveRow;
  civ: CivRecord | null;
  recFail: boolean;
  art: Map<string, string>;
  dim: Dimension;
  setDim: (d: Dimension) => void;
  rows: ArchiveRow[];
  onPick: (id: string) => void;
  onTalk: () => void;
  onBack: (() => void) | null;
  showBack: boolean;
}) {
  const t = useT();
  const rel = useMemo(() => relationsOf(rows, row.i, 3), [rows, row.i]);
  const big = dimensionArt(art, row.i, dim);
  const accent = hueColor(row.hue);
  return (
    <article className="ob-dossier" data-testid="ob-dossier" data-id={row.i} style={{ ["--ob-hue" as string]: accent }}>
      {showBack && onBack && (
        <button type="button" className="rm-pill ob-back" data-testid="ob-back-list" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t("All civilizations")}
        </button>
      )}
      <header className="ob-dossier__head">
        <p className="ob-eyebrow">
          {row.i}
          {row.k ? ` · ${t("Tier")} ${row.k}` : ""}
        </p>
        <h3>{row.n}</h3>
        {row.e && <p className="ob-epithet">{row.e}</p>}
        <p className="ob-badges">
          <Badge kind="imagined">{t("Imagined civilization profile")}</Badge>
        </p>
      </header>

      <div className="ob-mosaic" role="group" aria-label={t("The four dimensions of this civilization")} data-dim={dim}>
        {DIMENSIONS.map((d) => (
          <Plate key={d} src={dimensionArt(art, row.i, d)} label={t(DIM_LABEL[d])} pending={t("Artwork pending")} active={dim === d} onClick={() => setDim(d)} />
        ))}
      </div>

      <figure className="ob-stage" data-testid="ob-stage" data-pending={big ? undefined : "true"}>
        {big ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={big} alt={`${row.n} — ${t(DIM_LABEL[dim])}`} decoding="async" draggable={false} />
        ) : (
          <figcaption className="ob-pending ob-pending--big">
            {t("The artwork for this dimension has not been made yet. It stays pending — it is never borrowed from another record.")}
          </figcaption>
        )}
      </figure>

      <Facts
        rows={[
          [t("Star"), row.s],
          [t("Homeworld"), row.h],
          [t("Distance"), fmtD(row.d)],
          [t("Biochemistry"), row.b],
          [t("Kardashev reach"), typeof row.kn === "number" ? row.kn.toFixed(2) : undefined],
        ]}
      />

      <div className="ob-record" data-testid="ob-record">
        {civ ? <RecordBody civ={civ} dim={dim} /> : recFail ? <p className="ob-empty">{t("The full record could not be opened just now.")}</p> : <p className="ob-empty">{t("Opening the record…")}</p>}
      </div>

      {civ && (
        <button type="button" className="rm-pill ob-talkbtn" data-testid="ob-talk" onClick={onTalk}>
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          {t("Speak with this civilization")}
        </button>
      )}

      {rel.length > 0 && (
        <section className="ob-related" aria-label={t("Related profiles")} data-testid="ob-related">
          <h4>
            {t("Related in the archive")} <Badge kind="theoretical">{t("computed from the records' own fields")}</Badge>
          </h4>
          <ul>
            {rel.map((r) => (
              <li key={`${r.kind}-${r.row.i}`}>
                <button type="button" className="rm-chip" onClick={() => onPick(r.row.i)}>
                  <span className="ob-related__kind">{t(RELATION_LABEL[r.kind])}</span>
                  {r.row.n}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

/* ------------------------------ the sky chart ------------------------------ */

function SkyChart({ rows, region, onRegion }: { rows: ArchiveRow[]; region: string; onRegion: (id: string) => void }) {
  const t = useT();
  const counts = useMemo(() => countByRegion(rows), [rows]);
  /* radius is the real distance on a log scale; the angle is only a stable placement */
  const dots = useMemo(() => {
    const out: { id: string; x: number; y: number; r: number }[] = [];
    const seen = new Set<string>();
    for (const row of rows) {
      const star = (row.s ?? "").trim();
      if (!star || typeof row.d !== "number" || seen.has(star)) continue;
      seen.add(star);
      const lr = Math.log10(Math.max(1, row.d) + 1) / Math.log10(30000);
      const rad = 14 + Math.min(1, lr) * 76;
      const a = angleOf(star);
      out.push({ id: star, x: 100 + Math.cos(a) * rad, y: 100 + Math.sin(a) * rad, r: regionOf(row.d)?.id === region ? 1.5 : 0.8 });
    }
    return out;
  }, [rows, region]);
  return (
    <svg className="ob-chart" viewBox="0 0 200 200" role="img" aria-label={t("A chart of the archive's stars by distance from the Sun. Only the distance is real data; the direction is a stable placement.")} data-testid="ob-chart">
      <defs>
        <radialGradient id="obSun">
          <stop offset="0" stopColor="#fff3cf" />
          <stop offset="1" stopColor="#ffbf66" stopOpacity="0" />
        </radialGradient>
      </defs>
      {REGIONS.map((r, i) => {
        const outer = r.max === Infinity ? 30000 : r.max;
        const rad = 14 + (Math.log10(outer + 1) / Math.log10(30000)) * 76;
        return (
          <g key={r.id}>
            <circle cx="100" cy="100" r={Math.min(rad, 92)} className="ob-chart__ring" data-on={r.id === region ? "true" : undefined} />
            <text x="100" y={100 - Math.min(rad, 92) + 4.5 + (i % 2) * 0} className="ob-chart__tag" data-on={r.id === region ? "true" : undefined}>
              {counts[r.id] ?? 0}
            </text>
          </g>
        );
      })}
      {dots.map((d) => (
        <circle key={d.id} cx={d.x} cy={d.y} r={d.r} className="ob-chart__star" />
      ))}
      <circle cx="100" cy="100" r="9" fill="url(#obSun)" />
      <circle cx="100" cy="100" r="2.2" fill="#fff3cf" />
      {REGIONS.map((r) => (
        <circle
          key={`hit-${r.id}`}
          cx="100"
          cy="100"
          r={14 + (Math.log10((r.max === Infinity ? 30000 : r.max) + 1) / Math.log10(30000)) * 76}
          className="ob-chart__hit"
          onClick={() => onRegion(r.id)}
          fill="none"
        />
      ))}
    </svg>
  );
}

/* --------------------------------- the room --------------------------------- */

export function Observatory() {
  const t = useT();
  const worn = useCrystalKit() !== null;
  const activate = useMirror((s) => s.activateToolTab);
  const openToolTab = useMirror((s) => s.openToolTab);
  const setLandingScope = useMirror((s) => s.setLandingScope);
  const closeWorkspace = useMirror((s) => s.closeWorkspace);

  const [view, setView] = useState<ObservatoryView>("civilizations");
  const [ix, setIx] = useState<ArchiveIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const [selId, setSelId] = useState<string | null>(null);
  const [emblemId, setEmblemId] = useState<string | null>(null);
  const [dim, setDim] = useState<Dimension>("being");
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(48);
  const [pane, setPane] = useState<"list" | "dossier">("dossier");
  const [rec, setRec] = useState<{ id: string; civ: CivRecord | null } | null>(null);
  const [recFail, setRecFail] = useState(false);
  const [talk, setTalk] = useState(false);
  const [region, setRegion] = useState("near");
  const bodyRef = useRef<HTMLDivElement>(null);
  const [bh, setBh] = useState(0);
  /* the room's own height: the list and the conversation take exactly what the plate can give */
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const measure = () => setBh(Math.round(el.clientHeight));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let live = true;
    loadArchiveIndex()
      .then((d) => {
        if (live) setIx(d);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, []);

  const rows = useMemo(() => ix?.rows ?? [], [ix]);
  const art = useMemo(() => readyMap(ix?.ready ?? []), [ix]);
  const byId = useMemo(() => new Map(rows.map((r) => [r.i, r])), [rows]);
  const readyIds = useMemo(() => [...new Set((ix?.ready ?? []).map((a) => a.entityId))].filter((id) => byId.has(id)).sort(), [ix, byId]);

  /* arrival: the first profile that has finished artwork, so the plate opens on a picture, never on emptiness */
  useEffect(() => {
    if (!ix || selId) return;
    const first = readyIds[0] ?? rows[0]?.i ?? null;
    setSelId(first);
    setEmblemId(readyIds[0] ?? null);
  }, [ix, selId, readyIds, rows]);

  const sel = selId ? byId.get(selId) ?? null : null;

  useEffect(() => {
    if (selId && dimensionArt(art, selId, "being")) setEmblemId(selId);
  }, [selId, art]);

  useEffect(() => {
    if (!sel) return;
    let live = true;
    setRecFail(false);
    loadRecord<CivRecord>(sel)
      .then((civ) => {
        if (!live) return;
        if (civ) setRec({ id: sel.i, civ });
        else setRecFail(true);
      })
      .catch(() => {
        if (live) setRecFail(true);
      });
    return () => {
      live = false;
    };
  }, [sel]);
  const civ = rec && sel && rec.id === sel.i ? rec.civ : null;

  const pick = useCallback((id: string) => {
    setSelId(id);
    setPane("dossier");
    setTalk(false);
    bodyRef.current?.scrollTo?.({ top: 0 });
  }, []);

  const go = useCallback(
    (v: ObservatoryView) => {
      activate("interplanetary");
      setView(v);
      setTalk(false);
      bodyRef.current?.scrollTo?.({ top: 0 });
    },
    [activate]
  );

  usePublishActions("interplanetary", {
    civilizations: { run: () => go("civilizations"), active: view === "civilizations" },
    worlds: { run: () => go("worlds"), active: view === "worlds" },
    technology: { run: () => go("technology"), active: view === "technology" },
    life: { run: () => go("life"), active: view === "life" },
    systems: { run: () => go("systems"), active: view === "systems" },
    discovery: { run: () => go("discovery"), active: view === "discovery" },
  });

  const emb = emblemId;
  usePublishScenes("interplanetary", {
    civilizations: emb ? dimensionArt(art, emb, "being") : null,
    worlds: emb ? dimensionArt(art, emb, "world") : null,
    technology: emb ? dimensionArt(art, emb, "technology") : null,
    life: emb ? dimensionArt(art, emb, "life") : null,
  });

  /* the dimension views read the same record, one dimension each */
  const viewDim: Dimension | null = view === "worlds" ? "world" : view === "technology" ? "technology" : view === "life" ? "life" : null;
  useEffect(() => {
    if (viewDim) setDim(viewDim);
  }, [viewDim]);

  const results = useMemo(() => (q.trim() ? searchRows(rows, q, 200) : rows), [rows, q]);
  const visible = results.slice(0, shown);

  const surprise = useCallback(() => {
    if (!rows.length) return;
    const row = rows[Math.floor(Math.random() * rows.length)];
    pick(row.i);
    setView("civilizations");
  }, [rows, pick]);

  const askTheVessel = useCallback(() => {
    /* the same conversation the Interplanetary lens has always held */
    setLandingScope("interplanetary");
    closeWorkspace();
  }, [setLandingScope, closeWorkspace]);

  const frame = REFERENCE_FRAME[view];

  const finder = (
    <div className="ob-finder">
      <label className="ob-search">
        <Search className="h-4 w-4" aria-hidden="true" />
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setShown(48);
          }}
          placeholder={t("Search a name, star, world or chemistry…")}
          aria-label={t("Search the archive")}
          data-testid="ob-search"
        />
      </label>
      <button type="button" className="rm-pill rm-pill--icon" onClick={surprise} aria-label={t("Open a profile at random")} data-testid="ob-random">
        <Shuffle className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );

  const list = (
    <div className="ob-list" data-testid="ob-list">
      {finder}
      <p className="ob-count" role="status">
        {q.trim()
          ? `${results.length}${results.length >= 200 ? "+" : ""} ${t("found")}`
          : `${(ix?.civilian ?? rows.length).toLocaleString("en-US")} ${t("profiles")} · ${readyIds.length} ${t("with finished artwork")}`}
      </p>
      <div className="ob-list__rows">
        {visible.map((r) => (
          <RowButton key={r.i} row={r} active={r.i === selId} art={art} onPick={pick} />
        ))}
        {results.length > shown && (
          <button type="button" className="rm-chip" onClick={() => setShown((n) => n + 60)} data-testid="ob-more">
            {t("Show more")}
          </button>
        )}
        {q.trim() && results.length === 0 && <p className="ob-empty">{t("Nothing in the archive answers to that. Try a star, a world or a chemistry.")}</p>}
      </div>
    </div>
  );

  const dossier = sel ? (
    talk && civ ? (
      <Dialogue civ={civ} onClose={() => setTalk(false)} />
    ) : (
      <Dossier
        row={sel}
        civ={civ}
        recFail={recFail}
        art={art}
        dim={dim}
        setDim={setDim}
        rows={rows}
        onPick={pick}
        onTalk={() => setTalk(true)}
        onBack={() => setPane("list")}
        showBack
      />
    )
  ) : null;

  let body: ReactNode;
  if (failed) {
    body = <p className="ob-empty ob-empty--big">{t("The archive could not be opened just now. Nothing has been lost — try again in a moment.")}</p>;
  } else if (!ix) {
    body = <p className="ob-empty ob-empty--big">{t("Opening the archive…")}</p>;
  } else if (view === "systems") {
    const systems = systemsIn(rows, region);
    const counts = countByRegion(rows);
    body = (
      <div className="ob-systems">
        <div className="ob-systems__chart">
          <SkyChart rows={rows} region={region} onRegion={setRegion} />
          <p className="ob-note">
            <Badge kind="theoretical">{t("A chart, not a map")}</Badge> {t("Only the distance of each star is data; its direction here is a stable placement.")}
          </p>
        </div>
        <div className="ob-systems__list">
          <div className="ob-regions" role="group" aria-label={t("Regions by distance from the Sun")}>
            {REGIONS.map((r) => (
              <button key={r.id} type="button" className="rm-chip" aria-pressed={r.id === region} onClick={() => setRegion(r.id)} data-testid="ob-region" data-region={r.id}>
                {t(r.label)} · {counts[r.id] ?? 0}
              </button>
            ))}
          </div>
          <ul className="ob-systems__rows" data-testid="ob-systems">
            {systems.slice(0, 80).map((s) => (
              <li key={s.star} className="ob-system">
                <p className="ob-system__star">
                  {s.star}
                  <span>{fmtD(s.d)}</span>
                </p>
                <div className="ob-system__civs">
                  {s.civs.slice(0, 6).map((c) => (
                    <button
                      key={c.i}
                      type="button"
                      className="rm-chip"
                      onClick={() => {
                        pick(c.i);
                        setView("civilizations");
                      }}
                    >
                      {c.n}
                    </button>
                  ))}
                  {s.civs.length > 6 && <span className="ob-more-count">+{s.civs.length - 6}</span>}
                </div>
              </li>
            ))}
            {systems.length === 0 && <li className="ob-empty">{t("No profile of the archive stands in this region.")}</li>}
          </ul>
        </div>
      </div>
    );
  } else if (view === "discovery") {
    const matches = q.trim() ? searchRows(rows, q, 40) : [];
    body = (
      <div className="ob-discovery">
        {finder}
        {q.trim() ? (
          <ul className="ob-hits" data-testid="ob-hits">
            {matches.map((r) => (
              <li key={r.i}>
                <RowButton
                  row={r}
                  active={false}
                  art={art}
                  onPick={(id) => {
                    pick(id);
                    setView("civilizations");
                  }}
                />
              </li>
            ))}
            {matches.length === 0 && <li className="ob-empty">{t("Nothing in the archive answers to that. Try a star, a world or a chemistry.")}</li>}
          </ul>
        ) : (
          <div className="ob-paths">
            <p className="ob-lede">{t("Begin from a question, a place or a kind of life. Or let the archive choose.")}</p>
            <div className="ob-paths__row">
              <button type="button" className="rm-pill" onClick={surprise}>
                <Shuffle className="h-4 w-4" aria-hidden="true" />
                {t("Open a profile at random")}
              </button>
              <button type="button" className="rm-pill" onClick={askTheVessel} data-testid="ob-ask">
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                {t("Ask the vessel a question")}
              </button>
              <button type="button" className="rm-pill" onClick={() => openToolTab("register")} data-testid="ob-register">
                {t("Open the full register")}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  } else if (viewDim) {
    /* worlds, technology, life — the same record, seen through one dimension, with the finished plates standing first */
    body = (
      <div className="ob-dimview" data-dim={viewDim}>
        <div className="ob-strip" role="group" aria-label={t("Profiles with finished artwork")} data-testid="ob-strip">
          {readyIds.map((id) => {
            const r = byId.get(id);
            if (!r) return null;
            const pic = dimensionArt(art, id, viewDim);
            return (
              <button key={id} type="button" className="ob-card" aria-pressed={id === selId} onClick={() => pick(id)} data-testid="ob-card" data-id={id} data-pending={pic ? undefined : "true"}>
                {pic ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={pic} alt="" loading="lazy" decoding="async" draggable={false} />
                ) : (
                  <span className="ob-pending">{t("Artwork pending")}</span>
                )}
                <span className="ob-card__name">{r.n}</span>
                <span className="ob-card__meta">{viewDim === "world" ? r.h || r.s : viewDim === "life" ? r.b : r.s}</span>
              </button>
            );
          })}
        </div>
        <div className="ob-dimview__more">
          {finder}
          <p className="ob-count" role="status">
            {t("Every other profile is listed below; those without finished artwork say so.")}
          </p>
          <div className="ob-list__rows">
            {visible.slice(0, shown).map((r) => (
              <RowButton key={r.i} row={r} active={r.i === selId} art={art} onPick={pick} />
            ))}
          </div>
        </div>
        {dossier}
      </div>
    );
  } else {
    body = (
      <div className="ob-split" data-pane={pane}>
        <aside className="ob-split__list">{list}</aside>
        <div className="ob-split__dossier">{dossier}</div>
      </div>
    );
  }

  return (
    <div className="ob-root" data-crystal-room="interplanetary" data-view={view} data-worn={worn ? "true" : undefined} data-testid="observatory">
      <header className="ob-head">
        <div className="ob-title">
          <h3 data-testid="ob-view">{t(VIEW_LABEL[view])}</h3>
          <p>{t(VIEW_LEDE[view])}</p>
        </div>
        <EpistemicKey />
      </header>
      <div className="ob-body" ref={bodyRef} style={bh ? ({ "--ob-h": `${bh}px` } as CSSProperties) : undefined}>
        {body}
        <aside className="ob-reference" aria-label={t("What science actually says")} data-testid="ob-reference">
          <h4>{t("What science actually says")}</h4>
          <ul>
            {frame.map((f) => (
              <li key={f.text}>
                <Badge kind={f.kind} />
                <span>{t(f.text)}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}

export default Observatory;

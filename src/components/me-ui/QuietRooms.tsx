"use client";

import * as React from "react";
import { useMirror } from "@/lib/mirror-store";
import { SCOPE_META } from "@/lib/mirror/workspaces";
import { useT } from "@/lib/i18n";
import { MeIcon, type MeIconName } from "./Icon";
import { MeMirrorCrystal } from "./Crystal";

/* ------------------------------------------------------------------ */
/*  THE QUIET ROOMS — the five destinations' own crystalline surfaces. */
/*                                                                     */
/*  Stage D/E of the master kit's screen contracts, built on the one   */
/*  store truth: every room is a cover surface that reads REAL state   */
/*  (the visitor's channel, the wallet, the library, the open hall)    */
/*  and opens REAL doors (openToolTab / openProfilePage /              */
/*  openGatheringPortal). Nothing is invented: no fake counts, no      */
/*  fake progress, no sample records (kit §3, §7).                     */
/*                                                                     */
/*  • MIRROR — the standing welcome: the crystal, the scope's own      */
/*    name, three quick hands, and the chat's real composer below      */
/*    (never covered — the room clears it by design). When the         */
/*    conversation speaks, the room stands down and the chat owns      */
/*    the screen (kit §5: active chats maximize readable space).       */
/*  • EXPLORE — the Codex's front step: hero, search, the record       */
/*    kinds, and the knowledge doors (register · akashic · spatial ·   */
/*    library), each opening its real workspace.                       */
/*  • CREATE — the making room: the instrument doors with their own    */
/*    covers, the shimmer New Project hand, and the visitor's real     */
/*    library shelf beneath (real entries, real sectors, no invented   */
/*    progress bars).                                                  */
/*  • GATHER — the hall's porch: hero, honest tabs over the REAL       */
/*    public feed (/api/gathering), and the feather hand opening the   */
/*    full portal where publishing lives.                              */
/*  • MY SPACE — the profile porch: the passage's own face, honest     */
/*    stats (works · lights · activity from /api/account/summary),     */
/*    and the doors into the full profile page.                        */
/*                                                                     */
/*  Rollback: QuietShell stops rendering <QuietRooms /> — one line.    */
/* ------------------------------------------------------------------ */

export type QuietRoomKey = "Explore" | "Create" | "Gather" | "MySpace";

/* ---------------- shared bits ---------------- */

function relTime(iso: string, t: (k: string) => string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.max(1, Math.round(ms / 60000));
  if (m < 60) return `${m} ${t("min ago")}`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ${t("h ago")}`;
  const d = Math.round(h / 24);
  return `${d} ${t("d ago")}`;
}

function RoomHero({
  image,
  eyebrow,
  title,
  subtitle,
  tall = false,
}: {
  image: string;
  eyebrow: string;
  title: string;
  subtitle?: string;
  tall?: boolean;
}) {
  return (
    <div className={`me-room-hero${tall ? " tall" : ""}`}>
      <img
        src={image}
        alt=""
        aria-hidden="true"
        loading="eager"
        decoding="async"
        draggable={false}
      />
      <div className="me-room-hero-wash" aria-hidden="true" />
      <div className="me-room-hero-text">
        <p className="me-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {subtitle ? <p className="me-room-hero-sub">{subtitle}</p> : null}
      </div>
    </div>
  );
}

/* THE HALL'S OWN KINDS — honest labels for the feed's rows (the API's
   own GATHERING_KINDS, never invented). */
const KIND_LABEL: Record<string, MeIconName> = {
  reflection: "mirror",
  discovery: "explore",
  question: "question",
  hypothesis: "research",
  experiment: "research",
  finding: "research",
  collaboration: "gather",
  discussion: "comment",
  artwork: "image",
  music: "music",
  book: "book",
  dream: "indream",
  intention: "mirror",
  creation: "create",
};

function kindIcon(kind: string): MeIconName {
  return KIND_LABEL[kind] ?? "circle";
}

interface GatherPost {
  id: string;
  kind: string;
  title: string | null;
  body: string | null;
  cover: string | null;
  resonanceCount: number;
  echoCount: number;
  createdAt: string;
  author: { name: string; image: string | null; anon: boolean };
  epistemic?: string | null;
}

interface LibraryEntryLite {
  id: string;
  sector: string;
  title: string | null;
  excerpt: string | null;
  cover: string | null;
  createdAt: string;
}

/* ---------------- THE MIRROR ROOM ---------------- */

function MirrorRoom({ onOpenRoom }: { onOpenRoom: (r: QuietRoomKey) => void }) {
  const t = useT();
  const landingScope = useMirror((s) => s.landingScope);
  const setLandingScope = useMirror((s) => s.setLandingScope);
  const openToolTab = useMirror((s) => s.openToolTab);
  const openProfilePage = useMirror((s) => s.openProfilePage);

  const meta = SCOPE_META[landingScope];
  const hyperx = landingScope === "hyperx";

  /* THE REFLECT HAND — steps the room aside and gives the chat's real
     composer the floor (voice, attachments, history all live there). */
  const reflect = () => {
    const frame = document.querySelector(".paper-grain");
    const field = frame?.querySelector<
      HTMLTextAreaElement | HTMLInputElement
    >("textarea:not([readonly]):not([disabled]), input:not([type=hidden])");
    if (field) {
      field.focus();
      const end = field.value.length;
      try {
        field.setSelectionRange(end, end);
      } catch {
        /* some inputs refuse selection — the focus alone serves */
      }
    }
  };

  return (
    <section
      className="me-ui me-quiet-room me-room-mirror"
      data-room="mirror"
      aria-label={t("Mirror")}
    >
      <header className="me-mirror-head">
        <div className="me-mirror-titlebox">
          <h1 className="me-mirror-title">{t("Mirror")}</h1>
          <button
            type="button"
            className="me-mirror-scopepick"
            onClick={() => openToolTab("scopes")}
            title={meta.spirit}
          >
            <span
              className="me-mirror-scope-dot"
              style={{ background: meta.dot }}
              aria-hidden="true"
            />
            <span>{meta.label}</span>
            <MeIcon name="chevron" size={14} />
          </button>
        </div>
        <div className="me-mirror-head-actions">
          <button
            type="button"
            className="me-mirror-headbtn"
            aria-label={t("Music")}
            onClick={() => openToolTab("lightcodes")}
          >
            <MeIcon name="radio" size={20} />
          </button>
          <button
            type="button"
            className="me-mirror-headbtn"
            aria-label={t("My Space")}
            onClick={openProfilePage}
          >
            <MeIcon name="profile" size={20} />
          </button>
        </div>
      </header>

      {/* THE FIELD'S OWN BAR — Mirror · Scopes · HyperX; every chip its
          real voice or its real door */}
      <div className="me-mirror-scopebar" role="group" aria-label={t("Scopes")}>
        <button
          type="button"
          aria-pressed={!hyperx}
          onClick={() => setLandingScope("mirror")}
        >
          <MeIcon name="mirror" size={16} />
          <span>{t("Mirror")}</span>
        </button>
        <button
          type="button"
          onClick={() => openToolTab("scopes")}
        >
          <MeIcon name="scopes" size={16} />
          <span>{t("Scopes")}</span>
        </button>
        <button
          type="button"
          aria-pressed={hyperx}
          onClick={() => setLandingScope("hyperx")}
        >
          <MeIcon name="hyperx" size={16} />
          <span>HyperX</span>
        </button>
      </div>

      {/* THE CRYSTAL'S STAGE — the kit's vector above the sanctuary's
          own light; idle until the channel speaks, then the room
          stands down entirely (the chat owns the screen) */}
      <div className="me-mirror-stage">
        <img
          className="me-mirror-stage-art"
          src="/reflectme/artwork/mirror-splash.jpg"
          alt=""
          aria-hidden="true"
          decoding="async"
          draggable={false}
        />
        <div className="me-mirror-stage-wash" aria-hidden="true" />
        <MeMirrorCrystal state={hyperx ? "processing" : "idle"} alt="" />
      </div>

      {/* M.E.'S OWN WELCOME — a standing greeting, never a claimed state */}
      <div className="me-mirror-welcome">
        <p className="me-mirror-welcome-eyebrow">
          <MeIcon name="mirror" size={14} /> M.E.
        </p>
        <p>
          {t("Welcome back.")} {t("The field is open and aligned.")}
          <br />
          {t("What shall we explore together today?")}
        </p>
      </div>

      {/* THE THREE QUICK HANDS — real destinations, real composer */}
      <div className="me-mirror-quick">
        <button type="button" onClick={() => onOpenRoom("Explore")}>
          <span className="me-quick-ico jade">
            <MeIcon name="explore" size={20} />
          </span>
          <span className="me-quick-label">
            {t("Explore")}
            <br />
            {t("an idea")}
          </span>
          <MeIcon name="chevron" size={15} className="me-quick-chev" />
        </button>
        <button type="button" onClick={() => onOpenRoom("Create")}>
          <span className="me-quick-ico gold">
            <MeIcon name="create" size={20} />
          </span>
          <span className="me-quick-label">
            {t("Create")}
            <br />
            {t("something")}
          </span>
          <MeIcon name="chevron" size={15} className="me-quick-chev" />
        </button>
        <button type="button" onClick={reflect}>
          <span className="me-quick-ico purple">
            <MeIcon name="indream" size={20} />
          </span>
          <span className="me-quick-label">
            {t("Reflect")}
            <br />
            {t("with me")}
          </span>
          <MeIcon name="chevron" size={15} className="me-quick-chev" />
        </button>
      </div>
    </section>
  );
}

/* ---------------- THE EXPLORE ROOM ---------------- */

const CODEX_KINDS: { icon: MeIconName; key: string }[] = [
  { icon: "codex", key: "Civilizations" },
  { icon: "connections", key: "Beings" },
  { icon: "expand", key: "Realms" },
  { icon: "book", key: "Knowledge" },
  { icon: "credits", key: "Artifacts" },
];

function ExploreRoom() {
  const t = useT();
  const openToolTab = useMirror((s) => s.openToolTab);
  const [q, setQ] = React.useState("");

  const openCodex = () => openToolTab("register");

  const doors: {
    key: "register" | "akashic" | "spatial" | "library";
    icon: MeIconName;
    title: string;
    desc: string;
    cover: string;
  }[] = [
    {
      key: "register",
      icon: "codex",
      title: t("The Codex"),
      desc: t("Civilizations, beings and records of the deep past"),
      cover: "/reflectme/artwork/codex-hero.jpg",
    },
    {
      key: "akashic",
      icon: "history",
      title: t("Akashic"),
      desc: t("The living library of transmissions"),
      cover: "/reflectme/artwork/gather-hero.jpg",
    },
    {
      key: "spatial",
      icon: "expand",
      title: t("Spatial"),
      desc: t("The atlas' own shores and realms"),
      cover: "/reflectme/artwork/mirror-splash.jpg",
    },
    {
      key: "library",
      icon: "library",
      title: t("Library"),
      desc: t("Everything you have saved, on one shelf"),
      cover: "/reflectme/artwork/work-crystal.jpg",
    },
  ];

  return (
    <section
      className="me-ui me-quiet-room"
      data-room="explore"
      aria-label={t("Explore")}
    >
      <RoomHero
        image="/reflectme/artwork/codex-hero.jpg"
        eyebrow={t("Explore")}
        title={t("The Codex")}
        subtitle={t("Civilizations · Realms · Beings · Knowledge")}
        tall
      />

      <form
        className="me-room-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          openCodex();
        }}
      >
        <MeIcon name="search" size={18} />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("Search the Codex...")}
          aria-label={t("Search the Codex...")}
        />
        <button type="submit" className="me-room-search-go">
          <MeIcon name="chevron" size={16} />
          <span className="sr-only">{t("Search")}</span>
        </button>
      </form>

      <div className="me-room-chips" role="group" aria-label={t("The Codex")}>
        {CODEX_KINDS.map((k) => (
          <button key={k.key} type="button" onClick={openCodex}>
            <MeIcon name={k.icon} size={16} />
            <span>{t(k.key)}</span>
          </button>
        ))}
      </div>

      <div className="me-room-section-head">
        <h2>{t("Featured in the Codex")}</h2>
      </div>
      <div className="me-room-doors">
        {doors.map((d) => (
          <button
            key={d.key}
            type="button"
            className="me-door-card"
            onClick={() => openToolTab(d.key)}
          >
            <img
              src={d.cover}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
            />
            <span className="me-door-body">
              <span className="me-door-title">
                <MeIcon name={d.icon} size={17} />
                {d.title}
              </span>
              <span className="me-door-desc">{d.desc}</span>
            </span>
            <MeIcon name="chevron" size={16} className="me-quick-chev" />
          </button>
        ))}
      </div>

      <div className="me-room-note">
        <MeIcon name="question" size={15} />
        <span>
          {t(
            "Records carry their own honesty — established, hypothesis, speculative — exactly as their sources name them."
          )}
        </span>
      </div>
    </section>
  );
}

/* ---------------- THE CREATE ROOM ---------------- */

function CreateRoom({ onOpenRoom }: { onOpenRoom: (r: QuietRoomKey) => void }) {
  const t = useT();
  const openToolTab = useMirror((s) => s.openToolTab);
  const [entries, setEntries] = React.useState<LibraryEntryLite[] | null>(null);
  const [sectors, setSectors] = React.useState<string[]>([]);
  const [filter, setFilter] = React.useState<string>("all");

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/library")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { entries?: LibraryEntryLite[] } | null) => {
        if (cancelled || !data?.entries) return;
        setEntries(data.entries.slice(0, 40));
        const counts = new Map<string, number>();
        for (const e of data.entries) counts.set(e.sector, (counts.get(e.sector) ?? 0) + 1);
        setSectors([...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([s]) => s));
      })
      .catch(() => {
        /* the shelf rests veiled — the room still serves its doors */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const makers: {
    key: "dreambook" | "lightcodes" | "artx" | "video" | "invent" | "quantum";
    icon: MeIconName;
    title: string;
    desc: string;
    cover?: string;
  }[] = [
    {
      key: "dreambook",
      icon: "book",
      title: t("Dream Book"),
      desc: t("Weave a guided volume, page by page"),
      cover: "/reflectme/artwork/work-grove.jpg",
    },
    {
      key: "lightcodes",
      icon: "music",
      title: t("Music"),
      desc: t("Compose frequencies and living sound"),
      cover: "/reflectme/artwork/work-frequency.jpg",
    },
    {
      key: "artx",
      icon: "image",
      title: t("ArtX Atelier"),
      desc: t("Paint visions with M.E.'s brush"),
      cover: "/reflectme/artwork/work-crystal.jpg",
    },
    { key: "quantum", icon: "research", title: t("Research"), desc: t("Observe, model and record") },
    { key: "invent", icon: "create", title: t("Invent"), desc: t("Sketch and forge new tools") },
    { key: "video", icon: "play", title: t("Video"), desc: t("Bring moving scenes to life") },
  ];

  const shown = (entries ?? []).filter(
    (e) => filter === "all" || e.sector === filter
  );

  return (
    <section
      className="me-ui me-quiet-room"
      data-room="create"
      aria-label={t("Create")}
    >
      <header className="me-room-plainhead">
        <div>
          <p className="me-eyebrow">{t("Create")}</p>
          <h1>{t("The Making Rooms")}</h1>
          <p className="me-room-sub">
            {t("Choose an instrument, or return to a work already breathing.")}
          </p>
        </div>
      </header>

      <button
        type="button"
        className="me-newproject"
        onClick={() => openToolTab("dreambook")}
      >
        <span className="me-newproject-ico" aria-hidden="true">
          <MeIcon name="plus" size={18} />
        </span>
        <span>{t("New Project")}</span>
      </button>

      <div className="me-room-doors">
        {makers.map((d) => (
          <button
            key={d.key}
            type="button"
            className="me-door-card"
            onClick={() => openToolTab(d.key)}
          >
            {d.cover ? (
              <img
                src={d.cover}
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
              />
            ) : (
              <span className="me-door-fallback" aria-hidden="true">
                <MeIcon name={d.icon} size={22} />
              </span>
            )}
            <span className="me-door-body">
              <span className="me-door-title">
                <MeIcon name={d.icon} size={17} />
                {d.title}
              </span>
              <span className="me-door-desc">{d.desc}</span>
            </span>
            <MeIcon name="chevron" size={16} className="me-quick-chev" />
          </button>
        ))}
      </div>

      <div className="me-room-section-head">
        <h2>{t("Ongoing works")}</h2>
        <button
          type="button"
          className="me-room-more"
          onClick={() => onOpenRoom("MySpace")}
        >
          {t("My Space")}
          <MeIcon name="chevron" size={14} />
        </button>
      </div>

      {sectors.length > 0 ? (
        <div className="me-room-chips small" role="group" aria-label={t("Library")}>
          <button
            type="button"
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
          >
            {t("All")}
          </button>
          {sectors.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={filter === s}
              onClick={() => setFilter(s)}
            >
              {s}
            </button>
          ))}
        </div>
      ) : null}

      {entries === null ? (
        <div className="me-room-empty" aria-live="polite">
          <span className="me-room-empty-dot" aria-hidden="true" />
          {t("Opening the shelf…")}
        </div>
      ) : shown.length === 0 ? (
        <div className="me-room-empty">
          {t(
            "Nothing rests on this shelf yet — the first work begins with one of the doors above."
          )}
        </div>
      ) : (
        <div className="me-room-works">
          {shown.slice(0, 6).map((e) => (
            <button
              key={e.id}
              type="button"
              className="me-work-card"
              onClick={() => openToolTab("library")}
            >
              {e.cover ? (
                <img
                  src={e.cover}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                />
              ) : (
                <span className="me-door-fallback" aria-hidden="true">
                  <MeIcon name="book" size={20} />
                </span>
              )}
              <span className="me-work-body">
                <span className="me-work-title">{e.title || t("Untitled")}</span>
                <span className="me-work-meta">
                  <span className="me-chip jade">{e.sector}</span>
                  <span>{relTime(e.createdAt, t)}</span>
                </span>
              </span>
              <MeIcon name="chevron" size={16} className="me-quick-chev" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/* ---------------- THE GATHER ROOM ---------------- */

const GATHER_TABS = [
  { key: "all", label: "All" },
  { key: "discovery", label: "Discover" },
  { key: "research", label: "Research" },
  { key: "question", label: "Questions" },
  { key: "collaboration", label: "Collaborate" },
] as const;

type GatherTabKey = (typeof GATHER_TABS)[number]["key"];

function GatherRoom() {
  const t = useT();
  const openGatheringPortal = useMirror((s) => s.openGatheringPortal);
  const [tab, setTab] = React.useState<GatherTabKey>("all");
  const [posts, setPosts] = React.useState<GatherPost[] | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/gathering?take=24")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { posts?: GatherPost[] } | null) => {
        if (cancelled) return;
        setPosts(data?.posts ?? []);
      })
      .catch(() => {
        if (!cancelled) setPosts([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const shown = React.useMemo(() => {
    const all = posts ?? [];
    switch (tab) {
      case "discovery":
        return all.filter((p) => p.kind === "discovery");
      case "research":
        return all.filter((p) =>
          ["hypothesis", "experiment", "finding"].includes(p.kind)
        );
      case "question":
        return all.filter((p) => p.kind === "question");
      case "collaboration":
        return all.filter((p) => p.kind === "collaboration");
      default:
        return all;
    }
  }, [posts, tab]);

  return (
    <section
      className="me-ui me-quiet-room"
      data-room="gather"
      aria-label={t("Gather")}
    >
      <RoomHero
        image="/reflectme/artwork/gather-hero.jpg"
        eyebrow={`${t("Discover")} · ${t("Share")} · ${t("Co-create")}`}
        title={t("Gather")}
        subtitle={t("Collective Intelligence")}
        tall
      />

      <div className="me-room-chips" role="group" aria-label={t("Gather")}>
        {GATHER_TABS.map((g) => (
          <button
            key={g.key}
            type="button"
            aria-pressed={tab === g.key}
            onClick={() => setTab(g.key)}
          >
            <span>{t(g.label)}</span>
          </button>
        ))}
      </div>

      {posts === null ? (
        <div className="me-room-empty" aria-live="polite">
          <span className="me-room-empty-dot" aria-hidden="true" />
          {t("Listening for the hall…")}
        </div>
      ) : shown.length === 0 ? (
        <div className="me-room-empty">
          {t("The hall is quiet here — be the first voice in this corner.")}
        </div>
      ) : (
        <div className="me-room-feed">
          {shown.slice(0, 8).map((p) => (
            <button
              key={p.id}
              type="button"
              className="me-feed-card"
              onClick={openGatheringPortal}
            >
              {p.cover ? (
                <img
                  src={p.cover}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                />
              ) : null}
              <span className="me-feed-body">
                <span className={`me-feed-kind kind-${p.kind}`}>
                  <MeIcon name={kindIcon(p.kind)} size={14} />
                  {t(p.kind.charAt(0).toUpperCase() + p.kind.slice(1))}
                </span>
                <span className="me-feed-title">
                  {p.title || p.body?.slice(0, 80) || t("Untitled")}
                </span>
                {p.body && p.title ? (
                  <span className="me-feed-desc">
                    {p.body.length > 130 ? `${p.body.slice(0, 130)}…` : p.body}
                  </span>
                ) : null}
                <span className="me-feed-meta">
                  <span className="me-feed-author">
                    {p.author.image ? (
                      <img src={p.author.image} alt="" loading="lazy" />
                    ) : (
                      <MeIcon name="profile" size={13} />
                    )}
                    {p.author.name}
                  </span>
                  <span>{relTime(p.createdAt, t)}</span>
                  <span className="me-feed-stats">
                    <MeIcon name="heart" size={13} /> {p.resonanceCount}
                  </span>
                  <span className="me-feed-stats">
                    <MeIcon name="comment" size={13} /> {p.echoCount}
                  </span>
                </span>
              </span>
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        className="me-gather-fab"
        onClick={openGatheringPortal}
        aria-label={t("Open the Gathering")}
        title={t("Open the Gathering")}
      >
        <MeIcon name="create" size={22} />
      </button>
    </section>
  );
}

/* ---------------- THE MY SPACE ROOM ---------------- */

interface SummaryLite {
  user: {
    name?: string | null;
    email: string;
    image?: string | null;
    provider?: string;
  } | null;
  wallet: { total: number; planTier: string } | null;
  usage: { events30d: number } | null;
  libraryCount: number;
  plan?: { label?: string } | null;
}

function MySpaceRoom() {
  const t = useT();
  const openProfilePage = useMirror((s) => s.openProfilePage);
  const openToolTab = useMirror((s) => s.openToolTab);
  const storeMe = useMirror((s) => s.me);
  const wallet = useMirror((s) => s.wallet);
  const [summary, setSummary] = React.useState<SummaryLite | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/account/summary")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: SummaryLite | null) => {
        if (!cancelled) setSummary(data);
      })
      .catch(() => {
        /* the account rests veiled — the doors still open */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const user = summary?.user ?? null;
  const signedIn = Boolean(user) && user?.provider !== "anon";
  const name =
    user?.name ||
    storeMe?.name ||
    (signedIn ? user?.email?.split("@")[0] : null) ||
    t("Friend");
  const lights = wallet?.total ?? summary?.wallet?.total ?? null;
  const works = summary?.libraryCount ?? null;
  const activity = summary?.usage?.events30d ?? null;

  const doors: { icon: MeIconName; label: string; go: () => void }[] = [
    { icon: "library", label: t("Library"), go: () => openToolTab("library") },
    { icon: "project", label: t("Ongoing work"), go: openProfilePage },
    { icon: "connections", label: t("Connections"), go: openProfilePage },
    { icon: "inbox", label: t("Inbox"), go: openProfilePage },
    { icon: "radio", label: t("Frequency radio"), go: openProfilePage },
    { icon: "settings", label: t("Settings"), go: openProfilePage },
  ];

  return (
    <section
      className="me-ui me-quiet-room"
      data-room="myspace"
      aria-label={t("My Space")}
    >
      <header className="me-room-plainhead">
        <div>
          <p className="me-eyebrow">{t("My Space")}</p>
          <h1>{t("Your own chamber")}</h1>
        </div>
      </header>

      <div className="me-profile-card">
        <img
          className="me-profile-avatar"
          src={user?.image || storeMe?.image || "/reflectme/artwork/avatar-grove.jpg"}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
        />
        <div className="me-profile-body">
          <h2>{name}</h2>
          <p className="me-profile-role">
            {summary?.plan?.label
              ? summary.plan.label
              : signedIn
                ? t("Member of the house")
                : t("Friend of the house")}
          </p>
        </div>
        <button
          type="button"
          className="me-mirror-headbtn"
          aria-label={t("Settings")}
          onClick={openProfilePage}
        >
          <MeIcon name="settings" size={19} />
        </button>
      </div>

      <div className="me-stats-row">
        <div>
          <strong>{works ?? "—"}</strong>
          <span>{t("Works")}</span>
        </div>
        <div>
          <strong>{lights ?? "—"}</strong>
          <span>{t("Lights")}</span>
        </div>
        <div>
          <strong>{activity ?? "—"}</strong>
          <span>{t("Activity")}</span>
        </div>
      </div>

      {!signedIn ? (
        <button type="button" className="me-button primary" onClick={openProfilePage}>
          {t("Open the passage")}
        </button>
      ) : null}

      <div className="me-room-doors">
        {doors.map((d) => (
          <button key={d.label} type="button" className="me-door-card slim" onClick={d.go}>
            <span className="me-door-fallback small" aria-hidden="true">
              <MeIcon name={d.icon} size={19} />
            </span>
            <span className="me-door-body">
              <span className="me-door-title">{d.label}</span>
            </span>
            <MeIcon name="chevron" size={16} className="me-quick-chev" />
          </button>
        ))}
      </div>
    </section>
  );
}

/* ---------------- THE HOST ---------------- */

export function QuietRooms({
  room,
  onOpenRoom,
}: {
  /** which destination surface should stand (null = Mirror destination) */
  room: QuietRoomKey | null;
  onOpenRoom: (r: QuietRoomKey) => void;
}) {
  if (room === "Explore") return <ExploreRoom />;
  if (room === "Create") return <CreateRoom onOpenRoom={onOpenRoom} />;
  if (room === "Gather") return <GatherRoom />;
  if (room === "MySpace") return <MySpaceRoom />;
  return <MirrorRoom onOpenRoom={onOpenRoom} />;
}

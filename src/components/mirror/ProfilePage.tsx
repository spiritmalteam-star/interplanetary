"use client";

/* ------------------------------------------------------------------ */
/*  THE PROFILE — rebuilt (founder, 2026-12-13): simpler, phone-first. */
/*                                                                     */
/*  Five places, always in the same order (and Founder for him alone): */
/*    Home · Credits · Library · Settings · Account                   */
/*  Phone: a bottom tab bar like any app, the page above it. Desktop:  */
/*  a slim rail on the left. Nothing appears twice: sounds live in the */
/*  hall's own settings; developer keys sit inside Account.            */
/*                                                                     */
/*  The Library is organised by what a thing IS — Conversations,       */
/*  Songs, Books, Learning trees, Saved replies — and work still being */
/*  made appears inside its own kind, marked "Making…".                */
/* ------------------------------------------------------------------ */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Crown,
  Download,
  GitBranch,
  Home as HomeIcon,
  KeyRound,
  LibraryBig,
  LoaderCircle,
  LogIn,
  LogOut,
  Mail,
  MessageCircle,
  Music2,
  Play,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Volume2,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { VOICES, useT, type VoiceId } from "@/lib/i18n";
import { BOOK_VOICES } from "@/lib/i18n/core";
import { useMirror } from "@/lib/mirror-store";
import { AppearanceSelect } from "@/components/mirror/AppearanceSelect";
import { setVisualsChoice, usePerfMode } from "@/lib/perf-mode";
import { Slider } from "@/components/ui/slider";
import { PaypalAccountPanel } from "./PaypalAccountPanel";
import { ConnectedAccounts, WhopMembershipPanel } from "./WhopMembershipPanel";
import { PurseShop } from "./purse/PurseShop";
import { useProfileNav } from "@/lib/mirror/profile-nav";
import { TransactionsPanel } from "./wallet/TransactionsPanel";
import { PriceList, SpendingPanel } from "./wallet/SpendingPanel";
import { DnaAvatar } from "./profile/DnaAvatar";
import { dnaOf, useEvolution, type Dna } from "@/lib/orb/evolution";
import { AdminConsole } from "./AdminConsole";
import { FuelEnginePanel } from "./FuelEnginePanel";
import { FounderGrowth } from "./admin/FounderGrowth";
import { FounderInsights } from "./admin/FounderInsights";
import { FounderOverview } from "./admin/FounderOverview";
import { FounderPaypal } from "./admin/FounderPaypal";
import { FounderMarketing } from "./admin/FounderMarketing";
import { FounderPaymentsMonitor } from "./admin/FounderPaymentsMonitor";
import { FounderReconciliation } from "./admin/FounderReconciliation";
import { FounderPerformance } from "./admin/FounderPerformance";
import { EconomyCharts } from "./admin/EconomyCharts";
import { FounderPricing } from "./admin/FounderPricing";
import { SUGGESTED_PRICES } from "@/lib/suggested-prices";
import { getShelf, listShelf, removeShelf, type ShelfSummary } from "@/lib/orb/hall-shelf";
import { downloadTrack, useMusicPlayer, type PlayTrack } from "@/lib/orb/music-player-store";

type SectionId = "home" | "credits" | "library" | "settings" | "account" | "founder";

const SECTIONS: { id: SectionId; label: string; icon: LucideIcon; founder?: boolean }[] = [
  { id: "home", label: "Home", icon: HomeIcon },
  { id: "credits", label: "Credits", icon: Wallet },
  { id: "library", label: "Library", icon: LibraryBig },
  { id: "settings", label: "Settings", icon: Settings2 },
  { id: "account", label: "Account", icon: ShieldCheck },
  { id: "founder", label: "Founder", icon: Crown, founder: true },
];
/* older doors still ask for the places by their former names */
const ALIASES: Record<string, SectionId> = { overview: "home", security: "account", developer: "account" };

interface Summary {
  plan: { id?: string; label: string; monthlyCredits: number; apiAccess?: boolean };
  credits: { balance: number | null };
  usage: { events30d: number; credits30d: number };
  libraryCount: number;
}

interface LibraryEntry {
  id: string;
  sector: string;
  title: string;
  excerpt: string;
  content?: unknown;
  createdAt: string;
}

interface ProcessJob {
  id: string;
  kind: string;
  title: string;
  status: string;
  progress: number;
  stage: string | null;
  error: string | null;
  updatedAt: string;
}

interface MusicJob {
  id: string;
  status: string;
  intention?: string | null;
  createdAt: string;
  readyCount: number;
  pendingCount: number;
  trackCount: number;
  tracks: { id: string; index: number; title: string; status: string; audioUrl: string | null }[];
}

interface KeyRow {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

const MEMBERSHIP_LABEL: Record<string, string> = { explorer: "Explorer", expansion: "Expansion", "infinite-explorer": "Infinite Explorer" };
const BOOK_SECTORS = new Set(["dreambook", "dreambook_archive"]);
const SECTOR_LABEL: Record<string, string> = {
  observatory: "The Mirror",
  manifest: "Manifesting",
  invent: "The Forge",
  dreambook: "Book",
  dreambook_archive: "Book",
  quantum: "Quantum",
  evolvemed: "Evolve Med",
};

const fmt = (n: number | null | undefined) => (n == null ? "—" : new Intl.NumberFormat().format(Math.round(n)));
const when = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return "";
  }
};

/* ---------------------------------------------------------------- */

export function ProfilePage() {
  const t = useT();
  const open = useMirror((s) => s.profilePageOpen);
  const close = useMirror((s) => s.closeProfilePage);
  const me = useMirror((s) => s.me);
  const meStatus = useMirror((s) => s.meStatus);
  const wallet = useMirror((s) => s.wallet);
  const signedIn = meStatus === "ready" && Boolean(me && !me.email.startsWith("anon:"));
  const founder = signedIn && Boolean(me?.admin);
  const [section, setSection] = useState<SectionId>("home");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [membership, setMembership] = useState<string | null>(null);
  const [libraryKind, setLibraryKind] = useState<LibKind>("all");
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (open) void useMirror.getState().refreshWallet();
  }, [open]);

  useEffect(() => {
    if (!open || !signedIn) return;
    let alive = true;
    fetch("/api/account/summary", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Summary | null) => alive && d?.plan && setSummary(d))
      .catch(() => {});
    /* the membership is the PayPal subscription itself — never a label invented from an old plan table */
    fetch("/api/payments/paypal/history", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { subscriptions?: { planKey: string; status: string }[] } | null) => {
        if (!alive) return;
        const active = (d?.subscriptions ?? []).find((x) => x.status === "active");
        setMembership(active ? (MEMBERSHIP_LABEL[active.planKey] ?? active.planKey) : "");
      })
      .catch(() => alive && setMembership(""));
    return () => {
      alive = false;
    };
  }, [open, signedIn]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  useEffect(() => {
    if (section === "founder" && !founder) setSection("home");
  }, [section, founder]);

  const want = useProfileNav((s) => s.want);
  useEffect(() => {
    if (!open || !want) return;
    const id = (ALIASES[want] ?? want) as SectionId;
    if (SECTIONS.some((s) => s.id === id)) setSection(id);
    useProfileNav.getState().take();
  }, [open, want]);

  const go = useCallback((id: SectionId, kind?: LibKind) => {
    setSection(id);
    if (kind) setLibraryKind(kind);
    mainRef.current?.scrollTo({ top: 0 });
  }, []);

  const openAuth = useCallback(
    (mode: "signin" | "register") => {
      close();
      useMirror.getState().openAuth(mode);
    },
    [close]
  );

  if (!open || typeof document === "undefined") return null;
  const places = SECTIONS.filter((s) => !s.founder || founder);
  const title = places.find((s) => s.id === section)?.label ?? "Home";
  const balance = wallet?.total ?? summary?.credits.balance ?? null;

  return createPortal(
    <div className="ph dark" data-testid="profile-page" role="dialog" aria-modal="true" aria-label={t("Your profile")}>
      <div className="ph-membrane" aria-hidden="true" />
      <header className="ph-head">
        <button type="button" className="ph-back" onClick={close} data-testid="profile-back" aria-label={t("Back")}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t("Back")}</span>
        </button>
        <span className="ph-head__title">{signedIn ? t(title) : t("Your profile")}</span>
        {signedIn && (
          <button type="button" className="ph-head__balance" onClick={() => go("credits")} data-testid="profile-purse-balance" aria-label={t("Credits")}>
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {fmt(balance)}
          </button>
        )}
      </header>

      {!signedIn ? (
        <Guest onAuth={openAuth} loading={meStatus !== "ready"} />
      ) : (
        <div className="ph-body">
          <nav className="ph-rail" aria-label={t("Profile sections")}>
            <Identity me={me!} membership={membership} founder={founder} />
            <ul className="ph-nav">
              {places.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    className="ph-nav__item"
                    aria-current={section === s.id ? "page" : undefined}
                    data-founder={s.founder || undefined}
                    onClick={() => go(s.id)}
                    data-testid={`profile-nav-${s.id}`}
                  >
                    <s.icon className="h-4 w-4" aria-hidden="true" />
                    <span>{t(s.label)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <main ref={mainRef} className="ph-main nice-scroll" aria-label={t(title)}>
            <div className="ph-page">
              {section === "home" && <HomePage me={me!} membership={membership} founder={founder} balance={balance} onGo={go} />}
              {section === "credits" && <Credits membership={membership} balance={balance} />}
              {section === "library" && <Library kind={libraryKind} onKind={setLibraryKind} />}
              {section === "settings" && <SettingsPanel />}
              {section === "account" && <Account summary={summary} />}
              {section === "founder" && founder && <Founder />}
            </div>
          </main>
        </div>
      )}
    </div>,
    document.body
  );
}

/* ---------------------------------------------------------------- */

function Guest({ onAuth, loading }: { onAuth: (m: "signin" | "register") => void; loading: boolean }) {
  const t = useT();
  return (
    <div className="ph-guest" data-testid="profile-guest">
      {loading ? (
        <LoaderCircle className="h-6 w-6 animate-spin opacity-70" aria-label={t("Loading")} />
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ph-logo" src="/brand/logo.webp" alt="" aria-hidden="true" draggable={false} />
          <h1>{t("Your place in the Mirror")}</h1>
          <p>{t("Sign in to keep your conversations, your library, your credits and your settings — on every device.")}</p>
          <div className="ph-guest__acts">
            <button type="button" className="ph-btn ph-btn--glow" onClick={() => onAuth("signin")} data-testid="profile-signin">
              <LogIn className="h-4 w-4" aria-hidden="true" />
              {t("Sign in")}
            </button>
            <button type="button" className="ph-btn" onClick={() => onAuth("register")} data-testid="profile-register">
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              {t("Create an account")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

type Me = { email: string; name: string | null; image?: string | null; emailVerified?: boolean };

function Identity({ me, membership, founder, big }: { me: Me; membership: string | null; founder: boolean; big?: boolean }) {
  const t = useT();
  const walk = useEvolution((s) => s.walk);
  useEffect(() => {
    /* the profile shows only signed-in passages: the walk is bound to this one (the same key the hall counts under) */
    useEvolution.getState().bind(me.email.startsWith("anon:") ? null : me.email);
  }, [me.email]);
  const dna = useMemo(() => dnaOf(walk), [walk]);
  const name = me.name?.trim() || me.email.split("@")[0];
  const initials = name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <div className="ph-id" data-big={big || undefined} data-testid={big ? "profile-identity-home" : "profile-identity-card"}>
      {/* THE DNA OF THE WALK (founder, 2026-12-17): the profile's image is a living helix grown from this visitor's own walk
          with the Mirror — longer and brighter with each stage, coloured by every Mirror explored. The photo stays as a small seal. */}
      <div className="ph-dna" data-big={big || undefined} data-testid="profile-avatar">
        <DnaAvatar dna={dna} size={big ? 132 : 62} label={t("Your DNA of the walk: {stage}", { stage: t(STAGE_NAMES[dna.stage]) })} />
        <span className="ph-dna__seal">{me.image ? <img src={me.image} alt="" referrerPolicy="no-referrer" /> : <span>{initials || "∞"}</span>}</span>
      </div>
      <div className="ph-id__words">
        <p className="ph-id__name">{name}</p>
        <p className="ph-id__mail">{me.email}</p>
        {big && (
          <div className="ph-evo" data-testid="profile-evolution">
            <p className="ph-evo__stage">
              {t("Stage of the walk")}: <b>{t(STAGE_NAMES[dna.stage])}</b>
            </p>
            <div className="ph-evo__bar" aria-hidden="true"><span style={{ width: `${Math.round(dna.progress * 100)}%` }} /></div>
            <p className="ph-evo__meta">
              {t("{n} exchanges", { n: dna.exchanges })} · {t("{n} Mirrors explored", { n: dna.explored.filter((k) => k !== "mirror").length })}
              {dna.toNext > 0 ? ` · ${t("deeper suggestions open as you go")}` : ` · ${t("the deepest stage is open")}`}
            </p>
          </div>
        )}
        <p className="ph-id__tags">
          <span className="ph-tag" data-testid="profile-plan-pill">{membership === null ? "…" : membership ? t(membership) : t("Free")}</span>
          {me.emailVerified && <span className="ph-tag ph-tag--ok">{t("Verified")}</span>}
          {founder && <span className="ph-tag ph-tag--gold">{t("Founder")}</span>}
        </p>
      </div>
    </div>
  );
}

const STAGE_NAMES: Record<Dna["stage"], string> = { seed: "Seed", sprout: "Sprout", bloom: "Bloom", radiance: "Radiance", unity: "Unity" };

/* ---------------------------------------------------------------- */

function HomePage({ me, membership, founder, balance, onGo }: { me: Me; membership: string | null; founder: boolean; balance: number | null; onGo: (s: SectionId, k?: LibKind) => void }) {
  const t = useT();
  const counts = useLibraryCounts();
  return (
    <>
      <Identity me={me} membership={membership} founder={founder} big />
      <button type="button" className="ph-balance ph-balance--link" onClick={() => onGo("credits")} data-testid="profile-purse">
        <span className="ph-balance__label">{t("Your credits")}</span>
        <span className="ph-balance__num">{fmt(balance)}</span>
        <span className="ph-balance__sub">{membership ? t("{plan} membership", { plan: t(membership) }) : t("Free · choose a membership for monthly credits")}</span>
      </button>
      <div className="ph-tiles">
        {LIB_KINDS.filter((k) => k.id !== "all").map((k) => (
          <button key={k.id} type="button" className="ph-tile" onClick={() => onGo("library", k.id)} data-testid={`profile-home-${k.id}`}>
            <k.icon className="h-5 w-5" aria-hidden="true" />
            <span className="ph-tile__n">{counts ? fmt(counts[k.id]) : "…"}</span>
            <span className="ph-tile__l">{t(k.label)}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function Credits({ membership, balance }: { membership: string | null; balance: number | null }) {
  const t = useT();
  return (
    <>
      <div className="ph-balance" data-testid="profile-deposit">
        <span className="ph-balance__label">{t("Available now")}</span>
        <span className="ph-balance__num">{fmt(balance)}</span>
        <span className="ph-balance__sub">{membership ? t("{plan} membership", { plan: t(membership) }) : t("Free")}</span>
      </div>
      <Card title={t("Your spending")} testId="profile-spending">
        <SpendingPanel />
      </Card>
      <Card title={t("Memberships")} icon={Sparkles}>
        <PurseShop />
      </Card>
      <Card title={t("Prices")} testId="profile-prices">
        <PriceList />
      </Card>
      <Card title={t("Purchases and refunds")} testId="profile-purse-account">
        <PaypalAccountPanel />
        <WhopMembershipPanel />
      </Card>
      <Card title={t("Credit history")}>
        <TransactionsPanel />
      </Card>
    </>
  );
}

/* ---------------------------------------------------------------- */
/*  THE LIBRARY — by what each thing IS.                             */
/* ---------------------------------------------------------------- */

type LibKind = "all" | "chats" | "songs" | "books" | "trees" | "saved";
const LIB_KINDS: { id: LibKind; label: string; icon: LucideIcon }[] = [
  { id: "all", label: "All", icon: LibraryBig },
  { id: "chats", label: "Conversations", icon: MessageCircle },
  { id: "songs", label: "Songs", icon: Music2 },
  { id: "books", label: "Books", icon: BookOpen },
  { id: "trees", label: "Learning trees", icon: GitBranch },
  { id: "saved", label: "Saved replies", icon: Sparkles },
];

type LibData = { chats: ShelfSummary[]; trees: ShelfSummary[]; music: MusicJob[]; entries: LibraryEntry[]; jobs: ProcessJob[] };

async function readLibrary(): Promise<LibData> {
  const json = async <T,>(url: string, fallback: T): Promise<T> => {
    try {
      const r = await fetch(url, { cache: "no-store" });
      return r.ok ? ((await r.json()) as T) : fallback;
    } catch {
      return fallback;
    }
  };
  const [chats, trees, music, lib, proc] = await Promise.all([
    listShelf("chats").catch(() => [] as ShelfSummary[]),
    listShelf("trees").catch(() => [] as ShelfSummary[]),
    json<{ jobs?: MusicJob[] }>("/api/music/shelf", {}),
    json<{ entries?: LibraryEntry[] }>("/api/library", {}),
    json<{ jobs?: ProcessJob[] }>("/api/processes", {}),
  ]);
  return { chats, trees, music: music.jobs ?? [], entries: lib.entries ?? [], jobs: proc.jobs ?? [] };
}

const unfinished = (j: ProcessJob) => !["done", "completed", "cancelled"].includes(j.status);
const kindOfJob = (j: ProcessJob): LibKind => (/book|dream/i.test(j.kind) ? "books" : /music|song/i.test(j.kind) ? "songs" : "saved");

/* a book written in the Book Mirror is kept as that Mirror's conversation: it belongs with the Books, not the Conversations */
const isBookChat = (c: ShelfSummary) => c.scope === "book";

/** a kept volume's pages as the Book's own pages (chapter line, then its paragraphs) */
function volumePages(content: unknown): string[] {
  const pages = content && typeof content === "object" && Array.isArray((content as { pages?: unknown }).pages) ? ((content as { pages: unknown[] }).pages) : [];
  return pages
    .map((p) => {
      if (!p || typeof p !== "object") return "";
      const r = p as { chapter?: unknown; paragraphs?: unknown; text?: unknown };
      const paras = Array.isArray(r.paragraphs) ? r.paragraphs.filter((x): x is string => typeof x === "string") : typeof r.text === "string" ? [r.text] : [];
      return [typeof r.chapter === "string" ? r.chapter : "", ...paras].filter(Boolean).join("\n\n");
    })
    .filter((x) => x.trim());
}

/** open a book straight into the Book's own pages, full screen */
function openBook(detail: { id: string } | { title: string; pages: string[] }) {
  useMirror.getState().closeProfilePage();
  window.dispatchEvent(new CustomEvent("rm-open-book", { detail }));
}

function countsOf(d: LibData): Record<LibKind, number> {
  const books = d.entries.filter((e) => BOOK_SECTORS.has(e.sector)).length + d.chats.filter(isBookChat).length;
  const songs = d.music.reduce((n, j) => n + j.tracks.filter((x) => x.status === "ready").length, 0);
  const c = { chats: d.chats.filter((x) => !isBookChat(x)).length, songs, books, trees: d.trees.length, saved: d.entries.filter((e) => !BOOK_SECTORS.has(e.sector)).length };
  return { all: c.chats + c.songs + c.books + c.trees + c.saved, ...c };
}

function useLibraryCounts(): Record<LibKind, number> | null {
  const [c, setC] = useState<Record<LibKind, number> | null>(null);
  useEffect(() => {
    let alive = true;
    void readLibrary().then((d) => alive && setC(countsOf(d)));
    return () => {
      alive = false;
    };
  }, []);
  return c;
}

function Library({ kind, onKind }: { kind: LibKind; onKind: (k: LibKind) => void }) {
  const t = useT();
  const [data, setData] = useState<LibData | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [resuming, setResuming] = useState<string | null>(null);
  const load = useCallback(async () => setData(await readLibrary()), []);
  useEffect(() => {
    void load();
  }, [load]);

  const resume = async (id: string) => {
    setResuming(id);
    try {
      await fetch("/api/processes/resume", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) });
      await load();
    } finally {
      setResuming(null);
    }
  };

  if (!data) return <p className="ph-muted">{t("Reading…")}</p>;
  const counts = countsOf(data);
  const show = (k: LibKind) => kind === "all" || kind === k;
  const making = data.jobs.filter(unfinished);
  const songsReady: PlayTrack[] = data.music.flatMap((j) =>
    j.tracks
      .filter((x) => x.status === "ready" && x.audioUrl)
      .sort((a, b) => a.index - b.index)
      .map((x) => ({ id: x.id, title: x.title || j.intention || t("Song"), url: x.audioUrl!, setId: j.id, setIndex: x.index, setSize: j.trackCount }))
  );
  const songsMaking = data.music.filter((j) => j.pendingCount > 0);
  const books = data.entries.filter((e) => BOOK_SECTORS.has(e.sector));
  const saved = data.entries.filter((e) => !BOOK_SECTORS.has(e.sector));
  const nothing = counts.all === 0 && making.length === 0 && songsMaking.length === 0;

  const openWholeLibrary = () => {
    useMirror.getState().closeProfilePage();
    useMirror.getState().openLibrary();
  };
  const continueChat = (id: string) => {
    useMirror.getState().closeProfilePage();
    window.dispatchEvent(new CustomEvent("rm-open-chat", { detail: id }));
  };

  const Making = ({ jobs }: { jobs: ProcessJob[] }) =>
    jobs.length ? (
      <>
        {jobs.map((j) => (
          <li key={j.id} className="ph-row" data-making="true">
            <LoaderCircle className="h-4 w-4 animate-spin ph-row__ico" aria-hidden="true" />
            <span className="ph-row__main">
              <span className="ph-row__title">{j.title}</span>
              <span className="ph-row__sub">
                {j.error || j.status === "failed" || j.status === "paused" ? t("Paused") : t("Making…")} · {Math.round(j.progress)}%
              </span>
            </span>
            {(j.error || j.status === "failed" || j.status === "paused") && (
              <button type="button" className="ph-mini" onClick={() => void resume(j.id)} disabled={resuming === j.id}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {t("Resume")}
              </button>
            )}
          </li>
        ))}
      </>
    ) : null;

  return (
    <>
      <div className="ph-chips" role="tablist" aria-label={t("Library")}>
        {LIB_KINDS.map((k) => (
          <button key={k.id} type="button" role="tab" aria-selected={kind === k.id} className="ph-chip" onClick={() => onKind(k.id)} data-testid={`library-kind-${k.id}`}>
            <k.icon className="h-3.5 w-3.5" aria-hidden="true" />
            {t(k.label)}
            <em>{fmt(counts[k.id])}</em>
          </button>
        ))}
      </div>

      {nothing && <p className="ph-muted">{t("Your library is empty for now. What you make and keep in any room arrives here.")}</p>}

      {show("chats") && (counts.chats > 0 || kind === "chats") && (
        <LibSection title={t("Conversations")} icon={MessageCircle} empty={counts.chats === 0 ? t("Your conversations with the Mirror are kept here.") : null}>
          {data.chats.filter((c) => !isBookChat(c)).map((c) => (
            <ShelfRow
              key={c.id}
              kind="chats"
              item={c}
              open={openId === c.id}
              onToggle={() => setOpenId(openId === c.id ? null : c.id)}
              onContinue={() => continueChat(c.id)}
              onRemoved={load}
            />
          ))}
        </LibSection>
      )}

      {show("songs") && (counts.songs > 0 || songsMaking.length > 0 || kind === "songs") && (
        <LibSection title={t("Songs")} icon={Music2} empty={counts.songs === 0 && songsMaking.length === 0 ? t("Songs you make in the Aether are kept here.") : null}>
          {songsMaking.map((j) => (
            <li key={j.id} className="ph-row" data-making="true">
              <LoaderCircle className="h-4 w-4 animate-spin ph-row__ico" aria-hidden="true" />
              <span className="ph-row__main">
                <span className="ph-row__title">{j.intention || t("A set of songs")}</span>
                <span className="ph-row__sub">{t("Making… {ready} of {n} ready", { ready: j.readyCount, n: j.trackCount })}</span>
              </span>
            </li>
          ))}
          {songsReady.map((tr) => (
            <li key={tr.id} className="ph-row">
              <button type="button" className="ph-mini ph-mini--round" onClick={() => useMusicPlayer.getState().play(tr, songsReady)} aria-label={t("Play {name}", { name: tr.title })}>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="ph-row__main">
                <span className="ph-row__title">{tr.title}</span>
              </span>
              <button type="button" className="ph-mini ph-mini--round" onClick={() => void downloadTrack(tr)} aria-label={t("Download {name}", { name: tr.title })}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </LibSection>
      )}

      {show("books") && (counts.books > 0 || kind === "books" || making.some((j) => kindOfJob(j) === "books")) && (
        <LibSection title={t("Books")} icon={BookOpen} empty={counts.books === 0 && !making.some((j) => kindOfJob(j) === "books") ? t("Books you write with the Mirror are kept here.") : null}>
          <Making jobs={making.filter((j) => kindOfJob(j) === "books")} />
          {data.chats.filter(isBookChat).map((c) => (
            <BookRow key={c.id} title={c.title || t("Untitled")} sub={when(c.updatedAt)} onOpen={() => openBook({ id: c.id })} />
          ))}
          {books.map((e) => {
            const pages = volumePages(e.content);
            return <BookRow key={e.id} title={e.title} sub={`${t("Book")} · ${when(e.createdAt)}`} onOpen={() => (pages.length ? openBook({ title: e.title, pages }) : openWholeLibrary())} />;
          })}
        </LibSection>
      )}

      {show("trees") && (counts.trees > 0 || kind === "trees") && (
        <LibSection title={t("Learning trees")} icon={GitBranch} empty={counts.trees === 0 ? t("Trees you grow from an answer are kept here.") : null}>
          {data.trees.map((c) => (
            <ShelfRow key={c.id} kind="trees" item={c} open={openId === c.id} onToggle={() => setOpenId(openId === c.id ? null : c.id)} onRemoved={load} />
          ))}
        </LibSection>
      )}

      {show("saved") && (counts.saved > 0 || kind === "saved" || making.some((j) => kindOfJob(j) !== "books")) && (
        <LibSection title={t("Saved replies")} icon={Sparkles} empty={counts.saved === 0 && !making.some((j) => kindOfJob(j) !== "books") ? t("Replies you keep from any room are kept here.") : null}>
          <Making jobs={making.filter((j) => kindOfJob(j) !== "books")} />
          {saved.map((e) => (
            <EntryRow key={e.id} entry={e} onOpen={openWholeLibrary} />
          ))}
        </LibSection>
      )}
    </>
  );
}

function LibSection({ title, icon: Icon, empty, children }: { title: string; icon: LucideIcon; empty: string | null; children: ReactNode }) {
  return (
    <section className="ph-card ph-lib">
      <h2 className="ph-card__title">
        <Icon className="h-4 w-4" aria-hidden="true" />
        {title}
      </h2>
      {empty ? <p className="ph-muted">{empty}</p> : <ul className="ph-list">{children}</ul>}
    </section>
  );
}

function BookRow({ title, sub, onOpen }: { title: string; sub: string; onOpen: () => void }) {
  const t = useT();
  return (
    <li className="ph-row">
      <BookOpen className="h-4 w-4 ph-row__ico" aria-hidden="true" />
      <button type="button" className="ph-row__main ph-row__btn" onClick={onOpen} aria-label={t("Open {name}", { name: title })}>
        <span className="ph-row__title">{title}</span>
        <span className="ph-row__sub">{sub}</span>
      </button>
    </li>
  );
}

function EntryRow({ entry, onOpen }: { entry: LibraryEntry; onOpen: () => void }) {
  const t = useT();
  return (
    <li className="ph-row">
      <button type="button" className="ph-row__main ph-row__btn" onClick={onOpen}>
        <span className="ph-row__title">{entry.title}</span>
        <span className="ph-row__sub">
          {t(SECTOR_LABEL[entry.sector] ?? entry.sector)} · {when(entry.createdAt)}
        </span>
      </button>
    </li>
  );
}

type Turn = { role: "you" | "mirror"; text: string; at?: number };
type Node = { id: string; parent: string | null; title: string; answer?: string };

function ShelfRow({ kind, item, open, onToggle, onContinue, onRemoved }: { kind: "chats" | "trees"; item: ShelfSummary; open: boolean; onToggle: () => void; onContinue?: () => void; onRemoved: () => void }) {
  const t = useT();
  const [body, setBody] = useState<Turn[] | Node[] | null>(null);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!open || body) return;
    void getShelf<Turn[] | Node[]>(kind, item.id).then((x) => setBody(Array.isArray(x?.payload) ? x!.payload : []));
  }, [open, body, kind, item.id]);
  const remove = async () => {
    await removeShelf(kind, item.id);
    onRemoved();
  };
  return (
    <li className="ph-row ph-row--col" data-open={open || undefined}>
      <div className="ph-row__head">
        <button type="button" className="ph-row__main ph-row__btn" onClick={onToggle} aria-expanded={open}>
          <span className="ph-row__title">{item.title || t("Untitled")}</span>
          <span className="ph-row__sub">{when(item.updatedAt)}</span>
        </button>
        {confirm ? (
          <button type="button" className="ph-mini ph-mini--danger" onClick={() => void remove()}>
            {t("Delete")}
          </button>
        ) : (
          <button type="button" className="ph-mini ph-mini--round" onClick={() => setConfirm(true)} aria-label={t("Delete")}>
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
      {open && (
        <div className="ph-read nice-scroll">
          {body === null ? (
            <p className="ph-muted">{t("Reading…")}</p>
          ) : kind === "chats" ? (
            <>
              {(body as Turn[]).slice(-12).map((x, i) => (
                <p key={i} className="ph-turn" data-role={x.role}>
                  <b>{x.role === "you" ? t("You") : t("The Mirror")}</b> {x.text}
                </p>
              ))}
              {onContinue && (
                <button type="button" className="ph-btn ph-btn--glow" onClick={onContinue}>
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  {t("Continue this conversation")}
                </button>
              )}
            </>
          ) : (
            <TreeOutline nodes={body as Node[]} />
          )}
        </div>
      )}
    </li>
  );
}

function TreeOutline({ nodes }: { nodes: Node[] }) {
  const kids = (id: string | null) => nodes.filter((n) => n.parent === id);
  const draw = (id: string | null, depth: number): ReactNode =>
    kids(id).map((n) => (
      <li key={n.id} style={{ marginInlineStart: depth ? 14 : 0 }}>
        <p className="ph-node__t">{n.title}</p>
        {n.answer && <p className="ph-node__a">{n.answer}</p>}
        {kids(n.id).length > 0 && <ul className="ph-tree">{draw(n.id, depth + 1)}</ul>}
      </li>
    ));
  return <ul className="ph-tree">{draw(null, 0)}</ul>;
}

/* ---------------------------------------------------------------- */

function SettingsPanel() {
  const t = useT();
  const voice = useMirror((s) => s.voice);
  const setVoice = useMirror((s) => s.setVoice);
  const pace = useMirror((s) => s.pace);
  const setPace = useMirror((s) => s.setPace);
  const lite = usePerfMode((s) => s.lite);
  const [hearing, setHearing] = useState<VoiceId | null>(null);
  const sampleRef = useRef<HTMLAudioElement | null>(null);
  const hear = async (id: VoiceId) => {
    sampleRef.current?.pause();
    setHearing(id);
    try {
      const el = new Audio(`/api/tts/preview?voice=${id}`);
      sampleRef.current = el;
      el.addEventListener("ended", () => setHearing(null));
      el.addEventListener("error", () => setHearing(null));
      await el.play();
    } catch {
      setHearing(null);
    }
  };
  useEffect(() => () => sampleRef.current?.pause(), []);
  return (
    <>
      <Card title={t("Appearance")}>
        <p className="ph-muted">{t("The language is chosen in the app's settings, beside the Orb.")}</p>
        <Row label={t("Appearance")}>
          <AppearanceSelect testId="profile-appearance" />
        </Row>
        <Row label={t("Living visuals")} hint={t("Light keeps phones cool; Full shows every motion.")}>
          <Toggle on={!lite} labels={[t("Light"), t("Full")]} onChange={(full) => setVisualsChoice(full ? "full" : "light")} testId="profile-visuals" />
        </Row>
      </Card>
      <Card title={t("The Mirror's voice")} icon={Volume2}>
        <p className="ph-muted">{t("The voice you choose speaks the Mirror's replies aloud and answers your live calls, in every category. Books keep their own reader.")}</p>
        <div className="ph-voices" role="radiogroup" aria-label={t("Voice")}>
          {VOICES.filter((v) => !BOOK_VOICES.includes(v.id)).map((v) => (
            <div key={v.id} className="ph-voice" role="radio" aria-checked={voice === v.id} tabIndex={0} onClick={() => setVoice(v.id as VoiceId)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setVoice(v.id as VoiceId)} data-testid={`voice-${v.id}`}>
              <span className="ph-voice__words">
                <span className="ph-voice__name">
                  {v.name}
                  {voice === v.id && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                </span>
                <span className="ph-voice__char">{t(v.character)}</span>
              </span>
              <button
                type="button"
                className="ph-mini ph-mini--round"
                onClick={(e) => {
                  e.stopPropagation();
                  void hear(v.id as VoiceId);
                }}
                aria-label={t("Hear {name}", { name: v.name })}
              >
                {hearing === v.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
            </div>
          ))}
        </div>
        <Row label={t("Speaking pace")} hint={`${pace.toFixed(2)}×`}>
          <Slider value={[pace]} min={0.7} max={1.3} step={0.05} onValueChange={(v) => setPace(v[0] ?? pace)} aria-label={t("Speaking pace")} className="w-48" />
        </Row>
      </Card>
    </>
  );
}

/* ACCOUNT — how you sign in, leaving, deleting; and, for those who build, the developer keys (folded away) */
function Account({ summary }: { summary: Summary | null }) {
  const t = useT();
  const [dev, setDev] = useState(false);
  return (
    <>
      <Security />
      <ConnectedAccounts />
      <section className="ph-card">
        <button type="button" className="ph-fold" onClick={() => setDev((d) => !d)} aria-expanded={dev} data-testid="profile-developer-fold">
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          <span>{t("For developers")}</span>
          <em>{dev ? "−" : "+"}</em>
        </button>
        {dev && <Developer summary={summary} />}
      </section>
    </>
  );
}

function Security() {
  const t = useT();
  const me = useMirror((s) => s.me);
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [verifyNote, setVerifyNote] = useState<string | null>(null);
  const isGoogle = me?.provider === "google";

  const changePw = async () => {
    setBusy(true);
    setNote(null);
    try {
      const r = await fetch("/api/account/password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ currentPassword: cur, newPassword: next }) });
      const d = (await r.json().catch(() => null)) as { message?: string; error?: string } | null;
      setNote(d?.message ?? d?.error ?? (r.ok ? t("Saved.") : t("Something went wrong. Please try again.")));
      if (r.ok) {
        setCur("");
        setNext("");
      }
    } catch {
      setNote(t("Something went wrong. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    try {
      const r = await fetch("/api/auth/verify/resend", { method: "POST" });
      const d = (await r.json().catch(() => null)) as { message?: string; error?: string } | null;
      setVerifyNote(d?.message ?? d?.error ?? null);
    } catch {
      setVerifyNote(t("Something went wrong. Please try again."));
    }
  };

  return (
    <>
      <Card title={t("Sign-in")}>
        <Row label={t("Email")} hint={me?.email?.endsWith(".invalid") ? t("Not set — signed in with Whop") : me?.email}>
          {me?.emailVerified ? (
            <span className="ph-tag ph-tag--ok">
              <Check className="h-3 w-3" aria-hidden="true" />
              {t("Verified")}
            </span>
          ) : (
            <button type="button" className="ph-mini" onClick={() => void resend()}>
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              {t("Send the verification letter")}
            </button>
          )}
        </Row>
        {verifyNote && <p className="ph-note">{verifyNote}</p>}
        <Row label={t("Method")} hint={isGoogle ? t("Google") : t("Email and password")}>
          <span />
        </Row>
      </Card>
      {!isGoogle && (
        <Card title={t("Change password")}>
          <form
            className="ph-form"
            onSubmit={(e) => {
              e.preventDefault();
              void changePw();
            }}
          >
            <label>
              <span>{t("Current password")}</span>
              <input type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />
            </label>
            <label>
              <span>{t("New password")}</span>
              <input type="password" autoComplete="new-password" minLength={8} value={next} onChange={(e) => setNext(e.target.value)} />
            </label>
            <button type="submit" className="ph-btn ph-btn--glow" disabled={busy || !cur || next.length < 8}>
              {busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
              {t("Save the new password")}
            </button>
            {note && <p className="ph-note">{note}</p>}
          </form>
        </Card>
      )}
      <Card title={t("Leave this device")}>
        <p className="ph-muted">{t("Signing out closes your session on every device.")}</p>
        <button type="button" className="ph-btn" onClick={() => void useMirror.getState().signOut()}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          {t("Sign out")}
        </button>
      </Card>
      <DeleteAccount />
    </>
  );
}

/* DELETE MY ACCOUNT (founder, 2026-12-13; Apple 5.1.1(v), Google Play): the visitor can delete their account from right here.
   Their name, email, sign-in, conversations, trees, songs, works and memory are removed; payment and credit records stay only
   as anonymous accounting entries. Remaining credits are lost. An active membership must be cancelled first. */
function DeleteAccount() {
  const t = useT();
  const [step, setStep] = useState<"idle" | "confirm" | "busy" | "done">("idle");
  const [word, setWord] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const go = async () => {
    setStep("busy");
    setNote(null);
    try {
      const r = await fetch("/api/account/delete", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirm: "DELETE" }) });
      const d = (await r.json().catch(() => ({}))) as { error?: string; code?: string };
      if (r.ok) {
        setStep("done");
        try {
          for (const k of Object.keys(window.localStorage)) if (k.startsWith("rm.") || k.startsWith("mirror")) window.localStorage.removeItem(k);
        } catch {
          /* the device keeps nothing more of ours to clear */
        }
        window.setTimeout(() => window.location.assign("/"), 2200);
        return;
      }
      setNote(d.code === "membership_active" ? t("Please cancel your membership first, then delete the account.") : t("The account could not be deleted just now. Please try again, or write to us."));
      setStep("confirm");
    } catch {
      setNote(t("The account could not be deleted just now. Please try again, or write to us."));
      setStep("confirm");
    }
  };
  return (
    <Card title={t("Delete my account")} testId="profile-delete">
      {step === "done" ? (
        <p className="ph-muted">{t("Your account was deleted. Thank you for the time you spent with the Mirror.")}</p>
      ) : (
        <>
          <p className="ph-muted">
            {t("This removes your name, email, sign-in, conversations, trees, songs, works and memory. Payment and credit records are kept only as anonymous accounting entries, as the law requires. Remaining credits are lost. This cannot be undone.")}
          </p>
          {step === "idle" ? (
            <button type="button" className="ph-btn ph-btn--danger" onClick={() => setStep("confirm")} data-testid="profile-delete-start">
              {t("Delete my account")}
            </button>
          ) : (
            <form
              className="ph-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (word.trim().toUpperCase() === "DELETE") void go();
              }}
            >
              <label>
                <span>{t("Type DELETE to confirm")}</span>
                <input value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" data-testid="profile-delete-word" />
              </label>
              <button type="submit" className="ph-btn ph-btn--danger" disabled={step === "busy" || word.trim().toUpperCase() !== "DELETE"} data-testid="profile-delete-confirm">
                {step === "busy" ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                {t("Delete my account forever")}
              </button>
              {note && <p className="ph-note">{note}</p>}
            </form>
          )}
        </>
      )}
    </Card>
  );
}

function Developer({ summary }: { summary: Summary | null }) {
  const t = useT();
  const [keys, setKeys] = useState<KeyRow[] | null>(null);
  const [name, setName] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [revoke, setRevoke] = useState<{ id: string; pw: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/account/keys", { cache: "no-store" });
      const d = (await r.json().catch(() => null)) as { keys?: KeyRow[] } | null;
      setKeys(d?.keys ?? []);
    } catch {
      setKeys([]);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setNote(null);
    const r = await fetch("/api/account/keys", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: name.trim() || "Vessel" }) });
    const d = (await r.json().catch(() => null)) as { secret?: string; error?: string } | null;
    if (r.ok && d?.secret) {
      setSecret(d.secret);
      setName("");
      void load();
    } else setNote(d?.error ?? t("The key could not be made."));
  };

  const doRevoke = async () => {
    if (!revoke) return;
    const r = await fetch("/api/account/keys", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: revoke.id, password: revoke.pw }) });
    const d = (await r.json().catch(() => null)) as { error?: string } | null;
    if (r.ok) {
      setRevoke(null);
      void load();
    } else setNote(d?.error ?? t("The key could not be revoked."));
  };

  const live = (keys ?? []).filter((k) => !k.revokedAt);
  return (
    <>
      <p className="ph-muted">{t("Keys for calling the Mirror from your own apps. Each call uses your credits.")}</p>
      {summary && summary.plan.apiAccess === false && <p className="ph-note">{t("Your membership does not include API access yet.")}</p>}
      <Card title={t("Your keys")} icon={KeyRound}>
        {keys === null ? (
          <p className="ph-muted">{t("Reading…")}</p>
        ) : live.length === 0 ? (
          <p className="ph-muted">{t("No keys yet.")}</p>
        ) : (
          <ul className="ph-list">
            {live.map((k) => (
              <li key={k.id} className="ph-row">
                <span className="ph-row__main">
                  <span className="ph-row__title">{k.name}</span>
                  <span className="ph-row__sub">
                    {k.prefix}… · {t("made")} {when(k.createdAt)}
                    {k.lastUsedAt ? ` · ${t("last used")} ${when(k.lastUsedAt)}` : ""}
                  </span>
                </span>
                {revoke?.id === k.id ? (
                  <span className="ph-revoke">
                    <input type="password" placeholder={t("Your password")} value={revoke.pw} onChange={(e) => setRevoke({ id: k.id, pw: e.target.value })} aria-label={t("Your password")} />
                    <button type="button" className="ph-mini ph-mini--danger" onClick={() => void doRevoke()}>
                      {t("Revoke")}
                    </button>
                  </span>
                ) : (
                  <button type="button" className="ph-mini" onClick={() => setRevoke({ id: k.id, pw: "" })} aria-label={t("Revoke")}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="ph-inline">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("Key name")} aria-label={t("Key name")} maxLength={40} />
          <button type="button" className="ph-btn ph-btn--glow" onClick={() => void create()}>
            {t("Make a key")}
          </button>
        </div>
        {secret && (
          <div className="ph-secret">
            <p>{t("Copy it now — it will not be shown again.")}</p>
            <code>{secret}</code>
            <button
              type="button"
              className="ph-mini"
              onClick={() => {
                void navigator.clipboard?.writeText(secret);
                setCopied(true);
              }}
            >
              {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              {copied ? t("Copied") : t("Copy")}
            </button>
          </div>
        )}
        {note && <p className="ph-note">{note}</p>}
      </Card>
    </>
  );
}

/* THE FOUNDER'S CONSOLE — only rendered for a founder session (Google), and every panel's server door checks again */
const FOUNDER_TABS = [
  { id: "growth", label: "Visitors & sign-ups" },
  { id: "improve", label: "What to improve" },
  { id: "overview", label: "Overview" },
  { id: "payments", label: "Payments & refunds" },
  { id: "marketing", label: "Marketing" },
  { id: "pricing", label: "Pricing · 2× real cost" },
  { id: "members", label: "Members & prices" },
  { id: "performance", label: "Performance" },
  { id: "fuel", label: "Fuel" },
] as const;

function Founder() {
  const t = useT();
  const [tab, setTab] = useState<(typeof FOUNDER_TABS)[number]["id"]>("growth");
  return (
    <div data-testid="profilepage-admin">
      <Heading title={t("Founder")} line={t("The whole house at a glance: income, purchases, refunds, memberships, prices and health.")} />
      <div className="ph-seg" role="tablist" aria-label={t("Founder")}>
        {FOUNDER_TABS.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} className="ph-seg__btn" onClick={() => setTab(x.id)} data-testid={`founder-tab-${x.id}`}>
            {t(x.label)}
          </button>
        ))}
      </div>
      <div className="ph-founder">
        {tab === "growth" && <FounderGrowth />}
        {tab === "improve" && <FounderInsights />}
        {tab === "overview" && (
          <>
            <FounderOverview />
            <Card title={t("The last thirty days")}>
              <EconomyCharts />
            </Card>
          </>
        )}
        {tab === "payments" && (
          <>
            <FounderPaypal />
            <FounderPaymentsMonitor />
            <FounderReconciliation />
          </>
        )}
        {tab === "pricing" && <FounderPricing suggested={SUGGESTED_PRICES} />}
        {tab === "members" && <AdminConsole part="economy" />}
        {tab === "marketing" && <FounderMarketing />}
        {tab === "performance" && <FounderPerformance />}
        {tab === "fuel" && <FuelEnginePanel />}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- */

function Heading({ title, line }: { title: string; line: string }) {
  return (
    <div className="ph-h">
      <h1>{title}</h1>
      <p>{line}</p>
    </div>
  );
}

function Card({ title, icon: Icon, children, testId }: { title: string; icon?: LucideIcon; children: ReactNode; testId?: string }) {
  return (
    <section className="ph-card" data-testid={testId}>
      <h2 className="ph-card__title">
        {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="ph-setrow">
      <span className="ph-setrow__words">
        <span className="ph-setrow__label">{label}</span>
        {hint && <span className="ph-setrow__hint">{hint}</span>}
      </span>
      {children}
    </div>
  );
}

function Toggle({ on, labels, onChange, testId }: { on: boolean; labels: [string, string]; onChange: (v: boolean) => void; testId?: string }) {
  return (
    <div className="ph-toggle" role="group" data-testid={testId}>
      <button type="button" aria-pressed={!on} onClick={() => onChange(false)}>
        {labels[0]}
      </button>
      <button type="button" aria-pressed={on} onClick={() => onChange(true)}>
        {labels[1]}
      </button>
    </div>
  );
}

export default ProfilePage;

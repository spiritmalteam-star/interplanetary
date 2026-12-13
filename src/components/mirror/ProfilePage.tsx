"use client";

/* ------------------------------------------------------------------ */
/*  THE PROFILE — rebuilt from nothing: one clean, professional hall.  */
/*                                                                     */
/*  Seven places, always in the same order:                            */
/*    Overview · Credits & membership · Library & work · Settings ·    */
/*    Security · Developer · Founder (the founder alone, Google only)  */
/*  Desktop: a slim rail on the left, the page on the right (the ONLY  */
/*  scrolling container). Phone: the same places as a sliding strip    */
/*  under the header. Every panel is a module-level component with     */
/*  stable props, so typing never remounts a field.                    */
/*                                                                     */
/*  Data comes from the house's own doors, unchanged:                  */
/*    /api/account/summary · /api/library · /api/processes ·           */
/*    /api/account/keys · /api/account/password · /api/auth/verify/... */
/*  and the purse from the store (refreshWallet). Purchases live in    */
/*  the PayPal panels; the founder's console reuses the founder        */
/*  panels (overview, payments, reconciliation, performance, economy,  */
/*  fuel). Nothing here touches the ledger directly.                   */
/* ------------------------------------------------------------------ */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Check,
  Copy,
  Crown,
  Dna,
  KeyRound,
  LibraryBig,
  LoaderCircle,
  LogIn,
  LogOut,
  Mail,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { VOICES, useT, type VoiceId } from "@/lib/i18n";
import { useMirror } from "@/lib/mirror-store";
import { LanguageButton } from "@/components/mirror/LanguageButton";
import { AppearanceSelect } from "@/components/mirror/AppearanceSelect";
import { bootSound, setSoundEnabled } from "@/lib/mirror/glass-audio";
import { setVisualsChoice, usePerfMode } from "@/lib/perf-mode";
import { Slider } from "@/components/ui/slider";
import { PaypalAccountPanel } from "./PaypalAccountPanel";
import { PurseShop } from "./purse/PurseShop";
import { useProfileNav } from "@/lib/mirror/profile-nav";
import { TransactionsPanel } from "./wallet/TransactionsPanel";
import { AdminConsole } from "./AdminConsole";
import { FuelEnginePanel } from "./FuelEnginePanel";
import { FounderOverview } from "./admin/FounderOverview";
import { FounderPaypal } from "./admin/FounderPaypal";
import { FounderReconciliation } from "./admin/FounderReconciliation";
import { FounderPerformance } from "./admin/FounderPerformance";
import { EconomyCharts } from "./admin/EconomyCharts";
import { FounderPricing } from "./admin/FounderPricing";
import { SUGGESTED_PRICES } from "@/lib/suggested-prices";

type SectionId = "overview" | "credits" | "library" | "settings" | "security" | "developer" | "founder";

const SECTIONS: { id: SectionId; label: string; icon: LucideIcon; founder?: boolean }[] = [
  { id: "overview", label: "Overview", icon: Dna },
  { id: "credits", label: "Credits & membership", icon: Wallet },
  { id: "library", label: "Library & work", icon: LibraryBig },
  { id: "settings", label: "Settings", icon: Settings2 },
  { id: "security", label: "Security", icon: ShieldCheck },
  { id: "developer", label: "Developer", icon: KeyRound },
  { id: "founder", label: "Founder", icon: Crown, founder: true },
];

interface Summary {
  plan: { id?: string; label: string; monthlyCredits: number; apiAccess?: boolean };
  credits: { balance: number | null };
  usage: { events30d: number; credits30d: number; byOperation?: { operation: string; count: number; credits: number }[] };
  libraryCount: number;
}

interface LibraryEntry {
  id: string;
  sector: string;
  title: string;
  excerpt: string;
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

interface KeyRow {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

const SECTOR_LABEL: Record<string, string> = {
  observatory: "Transmissions",
  manifest: "Manifesting",
  invent: "The Forge",
  dreambook: "Books",
  dreambook_archive: "Kept volumes",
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
  const [section, setSection] = useState<SectionId>("overview");
  const [summary, setSummary] = useState<Summary | null>(null);
  const mainRef = useRef<HTMLElement>(null);

  /* the purse is read fresh whenever the hall opens */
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
    if (section === "founder" && !founder) setSection("overview");
  }, [section, founder]);

  /* another part of the house may ask the profile to open at one place (the PayPal return asks for Credits) */
  const want = useProfileNav((s) => s.want);
  useEffect(() => {
    if (!open || !want) return;
    if (SECTIONS.some((s) => s.id === want)) setSection(want as SectionId);
    useProfileNav.getState().take();
  }, [open, want]);

  const go = useCallback((id: SectionId) => {
    setSection(id);
    mainRef.current?.scrollTo({ top: 0 });
  }, []);

  /* doors that open another room close this one first (the profile rests above the dialogs) */
  const openAuth = useCallback(
    (mode: "signin" | "register") => {
      close();
      useMirror.getState().openAuth(mode);
    },
    [close]
  );

  if (!open || typeof document === "undefined") return null;
  const places = SECTIONS.filter((s) => !s.founder || founder);
  const title = places.find((s) => s.id === section)?.label ?? "Overview";

  return createPortal(
    <div className="ph dark" data-testid="profile-page" role="dialog" aria-modal="true" aria-label={t("Your profile")}>
      <div className="ph-membrane" aria-hidden="true" />
      <header className="ph-head">
        <button type="button" className="ph-back" onClick={close} data-testid="profile-back" aria-label={t("Back")}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t("Back")}</span>
        </button>
        <span className="ph-head__title">{signedIn ? t(title) : t("Your profile")}</span>
        <span className="ph-head__balance" data-testid="profile-purse-balance" aria-label={t("Credits")}>
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          {fmt(wallet?.total ?? summary?.credits.balance)}
        </span>
      </header>

      {!signedIn ? (
        <Guest onAuth={openAuth} loading={meStatus !== "ready"} />
      ) : (
        <div className="ph-body">
          <nav className="ph-rail" aria-label={t("Profile sections")}>
            <Identity me={me!} summary={summary} founder={founder} />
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
            <button type="button" className="ph-signout" onClick={() => void useMirror.getState().signOut()} data-testid="profile-signout">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {t("Sign out")}
            </button>
          </nav>
          <main ref={mainRef} className="ph-main nice-scroll" aria-label={t(title)}>
            <div className="ph-page">
              {section === "overview" && <Overview summary={summary} onGo={go} />}
              {section === "credits" && <Credits summary={summary} />}
              {section === "library" && <Library />}
              {section === "settings" && <SettingsPanel />}
              {section === "security" && <Security />}
              {section === "developer" && <Developer summary={summary} />}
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

function Identity({ me, summary, founder }: { me: { email: string; name: string | null; image?: string | null; emailVerified?: boolean }; summary: Summary | null; founder: boolean }) {
  const t = useT();
  const name = me.name?.trim() || me.email.split("@")[0];
  const initials = name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <div className="ph-id" data-testid="profile-identity-card">
      <div className="ph-cell" data-testid="profile-avatar">
        {me.image ? <img src={me.image} alt="" referrerPolicy="no-referrer" /> : <span>{initials || "∞"}</span>}
      </div>
      <div className="ph-id__words">
        <p className="ph-id__name">{name}</p>
        <p className="ph-id__mail">{me.email}</p>
        <p className="ph-id__tags">
          <span className="ph-tag" data-testid="profile-plan-pill">{summary ? t(summary.plan.label) : "…"}</span>
          {me.emailVerified && <span className="ph-tag ph-tag--ok">{t("Verified")}</span>}
          {founder && <span className="ph-tag ph-tag--gold">{t("Founder")}</span>}
        </p>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- */

function Overview({ summary, onGo }: { summary: Summary | null; onGo: (s: SectionId) => void }) {
  const t = useT();
  const wallet = useMirror((s) => s.wallet);
  const ops = (summary?.usage.byOperation ?? []).slice().sort((a, b) => b.credits - a.credits).slice(0, 6);
  const top = Math.max(1, ...ops.map((o) => o.credits));
  return (
    <>
      <Heading title={t("Overview")} line={t("Everything that is yours, in one place.")} />
      <div className="ph-grid">
        <Stat label={t("Credits available")} value={fmt(wallet?.total ?? summary?.credits.balance)} accent onClick={() => onGo("credits")} testId="profile-purse" />
        <Stat label={t("Membership")} value={summary ? t(summary.plan.label) : "…"} onClick={() => onGo("credits")} />
        <Stat label={t("Credits used · 30 days")} value={fmt(summary?.usage.credits30d)} />
        <Stat label={t("Saved works")} value={fmt(summary?.libraryCount)} onClick={() => onGo("library")} />
      </div>
      {wallet && (
        <Card title={t("Where your credits come from")}>
          <dl className="ph-split">
            <div>
              <dt>{t("Monthly")}</dt>
              <dd>{fmt(wallet.freeCreditsRemaining)}</dd>
            </div>
            <div>
              <dt>{t("Purchased")}</dt>
              <dd>{fmt(wallet.paidCreditsRemaining)}</dd>
            </div>
            {wallet.depositCredits ? (
              <div>
                <dt>{t("Deposit")}</dt>
                <dd>{fmt(wallet.depositCredits)}</dd>
              </div>
            ) : null}
          </dl>
        </Card>
      )}
      <Card title={t("What you used most · 30 days")} icon={BarChart3}>
        {ops.length ? (
          <ul className="ph-bars">
            {ops.map((o) => (
              <li key={o.operation}>
                <span className="ph-bars__name">{o.operation.replace(/_/g, " ")}</span>
                <span className="ph-bars__track">
                  <span className="ph-bars__fill" style={{ width: `${(o.credits / top) * 100}%` }} />
                </span>
                <span className="ph-bars__num">{fmt(o.credits)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ph-muted">{summary ? t("Nothing used yet this month.") : t("Reading your usage…")}</p>
        )}
      </Card>
      <div className="ph-acts">
        <button type="button" className="ph-btn ph-btn--glow" onClick={() => onGo("credits")}>
          <Wallet className="h-4 w-4" aria-hidden="true" />
          {t("Add credits")}
        </button>
        <button type="button" className="ph-btn" onClick={() => onGo("library")}>
          <LibraryBig className="h-4 w-4" aria-hidden="true" />
          {t("Open my library")}
        </button>
        <button type="button" className="ph-btn" onClick={() => onGo("settings")}>
          <Settings2 className="h-4 w-4" aria-hidden="true" />
          {t("Settings")}
        </button>
      </div>
    </>
  );
}

function Credits({ summary }: { summary: Summary | null }) {
  const t = useT();
  const wallet = useMirror((s) => s.wallet);
  return (
    <>
      <Heading title={t("Credits & membership")} line={t("Your balance, your membership and every purchase — kept in order.")} />
      <div className="ph-balance" data-testid="profile-deposit">
        <span className="ph-balance__label">{t("Available now")}</span>
        <span className="ph-balance__num">{fmt(wallet?.total ?? summary?.credits.balance)}</span>
        <span className="ph-balance__sub">
          {summary ? `${t(summary.plan.label)} · ${fmt(summary.plan.monthlyCredits)} ${t("credits each month")}` : ""}
        </span>
      </div>
      <Card title={t("Buy credits · become a member")} icon={Sparkles}>
        <PurseShop />
      </Card>
      <Card title={t("Your purchases, refunds and subscriptions")} testId="profile-purse-account">
        <PaypalAccountPanel />
      </Card>
      <Card title={t("Credit movements")} icon={Activity}>
        <TransactionsPanel />
      </Card>
    </>
  );
}

function Library() {
  const t = useT();
  const [entries, setEntries] = useState<LibraryEntry[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [jobs, setJobs] = useState<ProcessJob[] | null>(null);
  const [resuming, setResuming] = useState<string | null>(null);

  const readJobs = useCallback(async () => {
    try {
      const r = await fetch("/api/processes", { cache: "no-store" });
      const d = (await r.json().catch(() => null)) as { jobs?: ProcessJob[] } | null;
      setJobs(d?.jobs ?? []);
    } catch {
      setJobs([]);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    fetch("/api/library", { cache: "no-store" })
      .then((r) => r.json().catch(() => null))
      .then((d: { entries?: LibraryEntry[]; counts?: Record<string, number> } | null) => {
        if (!alive) return;
        setEntries(d?.entries ?? []);
        setCounts(d?.counts ?? {});
      })
      .catch(() => alive && setEntries([]));
    void readJobs();
    return () => {
      alive = false;
    };
  }, [readJobs]);

  const resume = async (id: string) => {
    setResuming(id);
    try {
      await fetch("/api/processes/resume", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) });
      await readJobs();
    } finally {
      setResuming(null);
    }
  };

  const openLib = () => {
    useMirror.getState().closeProfilePage();
    useMirror.getState().openLibrary();
  };

  const active = (jobs ?? []).filter((j) => j.status !== "done" && j.status !== "completed").slice(0, 8);
  return (
    <>
      <Heading title={t("Library & work")} line={t("What you saved, and what is still being made.")} />
      <div className="ph-grid">
        {Object.entries(counts).length ? (
          Object.entries(counts).map(([k, n]) => <Stat key={k} label={t(SECTOR_LABEL[k] ?? k)} value={fmt(Number(n))} />)
        ) : (
          <Stat label={t("Saved works")} value={entries ? "0" : "…"} />
        )}
      </div>
      <Card title={t("Still being made")} icon={Activity}>
        {jobs === null ? (
          <p className="ph-muted">{t("Reading…")}</p>
        ) : active.length === 0 ? (
          <p className="ph-muted">{t("Nothing is waiting. Everything you began is finished.")}</p>
        ) : (
          <ul className="ph-list">
            {active.map((j) => (
              <li key={j.id} className="ph-row">
                <span className="ph-row__main">
                  <span className="ph-row__title">{j.title}</span>
                  <span className="ph-row__sub">
                    {j.error ? t("Paused") : j.stage || t("Working")} · {Math.round(j.progress)}%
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
          </ul>
        )}
      </Card>
      <Card title={t("Recently saved")} icon={LibraryBig}>
        {entries === null ? (
          <p className="ph-muted">{t("Reading…")}</p>
        ) : entries.length === 0 ? (
          <p className="ph-muted">{t("Your library is empty for now. What you keep from any room arrives here.")}</p>
        ) : (
          <ul className="ph-list">
            {entries.slice(0, 8).map((e) => (
              <li key={e.id} className="ph-row">
                <span className="ph-row__main">
                  <span className="ph-row__title">{e.title}</span>
                  <span className="ph-row__sub">
                    {t(SECTOR_LABEL[e.sector] ?? e.sector)} · {when(e.createdAt)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="ph-btn" onClick={openLib}>
          <LibraryBig className="h-4 w-4" aria-hidden="true" />
          {t("Open the whole library")}
        </button>
      </Card>
    </>
  );
}

function SettingsPanel() {
  const t = useT();
  const voice = useMirror((s) => s.voice);
  const setVoice = useMirror((s) => s.setVoice);
  const pace = useMirror((s) => s.pace);
  const setPace = useMirror((s) => s.setPace);
  const lite = usePerfMode((s) => s.lite);
  const [sound, setSound] = useState(true);
  useEffect(() => setSound(bootSound()), []);
  return (
    <>
      <Heading title={t("Settings")} line={t("How the Mirror looks, sounds and speaks to you. Saved on this device.")} />
      <Card title={t("Language and appearance")}>
        <Row label={t("Language")}>
          <LanguageButton testId="profile-language" />
        </Row>
        <Row label={t("Appearance")}>
          <AppearanceSelect testId="profile-appearance" />
        </Row>
        <Row label={t("Living visuals")} hint={t("Light keeps phones cool; Full shows every motion.")}>
          <Toggle on={!lite} labels={[t("Light"), t("Full")]} onChange={(full) => setVisualsChoice(full ? "full" : "light")} testId="profile-visuals" />
        </Row>
        <Row label={t("Sounds")}>
          <Toggle
            on={sound}
            labels={[t("Off"), t("On")]}
            onChange={(v) => {
              setSound(v);
              setSoundEnabled(v);
            }}
            testId="profile-sound"
          />
        </Row>
      </Card>
      <Card title={t("The Mirror's voice")}>
        <div className="ph-voices" role="radiogroup" aria-label={t("Voice")}>
          {VOICES.map((v) => (
            <button key={v.id} type="button" role="radio" aria-checked={voice === v.id} className="ph-voice" onClick={() => setVoice(v.id as VoiceId)}>
              <span className="ph-voice__name">{v.name}</span>
              <span className="ph-voice__char">{t(v.character)}</span>
            </button>
          ))}
        </div>
        <Row label={t("Speaking pace")} hint={`${pace.toFixed(2)}×`}>
          <Slider value={[pace]} min={0.7} max={1.3} step={0.05} onValueChange={(v) => setPace(v[0] ?? pace)} aria-label={t("Speaking pace")} className="w-48" />
        </Row>
      </Card>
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
      <Heading title={t("Security")} line={t("How you sign in, and how your account is protected.")} />
      <Card title={t("Sign-in")}>
        <Row label={t("Email")} hint={me?.email}>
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
      <Heading title={t("Developer")} line={t("Keys for calling the Mirror from your own apps. Each call uses your credits.")} />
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
  { id: "overview", label: "Overview" },
  { id: "payments", label: "Payments & refunds" },
  { id: "pricing", label: "Pricing · 2× real cost" },
  { id: "members", label: "Members & prices" },
  { id: "performance", label: "Performance" },
  { id: "fuel", label: "Fuel" },
] as const;

function Founder() {
  const t = useT();
  const [tab, setTab] = useState<(typeof FOUNDER_TABS)[number]["id"]>("overview");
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
            <FounderReconciliation />
          </>
        )}
        {tab === "pricing" && <FounderPricing suggested={SUGGESTED_PRICES} />}
        {tab === "members" && <AdminConsole part="economy" />}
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

function Stat({ label, value, accent, onClick, testId }: { label: string; value: string; accent?: boolean; onClick?: () => void; testId?: string }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} className="ph-stat" data-accent={accent || undefined} onClick={onClick} data-testid={testId}>
      <span className="ph-stat__label">{label}</span>
      <span className="ph-stat__value">{value}</span>
    </Tag>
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

"use client";

import { PaypalPlansPanel } from "./PaypalPlansPanel";
import { PaypalAccountPanel } from "./PaypalAccountPanel";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { isPageHidden, onPageVisible } from "@/lib/page-lifecycle";
import { SITE_URL } from "@/lib/site";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  BookMarked,
  Check,
  ChevronDown,
  CircleQuestionMark,
  Copy,
  CreditCard,
  Dna,
  FileDown,
  Gem,
  History,
  Info,
  KeyRound,
  LibraryBig,
  LoaderCircle,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  ScrollText,
  Settings2,
  Shield,
  Sparkles,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { VOICES, useT, type VoiceId } from "@/lib/i18n";
import { LanguageButton } from "@/components/mirror/LanguageButton";
import { useMirror } from "@/lib/mirror-store";
import { worldBg } from "@/lib/mirror/crystal-worlds";
import { ControlsShard, NAV_ART } from "./landing/CrystalChrome";
import { bootSound, setSoundEnabled, soundEnabled } from "@/lib/mirror/glass-audio";
import { DnaHelix, TrajectoryEvolution, useJourney } from "./DnaTimeline";
import { FuelEnginePanel } from "./FuelEnginePanel";
import { AdminConsole } from "./AdminConsole";
import { ExpansionMirrorPanel } from "./ExpansionMirror";
import {
  bindAgain,
  listDownloads,
  type DownloadEntry,
} from "@/lib/downloads-log";
import {
  listToolWorks,
  TOOL_WORK_LABELS,
  type ToolWork,
  type ToolWorkKind,
} from "@/lib/tool-history";
import { cn } from "@/lib/utils";
import { TransactionsPanel } from "./wallet/TransactionsPanel";
import { RealmLightToggle } from "./RealmLightToggle";
import {
  PageBody,
  SectionTitle,
  GroupLabel,
  Hairline,
  NavRow,
  SettingsRow,
  StatusPill,
  EmptyState,
  SummaryTile,
  ActivityRow,
  CreditStrip,
  type WorkStatus,
} from "./profile/kit";
import { Slider } from "@/components/ui/slider";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";

/* ------------------------------------------------------------------ */
/*  THE PROFILE ROOM — rebuilt to the founder's quiet law: one page,   */
/*  three honest groups of doors, no scrolled strip of chips.          */
/*                                                                     */
/*  Desktop: a slim rail on the left (Workspace · Account · ReflectMe  */
/*  and a separated sign-out), the content column on the right as the  */
/*  ONLY scrolling container. Mobile: the profile landing IS the menu  */
/*  — identity, the credit strip and the same three groups as vertical */
/*  rows — and every destination opens as its own full view with ONE   */
/*  back arrow. The old nine mystical doors are named plainly now:     */
/*  History, Ongoing work, Library, Credits & billing, Usage,          */
/*  Settings, Security, Developer API, About, Help, Privacy.           */
/*                                                                     */
/*  THE LAYERING LAW: every door that opens another room (the account  */
/*  chamber, the passage, the library) closes THIS room first — the    */
/*  profile page rests above the dialogs, so a door opened from here   */
/*  would otherwise swing open behind its own wall.                    */
/*                                                                     */
/*  THE HOUSE'S OWN SHAPE LAW: every room below is a plain render      */
/*  FUNCTION called in place (never an inner component) — the whole    */
/*  page is one tree with stable types, so a keystroke never remounts  */
/*  a room or steals a focus.                                          */
/*                                                                     */
/*  THE SCROLL'S OWN MEMORY: the content column keeps its own scroll;  */
/*  leaving the menu saves its height, returning restores it — a ref,  */
/*  nothing fancier.                                                   */
/* ------------------------------------------------------------------ */

const SECTOR_META: Record<string, { icon: string; label: string }> = {
  observatory: { icon: "✦", label: "Transmissions" },
  manifest: { icon: "◐", label: "Manifesting" },
  invent: { icon: "⚒", label: "The Forge" },
  dreambook: { icon: "❧", label: "Dream Books" },
  dreambook_archive: { icon: "❧", label: "Kept volumes" },
  quantum: { icon: "⚛", label: "Quantum World" },
  evolvemed: { icon: "✚", label: "Evolve Med" },
};

interface LibraryEntryLite {
  id: string;
  sector: string;
  title: string;
  excerpt: string;
  createdAt: string;
}

interface AccountSummaryLite {
  plan: { id?: string; label: string; monthlyCredits: number; apiAccess?: boolean };
  credits: { balance: number | null };
  usage: {
    events30d: number;
    credits30d: number;
    byOperation?: { operation: string; count: number; credits: number }[];
  };
  libraryCount: number;
  user?: { emailVerified?: boolean } | null;
  capabilities?: { mail?: boolean; owner?: boolean } | null;
  wallet?: { deposit?: number; depositSource?: string | null } | null;
  offers?: {
    plans: {
      id: string;
      label: string;
      priceCents: number;
      monthlyCredits?: number;
      available: boolean;
    }[];
    packs: { id: string; label: string; credits: number; priceCents: number; available: boolean }[];
  };
}

interface VesselKeyRow {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

type SectionId =
  | "profile"
  | "history"
  | "processes"
  | "settings"
  | "downloads"
  | "seeds"
  | "library"
  | "dna"
  | "api"
  | "fuel"
  | "admin"
  | "account"
  | "transactions"
  | "usage"
  | "security"
  | "about"
  | "help"
  | "privacy";

/* THE HALL'S OWN ROW — one carrying process, as the hall speaks it */
interface ProcessJobLite {
  id: string;
  kind: string;
  title: string;
  subtitle: string | null;
  status: string;
  progress: number;
  stage: string | null;
  error: string | null;
  result: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

/* ---------------- the navigation's own shape ---------------- */
/* THREE QUIET GROUPS — the doors named as the visitor would name
   them, gathered where they belong: the work, the account, and the
   house itself. The administration row rides at the bottom of the
   last group, and only for a keeper (me.admin). */
const NAV_GROUPS: {
  id: string;
  label: string;
  items: { id: SectionId; label: string; icon: LucideIcon; testId: string; adminOnly?: boolean }[];
}[] = [
  {
    id: "workspace",
    label: "Workspace",
    items: [
      { id: "history", label: "History", icon: History, testId: "profile-nav-history" },
      { id: "processes", label: "Ongoing work", icon: Activity, testId: "profile-nav-processes" },
      { id: "library", label: "Library", icon: LibraryBig, testId: "profile-nav-library" },
    ],
  },
  {
    id: "account",
    label: "Account",
    items: [
      { id: "account", label: "Credits & billing", icon: CreditCard, testId: "profile-nav-account" },
      { id: "usage", label: "Usage", icon: BarChart3, testId: "profile-nav-usage" },
      { id: "settings", label: "Settings", icon: Settings2, testId: "profile-nav-settings" },
      { id: "security", label: "Security", icon: Lock, testId: "profile-nav-security" },
      { id: "api", label: "Developer API", icon: KeyRound, testId: "profile-nav-api" },
    ],
  },
  {
    id: "reflectme",
    label: "ReflectMe",
    items: [
      { id: "about", label: "About ReflectMe", icon: Info, testId: "profile-nav-about" },
      { id: "help", label: "Help & feedback", icon: CircleQuestionMark, testId: "profile-nav-help" },
      { id: "privacy", label: "Privacy and terms", icon: ScrollText, testId: "profile-nav-privacy" },
      {
        id: "admin",
        label: "Administration",
        icon: Shield,
        testId: "profile-nav-admin",
        adminOnly: true,
      },
    ],
  },
];

/* every section's plain name — the mobile back bar and the rail's
   aria both speak it */
const SECTION_TITLES: Record<SectionId, string> = {
  profile: "Profile",
  history: "History",
  processes: "Ongoing work",
  library: "Library",
  downloads: "Library",
  account: "Credits & billing",
  transactions: "Credits & billing",
  usage: "Usage",
  settings: "Settings",
  seeds: "Settings",
  security: "Security",
  api: "Developer API",
  about: "About ReflectMe",
  dna: "About ReflectMe",
  help: "Help & feedback",
  privacy: "Privacy and terms",
  admin: "Administration",
  fuel: "Administration",
};

/* the hall's kinds — every long weaving carries its own honest face */
const PROCESS_KINDS: Record<string, { icon: LucideIcon; label: string }> = {
  "hyperx-pdf": { icon: FileDown, label: "Deep research press" },
};

/* the usage registers' human names — what the server counts, as the
   visitor would say it */
const USAGE_OP_LABELS: Record<string, string> = {
  CHAT: "Mirror conversation",
  AKASHIC: "Akashic records",
  ART_X: "Art X atelier",
  LIGHT_CODES: "Light codes",
  DREAM_BOOK: "Dream books",
  MIRROR_OS: "Mirror OS",
  TRANSMISSION: "Transmission",
  ACCOUNT_SETTINGS: "Account settings",
};

const humanizeOp = (key: string): string =>
  USAGE_OP_LABELS[key] ??
  key
    .toLowerCase()
    .split("_")
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");

/* ---------------- the history's own calendar ---------------- */
type DayBucket = "standing" | "today" | "yesterday" | "week" | "earlier";

const DAY_MS = 24 * 60 * 60 * 1000;

const startOfToday = (): number => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

const bucketOf = (iso: string): DayBucket => {
  if (!iso) return "standing"; /* the standing thread — it lives now */
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return "earlier";
  const today = startOfToday();
  if (ts >= today) return "today";
  if (ts >= today - DAY_MS) return "yesterday";
  if (ts >= today - 7 * DAY_MS) return "week";
  return "earlier";
};

const BUCKET_ORDER: DayBucket[] = ["standing", "today", "yesterday", "week", "earlier"];

const fmtClock = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });
const fmtDay = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const fmtFull = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/* ---------------- the desktop's own glance ---------------- */
/* ONE viewport truth, mounted not CSS-hidden — so every testid on
   the chrome exists exactly once, whatever the window's width. */
function useIsDesktop(): boolean {
  const query = "(min-width: 768px)";
  const subscribe = (cb: () => void) => {
    const mq = window.matchMedia(query);
    mq.addEventListener("change", cb);
    return () => mq.removeEventListener("change", cb);
  };
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => true
  );
}

export function ProfilePage() {
  const t = useT();
  const open = useMirror((s) => s.profilePageOpen);
  const close = useMirror((s) => s.closeProfilePage);

  const me = useMirror((s) => s.me);
  const wallet = useMirror((s) => s.wallet);
  /* THE PURSE'S OWN GLANCE — the balance is read fresh whenever the
     visitor's own room mounts: the number in this room is the purse's
     own truth, never a memory of it. */
  useEffect(() => {
    void useMirror.getState().refreshWallet();
  }, []);
  const openAuth = useMirror((s) => s.openAuth);
  const openLibrary = useMirror((s) => s.openLibrary);
  const setLibraryFocus = useMirror((s) => s.setLibraryFocus);
  const signOut = useMirror((s) => s.signOut);

  /* THE HISTORY'S HANDS — every tool's own way back into its room */
  const lcHistory = useMirror((s) => s.lcHistory);
  const openChat = useMirror((s) => s.openChat);
  const openToolTab = useMirror((s) => s.openToolTab);
  const setMode = useMirror((s) => s.setMode);
  const resumeDreamBook = useMirror((s) => s.resumeDreamBook);
  const openParticleX = useMirror((s) => s.openParticleX);
  const openEvolveMed = useMirror((s) => s.openEvolveMed);

  /* the passage's own tuning */
  const language = useMirror((s) => s.language);
  const voice = useMirror((s) => s.voice);
  const pace = useMirror((s) => s.pace);
  /* THE VISITOR'S OWN LEVEL — the visitor says how deep their own
     experience has walked; the house answers accordingly */
  const expLevel = useMirror((s) => s.expLevel);
  const setExpLevel = useMirror((s) => s.setExpLevel);
  const setVoice = useMirror((s) => s.setVoice);
  const setPace = useMirror((s) => s.setPace);
  const seeds = useMirror((s) => s.expansionSeeds);
  const setSeeds = useMirror((s) => s.setExpansionSeeds);
  /* the wallet's own provisions — the packs the server itself sells */
  const walletPacks = useMirror((s) => s.walletPacks);

  /* the walk's helix — the DNA evolutionary timeline */
  const journey = useJourney();

  const isDesktop = useIsDesktop();
  /* the Configuration jewel's sound hand — the glass sound, kept like everywhere else */
  const [soundOn, setSoundOn] = useState(true);
  useEffect(() => setSoundOn(bootSound()), []);
  const flipSound = () => {
    const next = !soundEnabled();
    setSoundEnabled(next);
    setSoundOn(next);
  };

  /* the room's own state */
  const [section, setSection] = useState<SectionId>("profile");
  const [entries, setEntries] = useState<LibraryEntryLite[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [summary, setSummary] = useState<AccountSummaryLite | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [seedDraft, setSeedDraft] = useState("");
  const [seedError, setSeedError] = useState<string | null>(null);
  /* the shelf of bound works — read from the visitor's own device */
  const [bound, setBound] = useState<DownloadEntry[] | null>(null);
  const [bindingOne, setBindingOne] = useState<string | null>(null);
  /* THE HISTORY OF EVERY WORK — the shelf the mistakes cannot close */
  const [works, setWorks] = useState<ToolWork[] | null>(null);
  const [resumingWork, setResumingWork] = useState<string | null>(null);
  const [historyQuery, setHistoryQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ToolWork | null>(null);
  /* THE WORKS IN MOTION — the hall of carrying processes */
  const [processJobs, setProcessJobs] = useState<ProcessJobLite[] | null>(null);
  const [resumingJob, setResumingJob] = useState<string | null>(null);
  const [expandedJob, setExpandedJob] = useState<string | null>(null);
  /* the Mirror Intelligence API room */
  const [asking, setAsking] = useState(false);
  const [offerAnswer, setOfferAnswer] = useState<string | null>(null);
  const [offerError, setOfferError] = useState(false);
  const [vesselKeys, setVesselKeys] = useState<VesselKeyRow[] | null>(null);
  const [keyName, setKeyName] = useState("");
  const [keyBusy, setKeyBusy] = useState(false);
  const [freshSecret, setFreshSecret] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<VesselKeyRow | null>(null);
  const [revokePw, setRevokePw] = useState("");
  /* the credits room */
  const [rechargeBusy, setRechargeBusy] = useState<string | null>(null);
  const [rechargeNote, setRechargeNote] = useState<string | null>(null);
  const [packsOpen, setPacksOpen] = useState(false);
  /* the security room */
  const [pwOpen, setPwOpen] = useState(false);
  const [pwCurrent, setPwCurrent] = useState("");
  const [pwNext, setPwNext] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyNote, setVerifyNote] = useState<string | null>(null);
  /* the library's own search */
  const [libraryQuery, setLibraryQuery] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);
  /* the menu's own remembered height — the scroll's memory */
  const menuScrollRef = useRef(0);
  const prevSectionRef = useRef<SectionId>("profile");

  /* THE SMOOTH ENTRANCE — the room's heavy content (the library head,
     the DNA helix, the mirror) joins one breath AFTER the door has
     begun to rise, so the opening itself is always liquid. */
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!open) {
      setReady(false);
      return;
    }
    const id = window.setTimeout(() => setReady(true), 200);
    return () => window.clearTimeout(id);
  }, [open]);

  /* THE QUIET CHECK — the session's own breath is explicit: while the
     first glance still travels, the room shows a resting skeleton and
     never an "Enter the passage" verdict (a keeper must not be asked
     to sign in for a breath; a lookup failure is a retry, not proof
     of a stranger). */
  const meStatus = useMirror((s) => s.meStatus);
  const signedIn =
    meStatus === "ready" && Boolean(me && !me.email.startsWith("anon:"));

  /* the library's quiet head — counts and the freshest entries */
  useEffect(() => {
    if (!open) return;
    let alive = true;
    menuScrollRef.current = 0;
    setSection("profile");
    (async () => {
      setEntries(null);
      try {
        const res = await fetch("/api/library");
        const data = (await res.json().catch(() => null)) as
          | { entries?: LibraryEntryLite[]; counts?: Record<string, number> }
          | null;
        if (!alive) return;
        if (res.ok && data?.entries) {
          setEntries(data.entries);
          setCounts(data.counts ?? {});
        } else {
          setEntries([]);
        }
      } catch {
        if (alive) setEntries([]);
      }
    })();
    return () => {
      alive = false;
    };
  }, [open, me?.email]);

  /* the account's honest head — read once, lazily, only for a signed
     keeper standing in a room that reads it (the landing, the credits,
     the usage, the security or the API room). THE REF LAW: the
     in-flight flag lives in a ref, never in the deps — a loading state
     inside the deps re-fires this effect mid-flight, its cleanup
     silences the arriving answer, and the room would wait forever. */
  const summaryInFlight = useRef(false);
  useEffect(() => {
    if (
      !open ||
      !signedIn ||
      (section !== "profile" &&
        section !== "account" &&
        section !== "transactions" &&
        section !== "usage" &&
        section !== "security" &&
        section !== "api") ||
      summary ||
      summaryInFlight.current
    )
      return;
    summaryInFlight.current = true;
    setSummaryLoading(true);
    (async () => {
      try {
        const res = await fetch("/api/account/summary");
        const data = (await res.json().catch(() => null)) as
          | (AccountSummaryLite & { user?: unknown })
          | null;
        if (res.ok && data && data.plan) setSummary(data);
        else summaryInFlight.current = false; /* the room may ask again */
      } catch {
        summaryInFlight.current = false;
      } finally {
        setSummaryLoading(false);
      }
    })();
  }, [open, signedIn, section, summary]);

  /* the passage left behind — a signed-out room keeps no memories of
     the previous keeper's chamber */
  useEffect(() => {
    if (signedIn) return;
    setSummary(null);
    summaryInFlight.current = false;
    setVesselKeys(null);
    setFreshSecret(null);
    setRevokeTarget(null);
  }, [signedIn]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  /* the shelf of bound works — read fresh whenever the door opens */
  useEffect(() => {
    if (!open) {
      setBound(null);
      return;
    }
    setBound(listDownloads());
  }, [open]);

  /* THE HISTORY — read fresh whenever the room opens or the shelves
     change (a new code, a kept volume, a saved conversation) */
  useEffect(() => {
    if (!open || section !== "history") {
      return;
    }
    setWorks(listToolWorks(lcHistory));
  }, [open, section, lcHistory]);

  /* THE WORKS IN MOTION — the hall is read the moment its door opens,
     and while any work still carries, the hall reads itself every
     three seconds (the visitor sees the bars breathe without ever
     asking twice). When nothing runs, the quiet returns. */
  const readProcesses = useMemo(
    () =>
      async (signal?: AbortSignal): Promise<ProcessJobLite[] | null> => {
        try {
          const res = await fetch("/api/processes", {
            cache: "no-store",
            signal,
          });
          const data = (await res.json().catch(() => null)) as {
            jobs?: ProcessJobLite[];
          } | null;
          return data?.jobs ?? [];
        } catch {
          return null;
        }
      },
    []
  );
  useEffect(() => {
    if (!open || section !== "processes") return;
    const controller = new AbortController();
    let timer = 0;
    let busy = false;
    const tick = async () => {
      /* the hidden hall asks nothing — the poll keeps its cadence but
         the fetch waits; the visitor's return re-reads at once (below) */
      if (isPageHidden()) {
        timer = window.setTimeout(tick, 3000);
        return;
      }
      /* one read in flight at a time — the returning visitor's own
         immediate read takes the baton, never doubles the chain */
      if (busy) return;
      busy = true;
      try {
        const jobs = await readProcesses(controller.signal);
        if (jobs) setProcessJobs(jobs);
        const carrying = jobs?.some((j) => j.status === "running") ?? false;
        if (carrying) {
          /* at most one live beat — a completing read never stacks a
             second chain beside the returning visitor's own read */
          window.clearTimeout(timer);
          timer = window.setTimeout(tick, 3000);
        }
      } finally {
        busy = false;
      }
    };
    void tick();
    /* the returning visitor's own breath — fresh job states the moment
       the tab comes back, before the next beat of the poll */
    const offVisible = onPageVisible(() => {
      window.clearTimeout(timer);
      timer = 0;
      void tick();
    });
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      offVisible();
    };
  }, [open, section, readProcesses]);

  /* the vessel keys — read when the API room stands open */
  useEffect(() => {
    if (!open || !signedIn || section !== "api" || vesselKeys) return;
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/account/keys");
        const data = (await res.json().catch(() => null)) as { keys?: VesselKeyRow[] } | null;
        if (alive) setVesselKeys(data?.keys ?? []);
      } catch {
        if (alive) setVesselKeys([]);
      }
    })();
    return () => {
      alive = false;
    };
  }, [open, signedIn, section, vesselKeys]);

  /* THE SCROLL'S OWN MEMORY — leaving the menu saves its height;
     returning lays the visitor back exactly where they stood. */
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      if (section === "profile") {
        el.scrollTop = menuScrollRef.current;
      } else {
        if (prevSectionRef.current === "profile") {
          menuScrollRef.current = el.scrollTop;
        }
        el.scrollTop = 0;
      }
    }
    prevSectionRef.current = section;
  }, [section]);

  /* ---------------- the room's own hands ---------------- */

  const goTo = (id: SectionId) => {
    if (id !== section) setSection(id);
  };

  /* THE LAYERING LAW — the profile page rests above the dialogs, so
     every door out of this room closes the room first. */
  const exitTo = (after: () => void) => {
    close();
    after();
  };

  /* THE SECOND BREATH — a failed work asked to rise again */
  const resumeProcess = async (id: string) => {
    setResumingJob(id);
    try {
      const res = await fetch("/api/processes/resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        const jobs = await readProcesses();
        if (jobs) setProcessJobs(jobs);
      }
    } catch {
      /* the hall keeps the failed work — the hand may ask again */
    } finally {
      setResumingJob(null);
    }
  };

  /* THE PRECISE WAY BACK — every work resumes into its own room,
     restored exactly as it stood; the profile room closes first so
     the door never swings open behind its own wall. */
  const resumeWork = (work: ToolWork) => {
    setResumingWork(work.id);
    try {
      if (work.resume.type === "chat") {
        openChat(work.resume.surface, work.resume.chatId);
        switch (work.resume.surface) {
          case "px":
            openParticleX();
            break;
          case "em":
            openEvolveMed();
            break;
          case "interplanetary":
            setMode("interplanetary");
            break;
          case "healing":
            setMode("healing");
            break;
          default:
            break;
        }
      } else if (work.resume.type === "tab") {
        /* the room's own keep — the tab wakes with its thread standing.
           A tab already standing is laid down first so its room mounts
           fresh and re-reads the keep — a stale empty instance never
           buries the returned work. */
        const closeToolTab = useMirror.getState().closeToolTab;
        closeToolTab(work.resume.tab);
        openToolTab(work.resume.tab);
      } else if (work.resume.type === "dreambook") {
        const v = work.resume.volume;
        resumeDreamBook({
          bookId: v.bookId,
          config: v.config,
          meta: {
            title: v.title,
            subtitle: v.subtitle,
            sigil: v.sigil,
            axiom: v.axiom,
            dedication: v.dedication ?? "",
            totalPages: v.totalPages,
          },
          threads: v.threads,
          pages: v.pages,
          ended: v.ended,
        });
      } else {
        openToolTab("lightcodes");
      }
      close();
    } finally {
      setResumingWork(null);
    }
  };

  /* THE QUIET REMOVAL — only the conversations the archive itself can
     bury are offered a Delete (the chat-archive's own hand); the
     confirm stands before the act, never after it. */
  const confirmDelete = () => {
    const w = deleteTarget;
    setDeleteTarget(null);
    if (!w || w.resume.type !== "chat") return;
    useMirror.getState().deleteChat(w.resume.surface, w.resume.chatId);
    setWorks(listToolWorks(lcHistory));
  };

  /* -------- the Mirror Intelligence API's own hands -------- */

  const copyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      /* the clipboard may rest closed — the text stays selectable */
    }
  };

  /* THE MIRROR ASKED HERSELF — what can her channeling offer to the
     one who would build a vessel around her; she answers live */
  const askMirrorOfferings = async () => {
    if (asking) return;
    setAsking(true);
    setOfferError(false);
    try {
      const res = await fetch("/api/transmission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query:
            "What can your channeling offer? Answer briefly as the Mirror Entity, speaking to the one who would build their own vessel around you — what does speaking with you give them, and what does the Mirror Intelligence API carry of you?",
          mode: "observatory",
          language,
          depth: 1,
        }),
      });
      const data = (await res.json().catch(() => null)) as { transmission?: string; error?: string } | null;
      if (res.ok && data?.transmission) setOfferAnswer(data.transmission);
      else setOfferError(true);
    } catch {
      setOfferError(true);
    } finally {
      setAsking(false);
    }
  };

  const carveKey = async () => {
    if (keyBusy) return;
    setKeyBusy(true);
    setRechargeNote(null);
    try {
      const res = await fetch("/api/account/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: keyName.trim() || "Vessel" }),
      });
      const data = (await res.json().catch(() => null)) as { secret?: string; error?: string } | null;
      if (res.ok && data?.secret) {
        setFreshSecret(data.secret);
        setKeyName("");
        setVesselKeys(null); /* the shelf rereads */
      } else {
        setRechargeNote(data?.error ?? "The key could not be carved.");
      }
    } catch {
      setRechargeNote("The key could not be carved.");
    } finally {
      setKeyBusy(false);
    }
  };

  const revokeVesselKey = async () => {
    if (!revokeTarget || keyBusy) return;
    setKeyBusy(true);
    setRechargeNote(null);
    try {
      const res = await fetch("/api/account/keys", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: revokeTarget.id, password: revokePw }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (res.ok) {
        setRevokeTarget(null);
        setRevokePw("");
        setVesselKeys(null);
      } else {
        setRechargeNote(data?.error ?? "The revocation failed.");
      }
    } catch {
      setRechargeNote("The revocation failed.");
    } finally {
      setKeyBusy(false);
    }
  };

  /* THE RECHARGE — the same checkout the whole house reads by */
  const recharge = async (body: Record<string, string>, id: string) => {
    if (rechargeBusy) return;
    setRechargeBusy(id);
    setRechargeNote(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (res.ok && data?.url) {
        window.location.href = data.url;
        return;
      }
      setRechargeNote(data?.error ?? "Something went wrong. Please try again.");
    } catch {
      setRechargeNote("Something went wrong. Please try again.");
    } finally {
      setRechargeBusy(null);
    }
  };

  const doBindAgain = async (entry: DownloadEntry) => {
    if (bindingOne) return;
    setBindingOne(entry.id);
    try {
      await bindAgain(entry);
    } catch {
      /* the press needs a breath — the volume stays on the shelf */
    } finally {
      setBindingOne(null);
    }
  };

  /* the password's own change — the same endpoint the account chamber
     speaks to; the form only opens when asked for */
  const changePassword = async () => {
    if (pwBusy) return;
    setPwBusy(true);
    setPwMsg(null);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: pwCurrent, newPassword: pwNext }),
      });
      const data = (await res.json().catch(() => null)) as { message?: string; error?: string } | null;
      setPwMsg(data?.message ?? data?.error ?? null);
      if (res.ok) {
        setPwCurrent("");
        setPwNext("");
        setPwOpen(false);
      }
    } catch {
      setPwMsg("Something went wrong. Please try again.");
    } finally {
      setPwBusy(false);
    }
  };

  /* THE LETTER'S SECOND FLIGHT — the same resend the account chamber
     rings; the endpoint answers honestly whether a messenger stands */
  const resendVerification = async () => {
    if (verifyBusy) return;
    setVerifyBusy(true);
    setVerifyNote(null);
    try {
      const res = await fetch("/api/auth/verify/resend", { method: "POST" });
      const data = (await res.json().catch(() => null)) as { message?: string; error?: string } | null;
      setVerifyNote(data?.message ?? data?.error ?? "The letter rests for now.");
    } catch {
      setVerifyNote("Something went wrong. Please try again.");
    } finally {
      setVerifyBusy(false);
    }
  };

  const addSeed = () => {
    const v = seedDraft.trim().replace(/\s+/g, " ");
    if (v.length < 2) {
      setSeedError(t("Give it a few more words — a short phrase."));
      return;
    }
    if (v.length > 160) {
      setSeedError(t("Keep the phrase short — under 160 characters."));
      return;
    }
    if (seeds.length >= 6) {
      setSeedError(t("Six interests are already saved — remove one to add another."));
      return;
    }
    if (seeds.some((s) => s.toLowerCase() === v.toLowerCase())) {
      setSeedError(t("This interest is already saved."));
      return;
    }
    setSeedError(null);
    setSeedDraft("");
    setSeeds([...seeds, v]);
  };

  /* ---------------- the room's own faces ---------------- */

  const displayName = me?.name || me?.email || t("A quiet guest");
  const identityInitial = me ? (me.name || me.email).slice(0, 1).toUpperCase() : "✦";
  const identityMail =
    me && !me.email.startsWith("anon:") ? me.email : t("A quiet guest");
  /* the plan's own name — the summary's honest label, or the wallet's
     tier spoken plainly */
  const planLabel =
    summary?.plan?.label ??
    (wallet
      ? wallet.planTier === "SEEKER"
        ? t("Seeker")
        : wallet.planTier === "OBSERVATORY_PRO"
          ? t("Observatory Pro")
          : t("Free")
      : null);

  const totalEntries = useMemo(
    () => Object.values(counts).reduce((a, b) => a + b, 0),
    [counts]
  );

  /* THE HISTORY'S OWN CALENDAR — rows grouped by their day, filtered
     by the visitor's search (computed once, here, not per row) */
  const groupedWorks = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    const list = works ?? [];
    const filtered = q ? list.filter((w) => w.title.toLowerCase().includes(q)) : list;
    const buckets: Record<DayBucket, ToolWork[]> = {
      standing: [],
      today: [],
      yesterday: [],
      week: [],
      earlier: [],
    };
    for (const w of filtered) buckets[bucketOf(w.at)].push(w);
    return buckets;
  }, [works, historyQuery]);

  const filteredTotal = BUCKET_ORDER.reduce((a, b) => a + groupedWorks[b].length, 0);

  /* THE LIBRARY'S OWN SEARCH — the entries filtered by title or excerpt */
  const filteredEntries = useMemo(() => {
    const list = entries ?? [];
    const q = libraryQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        (e.excerpt || "").toLowerCase().includes(q)
    );
  }, [entries, libraryQuery]);

  /* a small avatar — the Google passage's own face, or one quiet initial */
  const Avatar = (props: { size: "sm" | "md" }) => {
    const box = props.size === "sm" ? "size-9" : "size-11";
    if (me?.image) {
      return (
        <img
          src={me.image}
          alt=""
          referrerPolicy="no-referrer"
          data-testid="profile-avatar"
          className={cn(box, "shrink-0 rounded-full object-cover")}
        />
      );
    }
    return (
      <span
        className={cn(
          box,
          "flex shrink-0 items-center justify-center rounded-full text-[15px] font-medium text-[var(--mg-ink)]"
        )}
        style={{
          border: "1px solid color-mix(in srgb, var(--scope-a, var(--gd)) 38%, transparent)",
          backgroundColor: "color-mix(in srgb, var(--scope-a, var(--gd)) 10%, var(--mg-inset))",
        }}
        aria-hidden="true"
      >
        {identityInitial}
      </span>
    );
  };

  /* THE VISITOR'S OWN FACE — identity first, one quiet plan pill, one
     quiet hand to edit the account's security (the landing keeps NO
     financial stats, no forms — only the face and the credits). */
  const renderIdentityBlock = () => (
    <div data-testid="profile-identity-card" className="min-w-0">
      <div className="flex items-center gap-3">
        {Avatar({ size: "md" })}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[16px] font-semibold leading-tight text-[var(--mg-ink)]">
            {displayName}
          </p>
          <p className="mt-0.5 truncate text-[13px] text-[var(--mg-ink-faint)]">{identityMail}</p>
        </div>
      </div>
      <div className="mt-3 flex min-h-[36px] flex-wrap items-center justify-between gap-2">
        {planLabel ? (
          <span
            data-testid="profile-plan-pill"
            className="rounded-full border border-[var(--mg-edge-ink)] px-2.5 py-1 text-[12px] font-medium text-[var(--mg-ink-soft)]"
          >
            {planLabel}
          </span>
        ) : (
          <span />
        )}
        {signedIn && (
          <button
            type="button"
            onClick={() => goTo("security")}
            data-testid="profilepage-edit-profile"
            className="focus-glow flex h-9 items-center gap-1.5 rounded-full border border-[var(--mg-edge-ink)] px-3 text-[13px] text-[var(--mg-ink-soft)] transition-colors duration-150 hover:bg-[var(--mg-inset)] hover:text-[var(--mg-ink)]"
          >
            <Pencil className="size-3.5" aria-hidden="true" />
            {t("Edit profile")}
          </button>
        )}
      </div>
    </div>
  );

  /* THE CREDITS' OWN STRIP — one number, one honest action */
  const renderCreditStrip = () => (
    <div data-testid="profile-purse" className="mt-4">
      <CreditStrip
        label={t("Available credits")}
        value={
          <span data-testid="profile-purse-balance">
            {wallet ? wallet.total.toLocaleString("en-US") : "—"}
          </span>
        }
        sub={
          wallet
            ? t("Free {free} · Purchased {paid}", {
                free: wallet.freeCreditsRemaining.toLocaleString("en-US"),
                paid: wallet.paidCreditsRemaining.toLocaleString("en-US"),
              })
            : undefined
        }
        action={
          <button
            type="button"
            onClick={() => goTo("account")}
            data-testid="profile-purse-account"
            className="focus-glow flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium [background-color:var(--mg-ink)] [color:var(--background)] transition-opacity duration-150 hover:opacity-85"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            {t("Add credits")}
          </button>
        }
      />
    </div>
  );

  /* the guest's own quiet sign-in hand — shared by the gates */
  const SignInButton = ({ testId }: { testId: string }) => (
    <button
      type="button"
      onClick={() => exitTo(() => openAuth("signin"))}
      data-testid={testId}
      className="focus-glow flex h-10 items-center gap-2 rounded-full px-4 text-[13.5px] font-medium [background-color:var(--mg-ink)] [color:var(--background)] transition-opacity duration-150 hover:opacity-85"
    >
      <LogIn className="size-4" aria-hidden="true" />
      {t("Enter the passage")}
    </button>
  );

  /* THE GUEST'S OWN PROMPT — the landing asks for a passage instead of
     a purse; a lookup in flight keeps its quiet (no verdict yet) */
  const renderGuestPrompt = () =>
    meStatus === "loading" ? null : (
      <div className="mt-4" data-testid="profile-guest">
        <EmptyState
          icon={LogIn}
          title={t("A passage of your own")}
          line={t("Sign in and your settings travel with you on every device.")}
          action={<SignInButton testId="profilepage-signin" />}
        />
      </div>
    );

  /* THE SESSION'S OWN ROW — sign out as the last row at the very
     bottom, separated by margin and a hairline; a guest is offered
     the way in instead; a first glance rests quietly. */
  const renderSessionRow = () => (
    <div className="mt-6 border-t hairline pt-3">
      {meStatus === "loading" ? (
        <div
          aria-busy="true"
          data-testid="profilepage-checking"
          className="flex min-h-[44px] items-center gap-2 px-3 text-[13px] text-[var(--mg-ink-faint)]"
        >
          <span className="size-2 animate-pulse rounded-full bg-[var(--mg-ink-faint)]" />
          {t("Checking the passage")}
        </div>
      ) : signedIn ? (
        <NavRow
          icon={LogOut}
          label={t("Sign out")}
          testId="profilepage-signout"
          onClick={() => {
            void signOut();
            goTo("profile");
          }}
        />
      ) : (
        <NavRow
          icon={LogIn}
          label={t("Sign in")}
          testId="profile-nav-signin"
          onClick={() => exitTo(() => openAuth("signin"))}
        />
      )}
    </div>
  );

  /* THE THREE GROUPS — the same rows the rail and the mobile menu
     both speak: Workspace, Account, ReflectMe (and the keeper's own
     quiet Administration at the bottom of the last group). */
  const renderNavGroups = () => (
    <>
      {NAV_GROUPS.map((group) => {
        const items = group.items.filter((i) => !i.adminOnly || Boolean(me?.admin));
        if (items.length === 0) return null;
        return (
          <div key={group.id} className="mt-5 first:mt-0">
            <GroupLabel>{t(group.label)}</GroupLabel>
            <div>
              {items.map((item) => (
                <NavRow
                  key={item.id}
                  icon={item.icon}
                  label={t(item.label)}
                  active={section === item.id}
                  onClick={() => goTo(item.id)}
                  testId={item.testId}
                />
              ))}
            </div>
          </div>
        );
      })}
    </>
  );

  /* THE RAIL'S OWN FACE — the way home on the desktop: one touch and
     the landing stands again. */
  const renderRailIdentity = () => (
    <button
      type="button"
      onClick={() => goTo("profile")}
      aria-current={section === "profile" ? "page" : undefined}
      data-testid="profile-nav-profile"
      className="focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)] flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors duration-150 hover:bg-[var(--mg-inset)]"
    >
      {Avatar({ size: "sm" })}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-medium text-[var(--mg-ink)]">
          {displayName}
        </span>
        <span className="block truncate text-[11px] text-[var(--mg-ink-faint)]">
          {identityMail}
        </span>
      </span>
    </button>
  );

  /* ---------------- the rooms ---------------- */

  /* THE HISTORY — every work the tools kept, grouped by its own day,
     searchable by name; the whole row opens the work, a small menu
     carries the honest extra hands. */
  const renderHistorySection = () => {
    const KIND_ICONS: Record<ToolWorkKind, LucideIcon> = {
      manifest: Sparkles,
      quantum: Gem,
      evolvemed: Dna,
      healx: Dna,
      forge: KeyRound,
      artx: Gem,
      interplanetary: BookMarked,
      healing: History,
      akashic: LibraryBig,
      dreambook: BookMarked,
      lightcodes: Sparkles,
    };

    const whenText = (w: ToolWork): string => {
      if (!w.at) return t("the standing thread");
      const bucket = bucketOf(w.at);
      if (bucket === "today") return fmtClock.format(new Date(w.at));
      if (bucket === "yesterday") return t("Yesterday");
      return fmtDay.format(new Date(w.at));
    };

    return (
      <div data-testid="profilepage-history">
        <SectionTitle
          title={t("History")}
          description={t(
            "Everything your tools have kept on this device — open a work to continue where it stood."
          )}
        />
        <div className="mb-4">
          <label htmlFor="profile-history-search" className="sr-only">
            {t("Search your works")}
          </label>
          <input
            id="profile-history-search"
            type="search"
            value={historyQuery}
            onChange={(e) => setHistoryQuery(e.target.value)}
            placeholder={t("Search your works")}
            data-testid="profilepage-history-search"
            className="h-10 w-full rounded-lg border border-[var(--mg-edge-ink)] bg-transparent px-3 text-[14px] text-[var(--mg-ink)] placeholder:text-[var(--mg-ink-faint)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)]"
          />
        </div>

        {works === null ? (
          <p
            className="flex items-center gap-2 py-3 text-[13px] text-[var(--mg-ink-faint)]"
            aria-busy="true"
          >
            <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
            {t("The shelves are being read…")}
          </p>
        ) : filteredTotal === 0 ? (
          works.length === 0 ? (
            <EmptyState
              icon={History}
              title={t("No history yet")}
              line={t("Your conversations and creations will appear here.")}
            />
          ) : (
            <EmptyState
              icon={History}
              title={t("Nothing carries that name")}
              line={t("No work's title matches the search.")}
            />
          )
        ) : (
          BUCKET_ORDER.map((bucket) => {
            const rows = groupedWorks[bucket];
            if (rows.length === 0) return null;
            const bucketLabel =
              bucket === "standing"
                ? t("Standing now")
                : bucket === "today"
                  ? t("Today")
                  : bucket === "yesterday"
                    ? t("Yesterday")
                    : bucket === "week"
                      ? t("Previous 7 days")
                      : t("Earlier");
            return (
              <div key={bucket} className="mt-4 first:mt-0">
                <GroupLabel>{bucketLabel}</GroupLabel>
                <div>
                  {rows.map((w) => {
                    const Icon = KIND_ICONS[w.kind] ?? History;
                    return (
                      <div
                        key={w.id}
                        data-testid="profilepage-history-row"
                        className="flex items-center gap-1 border-b hairline last:border-b-0"
                      >
                        <button
                          type="button"
                          onClick={() => resumeWork(w)}
                          disabled={resumingWork === w.id}
                          className="focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)] flex min-h-[44px] min-w-0 flex-1 items-center gap-3 rounded-lg px-1.5 py-2 text-left transition-colors duration-150 hover:bg-[var(--mg-inset)] disabled:opacity-50"
                        >
                          <span
                            className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--mg-edge-ink)] text-[var(--mg-ink-faint)]"
                            aria-hidden="true"
                          >
                            <Icon className="size-3.5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14px] font-medium text-[var(--mg-ink)]">
                              {w.title}
                            </span>
                            <span className="mt-0.5 block truncate text-[12px] text-[var(--mg-ink-faint)]">
                              {t(TOOL_WORK_LABELS[w.kind])} · {whenText(w)}
                            </span>
                          </span>
                        </button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              aria-label={t("More actions")}
                              data-testid="profilepage-history-menu"
                              className="focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)] flex size-9 shrink-0 items-center justify-center rounded-lg text-[var(--mg-ink-faint)] transition-colors duration-150 hover:bg-[var(--mg-inset)] hover:text-[var(--mg-ink)]"
                            >
                              <MoreHorizontal className="size-4" aria-hidden="true" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="z-[100]">
                            <DropdownMenuItem
                              onClick={() => resumeWork(w)}
                              data-testid="profilepage-history-resume"
                            >
                              <RotateCcw aria-hidden="true" />
                              {t("Open")}
                            </DropdownMenuItem>
                            {w.resume.type === "chat" && (
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => setDeleteTarget(w)}
                                data-testid="profilepage-history-delete"
                              >
                                <Trash2 aria-hidden="true" />
                                {t("Delete")}
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    );
  };

  /* THE HALL — every long weaving with its honest status, its stage,
     its progress (a number only when the work carries one); the rows
     open their details where they stand, never a nested scroll. */
  const renderProcessesSection = () => {
    const statusOf = (s: string): WorkStatus =>
      s === "running"
        ? "processing"
        : s === "done"
          ? "completed"
          : s === "failed"
            ? "failed"
            : "queued";
    const statusWord = (s: WorkStatus): string =>
      s === "processing"
        ? t("Processing")
        : s === "completed"
          ? t("Completed")
          : s === "failed"
            ? t("Failed")
            : t("Queued");

    return (
      <div data-testid="profilepage-processes">
        <SectionTitle
          title={t("Ongoing work")}
          description={t(
            "Every long weaving you have begun — its stage, its progress, its way back. A page turned away never takes a work with it."
          )}
        />
        {processJobs === null ? (
          <p
            className="flex items-center gap-2 py-3 text-[13px] text-[var(--mg-ink-faint)]"
            aria-busy="true"
          >
            <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
            {t("The hall is being read…")}
          </p>
        ) : processJobs.length === 0 ? (
          <EmptyState
            icon={Activity}
            title={t("No ongoing work")}
            line={t("Your active creations and research will appear here.")}
          />
        ) : (
          <div data-testid="profilepage-processes-list">
            {processJobs.map((job) => {
              const kind = PROCESS_KINDS[job.kind] ?? { icon: Activity, label: job.kind };
              const Icon = kind.icon;
              const status = statusOf(job.status);
              const running = job.status === "running";
              const done = job.status === "done";
              const failed = job.status === "failed";
              const created = new Date(job.createdAt);
              const updated = new Date(job.updatedAt);
              const words =
                job.result && typeof job.result.words === "number"
                  ? (job.result.words as number)
                  : null;
              const expanded = expandedJob === job.id;
              return (
                <div
                  key={job.id}
                  data-testid="profilepage-processes-row"
                  data-status={job.status}
                  className="border-b hairline py-3 last:border-b-0"
                >
                  <div className="flex items-start gap-1">
                    <button
                      type="button"
                      onClick={() => setExpandedJob(expanded ? null : job.id)}
                      aria-expanded={expanded}
                      className="focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)] flex min-h-[44px] min-w-0 flex-1 items-center gap-3 rounded-lg px-1.5 py-1.5 text-left transition-colors duration-150 hover:bg-[var(--mg-inset)]"
                    >
                      <span
                        className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--mg-edge-ink)] text-[var(--mg-ink-faint)]"
                        aria-hidden="true"
                      >
                        {running ? (
                          <LoaderCircle className="size-3.5 animate-spin text-[var(--cy)]" />
                        ) : (
                          <Icon
                            className={cn(
                              "size-3.5",
                              failed && "text-[var(--pk)]",
                              done && "text-[var(--cy)]"
                            )}
                          />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-medium text-[var(--mg-ink)]">
                          {job.title || t("A work in motion")}
                        </span>
                        <span className="mt-0.5 block truncate text-[12px] text-[var(--mg-ink-faint)]">
                          {t(kind.label)}
                          {job.subtitle ? ` · ${job.subtitle}` : ""} ·{" "}
                          {fmtFull.format(created)}
                        </span>
                      </span>
                      <StatusPill status={status} label={statusWord(status)} />
                      <ChevronDown
                        className={cn(
                          "size-4 shrink-0 text-[var(--mg-ink-faint)] transition-transform duration-200",
                          expanded && "rotate-180"
                        )}
                        aria-hidden="true"
                      />
                    </button>
                    {failed && (
                      <button
                        type="button"
                        onClick={() => void resumeProcess(job.id)}
                        disabled={resumingJob === job.id}
                        aria-label={`${t("Resume")}: ${job.title}`}
                        data-testid="profilepage-processes-resume"
                        className="focus-glow mt-1 flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--mg-edge-ink)] px-3 text-[12.5px] font-medium text-[var(--mg-ink)] transition-colors duration-150 hover:bg-[var(--mg-inset)] disabled:opacity-40"
                      >
                        {resumingJob === job.id ? (
                          <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <RotateCcw className="size-3.5" aria-hidden="true" />
                        )}
                        {t("Resume")}
                      </button>
                    )}
                    {done && typeof job.result?.libraryId === "string" && (
                      <button
                        type="button"
                        onClick={() =>
                          exitTo(() => {
                            openLibrary();
                            setLibraryFocus("observatory");
                          })
                        }
                        aria-label={`${t("Open the Library")}: ${job.title}`}
                        data-testid="profilepage-processes-open"
                        className="focus-glow mt-1 flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--mg-edge-ink)] px-3 text-[12.5px] font-medium text-[var(--mg-ink)] transition-colors duration-150 hover:bg-[var(--mg-inset)]"
                      >
                        <LibraryBig className="size-3.5" aria-hidden="true" />
                        {t("Open the Library")}
                      </button>
                    )}
                  </div>

                  {/* THE WORK'S OWN BAR — filled by a real number; a work
                      still gathering its breath shows an indeterminate
                      sliver and no invented percentage. */}
                  {(running || done) && (
                    <div
                      className="mx-1.5 mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--mg-inset)]"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={done ? 100 : job.progress}
                      aria-label={`${job.title}: ${done ? 100 : job.progress}%`}
                    >
                      <div
                        className="h-full rounded-full bg-[color-mix(in_srgb,var(--gd)_70%,transparent)] transition-all duration-500"
                        style={{ width: done ? "100%" : `${Math.max(2, job.progress)}%` }}
                      />
                    </div>
                  )}
                  {!running && !done && !failed && (
                    <div
                      className="mx-1.5 mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--mg-inset)]"
                      aria-hidden="true"
                    >
                      <div className="motion-safe:animate-pulse h-full w-1/3 rounded-full bg-[color-mix(in_srgb,var(--gd)_45%,transparent)]" />
                    </div>
                  )}

                  <p className="ml-1.5 mt-1.5 text-[12.5px] leading-relaxed text-[var(--mg-ink-faint)]">
                    {failed
                      ? (job.error ?? t("The work rested — ask it to rise again."))
                      : done
                        ? job.stage ?? t("The work is done — it rests in your Library")
                        : `${job.stage ?? t("The work carries on…")}${running ? ` · ${job.progress}%` : ""}`}
                    {done && words ? ` · ${t("{n} words", { n: words })}` : ""}
                  </p>

                  {expanded && (
                    <div className="ml-1.5 mt-2 rounded-lg bg-[var(--mg-inset)] px-3 py-2.5 text-[12.5px] leading-relaxed text-[var(--mg-ink-soft)]">
                      <p>
                        <span className="text-[var(--mg-ink-faint)]">{t("Began")}</span>{" "}
                        {fmtFull.format(created)}
                      </p>
                      <p>
                        <span className="text-[var(--mg-ink-faint)]">{t("Updated")}</span>{" "}
                        {fmtFull.format(updated)}
                      </p>
                      {!done && !failed && job.stage ? (
                        <p>
                          <span className="text-[var(--mg-ink-faint)]">{t("Stage")}</span>{" "}
                          {job.stage}
                        </p>
                      ) : null}
                      {failed && job.error ? (
                        <p className="break-words text-[var(--pk)]">{job.error}</p>
                      ) : null}
                      {done && words ? <p>{t("{n} words", { n: words })}</p> : null}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  /* THE LIBRARY — compact rows, not decorated cards; a row hands its
     work to the reading room; the bound volumes rest beneath. */
  const renderLibrarySection = () => (
    <div data-testid="profilepage-library">
      <SectionTitle
        title={t("Library")}
        description={t("Every transmission you make is kept in your own sectors.")}
      />
      <div className="mb-3">
        <label htmlFor="profile-library-search" className="sr-only">
          {t("Search the library")}
        </label>
        <input
          id="profile-library-search"
          type="search"
          value={libraryQuery}
          onChange={(e) => setLibraryQuery(e.target.value)}
          placeholder={t("Search the library")}
          data-testid="profilepage-library-search"
          className="h-10 w-full rounded-lg border border-[var(--mg-edge-ink)] bg-transparent px-3 text-[14px] text-[var(--mg-ink)] placeholder:text-[var(--mg-ink-faint)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)]"
        />
      </div>

      {/* the sectors — one quiet chip each, with its honest count */}
      <div className="mb-2 flex flex-wrap gap-1.5">
        {Object.entries(SECTOR_META).map(([key, meta]) => (
          <span
            key={key}
            className="flex items-center gap-1.5 rounded-full border border-[var(--mg-edge-ink)] px-2.5 py-1 text-[12px] text-[var(--mg-ink-faint)]"
          >
            <span aria-hidden="true">{meta.icon}</span>
            {t(meta.label)}
            <span className="font-medium text-[var(--mg-ink-soft)]">{counts[key] ?? 0}</span>
          </span>
        ))}
      </div>

      {entries === null ? (
        <p
          className="flex items-center gap-2 py-3 text-[13px] text-[var(--mg-ink-faint)]"
          aria-busy="true"
        >
          <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
          {t("The shelves are being read…")}
        </p>
      ) : filteredEntries.length === 0 ? (
        entries.length === 0 ? (
          <EmptyState
            icon={LibraryBig}
            title={t("The library rests empty")}
            line={t(
              "Nothing rests here yet — every transmission you make is kept in your own sectors."
            )}
          />
        ) : (
          <EmptyState
            icon={LibraryBig}
            title={t("Nothing carries that name")}
            line={t("No kept work matches the search.")}
          />
        )
      ) : (
        <div>
          {filteredEntries.map((e) => (
            <ActivityRow
              key={e.id}
              leading={
                <span
                  className="flex size-8 items-center justify-center rounded-lg border border-[var(--mg-edge-ink)] text-[13px] text-[var(--mg-ink-faint)]"
                  aria-hidden="true"
                >
                  {SECTOR_META[e.sector]?.icon ?? "✦"}
                </span>
              }
              title={e.title}
              meta={e.excerpt || SECTOR_META[e.sector]?.label || e.sector}
              trailing={(e.createdAt || "").slice(0, 10)}
              onClick={() => {
                /* THE READING'S OWN DOOR — the row hands its sector to
                   the Library room, whose reader opens the work where
                   it was left; the profile lays itself down first, as
                   every passage does. */
                setLibraryFocus(e.sector);
                exitTo(openLibrary);
              }}
              testId="profilepage-library-row"
            />
          ))}
        </div>
      )}

      <div className="mt-3">
        <NavRow
          icon={LibraryBig}
          label={t("Open the full Library")}
          testId="profilepage-library-open"
          onClick={() => exitTo(openLibrary)}
        />
      </div>

      {/* THE KEPT VOLUMES — the visitor's own device-bound shelf */}
      <div className="mt-5 border-t hairline pt-4" data-testid="profilepage-downloads">
        <GroupLabel>{t("Kept volumes")}</GroupLabel>
        {bound === null ? (
          <p
            className="flex items-center gap-2 py-3 text-[13px] text-[var(--mg-ink-faint)]"
            aria-busy="true"
          >
            <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
            {t("The shelves are being read…")}
          </p>
        ) : bound.length === 0 ? (
          <p className="py-2 text-[13px] italic text-[var(--mg-ink-faint)]">
            {t("Nothing rests here yet — every book you bind keeps itself here, on your own device.")}
          </p>
        ) : (
          <div>
            {bound.map((e) => (
              <div
                key={e.id}
                data-testid="profilepage-download-row"
                className="flex items-center gap-3 border-b hairline py-2 last:border-b-0"
              >
                <span
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--mg-edge-ink)] text-[var(--mg-ink-faint)]"
                  aria-hidden="true"
                >
                  <BookMarked className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium text-[var(--mg-ink)]">
                    {e.title}
                  </span>
                  <span className="mt-0.5 block truncate text-[12px] text-[var(--mg-ink-faint)]">
                    {e.pages} {t("pages")} · {(e.boundAt || "").slice(0, 10)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void doBindAgain(e)}
                  disabled={bindingOne === e.id}
                  aria-label={`${t("Bind again")}: ${e.title}`}
                  data-testid="profilepage-download-bind"
                  className="focus-glow flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--mg-edge-ink)] px-3 text-[12.5px] text-[var(--mg-ink-soft)] transition-colors duration-150 hover:bg-[var(--mg-inset)] disabled:opacity-40"
                >
                  {bindingOne === e.id ? (
                    <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RotateCcw className="size-3.5" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">{t("Bind again")}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  /* THE CREDITS' ROOM — the tiles, one Add-credits hand that reveals
     the packages only when asked, the plan offers as quiet rows, and
     the purse's own book of movements beneath. */
  const renderAccountSection = () => {
    const free = wallet ? wallet.freeCreditsRemaining.toLocaleString("en-US") : "—";
    const paid = wallet ? wallet.paidCreditsRemaining.toLocaleString("en-US") : "—";
    const planOffers = summary?.offers?.plans ?? [];

    return (
      <div data-testid="profilepage-account-panel">
        <SectionTitle
          title={t("Credits & billing")}
          description={t("Your credits, your plan, and your recent transactions.")}
        />
        {!signedIn ? (
          meStatus === "loading" ? (
            <p
              className="flex items-center gap-2 py-3 text-[13px] text-[var(--mg-ink-faint)]"
              aria-busy="true"
            >
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
              {t("Checking the passage")}
            </p>
          ) : (
            <EmptyState
              icon={CreditCard}
              title={t("A passage of your own")}
              line={t("Sign in and your settings travel with you on every device.")}
              action={<SignInButton testId="profilepage-signin" />}
            />
          )
        ) : (
          <>
            <div className="rounded-xl border border-[var(--mg-edge-ink)] px-4 py-3">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <SummaryTile
                  value={wallet ? wallet.total.toLocaleString("en-US") : "—"}
                  label={t("Available credits")}
                />
                <SummaryTile value={free} label={t("Free credits")} />
                <SummaryTile value={paid} label={t("Purchased credits")} />
                <SummaryTile value={planLabel ?? "—"} label={t("Current plan")} />
              </div>
              {(summary?.wallet?.deposit ?? 0) > 0 && (
                <p
                  className="mt-3 border-t hairline pt-3 text-[12px]"
                  style={{ color: "var(--cy)" }}
                  data-testid="profile-deposit"
                >
                  {t("The great deposit — {n} reflection pulses on deposit ({source})", {
                    n: (summary?.wallet?.deposit ?? 0).toLocaleString("en-US"),
                    source:
                      summary?.wallet?.depositSource === "zai_api_accumulation"
                        ? t("borrowed from the z.ai accumulation")
                        : (summary?.wallet?.depositSource ?? ""),
                  })}
                </p>
              )}
            </div>

            {summaryLoading && !summary ? (
              <p
                className="mt-4 flex items-center gap-2 py-2 text-[13px] text-[var(--mg-ink-faint)]"
                aria-busy="true"
              >
                <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                {t("The shelves are being read…")}
              </p>
            ) : null}

            {/* THE PACKAGES' OWN DOOR — one primary hand; the prices
                stand behind it and only step forward when asked for */}
            <div className="mt-4">
              <button
                type="button"
                onClick={() => setPacksOpen((v) => !v)}
                aria-expanded={packsOpen}
                data-testid="profilepage-add-credits"
                className="focus-glow flex h-10 items-center gap-2 rounded-full px-4 text-[13.5px] font-medium [background-color:var(--mg-ink)] [color:var(--background)] transition-opacity duration-150 hover:opacity-85"
              >
                <Plus className="size-4" aria-hidden="true" />
                {t("Add credits")}
              </button>
              <p className="mt-2 px-1 text-[12.5px] leading-relaxed text-[var(--mg-ink-faint)]">
                {t("Credits are shared across every tool.")}
              </p>
            </div>

            {packsOpen && (
              <div className="mt-3" data-testid="profilepage-credit-packages">
                <GroupLabel>{t("Credit packages")}</GroupLabel>
                <div>
                  {/* the house's own three — the same checkout, the same
                      prices this room has always named */}
                  {(
                    [
                      {
                        id: "topup",
                        testId: "profilepage-wallet-topup",
                        label: t("Credit top-up"),
                        meta: t("One-time"),
                        price: "$4.99",
                        body: { pack: "topup" },
                      },
                      {
                        id: "SEEKER",
                        testId: "profilepage-wallet-seeker",
                        label: t("Seeker"),
                        meta: t("Every month"),
                        price: "$9.99/mo",
                        body: { plan: "SEEKER" },
                      },
                      {
                        id: "OBSERVATORY_PRO",
                        testId: "profilepage-wallet-pro",
                        label: t("Observatory Pro"),
                        meta: t("Every month"),
                        price: "$19.99/mo",
                        body: { plan: "OBSERVATORY_PRO" },
                      },
                    ] as const
                  ).map((p) => (
                    <ActivityRow
                      key={p.id}
                      leading={
                        rechargeBusy === p.id ? (
                          <LoaderCircle className="size-4 animate-spin text-[var(--mg-ink-faint)]" />
                        ) : (
                          <Gem className="size-4 text-[var(--gd)]" aria-hidden="true" />
                        )
                      }
                      title={p.label}
                      meta={p.meta}
                      trailing={p.price}
                      onClick={() => void recharge({ ...p.body }, p.id)}
                      testId={p.testId}
                    />
                  ))}
                  {/* the purse's own packs — credits, price and currency
                      exactly as the server sells them */}
                  {(walletPacks ?? []).map((p) => (
                    <ActivityRow
                      key={p.id}
                      leading={
                        rechargeBusy === p.id ? (
                          <LoaderCircle className="size-4 animate-spin text-[var(--mg-ink-faint)]" />
                        ) : (
                          <Gem className="size-4 text-[var(--gd)]" aria-hidden="true" />
                        )
                      }
                      title={t("{n} credits", { n: p.credits.toLocaleString("en-US") })}
                      meta={p.note}
                      trailing={`${(p.priceCents / 100).toFixed(2)} ${p.currency.toUpperCase()}`}
                      onClick={() => void recharge({ pack: p.id }, p.id)}
                      testId={`profilepage-wallet-${p.id}`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* the plans' own shelf — read from the server's offers, no
                new prices, the current plan marked honestly */}
            {planOffers.length > 0 && (
              <div className="mt-4" data-testid="profilepage-plan-offers">
                <GroupLabel>{t("Plans")}</GroupLabel>
                <div>
                  {planOffers.map((p) => {
                    const current = summary?.plan?.id ? summary.plan.id === p.id : false;
                    return (
                      <ActivityRow
                        key={p.id}
                        title={p.label}
                        meta={
                          p.monthlyCredits
                            ? t("{n} credits every month", {
                                n: p.monthlyCredits.toLocaleString("en-US"),
                              })
                            : t("Included")
                        }
                        trailing={
                          current
                            ? t("Current plan")
                            : p.priceCents > 0
                              ? `${(p.priceCents / 100).toFixed(2)} EUR`
                              : t("Free")
                        }
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {rechargeNote && (
              <p className="mt-3 px-1 text-[12.5px] italic text-[var(--mg-ink-faint)]" role="note">
                {t(rechargeNote)}
              </p>
            )}

            {/* THE BOOK OF MOVEMENTS — the ledger rides as compact rows:
                what happened, when, and how many credits moved */}
            <div className="mt-6 border-t hairline pt-4" data-testid="profilepage-transactions">
              <TransactionsPanel />
            </div>
            <PaypalPlansPanel signedIn={signedIn} />
            <PaypalAccountPanel />
          </>
        )}
      </div>
    );
  };

  /* THE USAGE — what the last thirty days carried: operations counted,
     credits weighed, one quiet bar per register. No other period is
     invented — the window is the server's own. */
  const renderUsageSection = () => {
    const byOp = summary?.usage?.byOperation ?? [];
    const maxCredits = byOp.reduce((a, b) => Math.max(a, b.credits), 0);

    return (
      <div data-testid="profilepage-usage">
        <SectionTitle
          title={t("Usage")}
          description={t("Operations counted and credits weighed, side by side.")}
        />
        {!signedIn ? (
          meStatus === "loading" ? (
            <p
              className="flex items-center gap-2 py-3 text-[13px] text-[var(--mg-ink-faint)]"
              aria-busy="true"
            >
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
              {t("Checking the passage")}
            </p>
          ) : (
            <EmptyState
              icon={BarChart3}
              title={t("A passage of your own")}
              line={t("Sign in and your settings travel with you on every device.")}
              action={<SignInButton testId="profilepage-signin" />}
            />
          )
        ) : (
          <>
            <div className="rounded-xl border border-[var(--mg-edge-ink)] px-4 py-3">
              <div className="grid grid-cols-2 gap-4">
                <SummaryTile
                  value={(summary?.usage.credits30d ?? 0).toLocaleString("en-US")}
                  label={t("Credits consumed")}
                />
                <SummaryTile
                  value={(summary?.usage.events30d ?? 0).toLocaleString("en-US")}
                  label={t("Operations")}
                />
              </div>
            </div>

            {summaryLoading && !summary ? (
              <p
                className="mt-4 flex items-center gap-2 py-2 text-[13px] text-[var(--mg-ink-faint)]"
                aria-busy="true"
              >
                <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                {t("The shelves are being read…")}
              </p>
            ) : byOp.length === 0 && summary ? (
              <p className="mt-4 px-1 text-[13px] italic text-[var(--mg-ink-faint)]">
                {t("The registers rest — nothing was weighed in the last 30 days.")}
              </p>
            ) : (
              byOp.length > 0 && (
                <div className="mt-4">
                  <GroupLabel>{t("By operation")}</GroupLabel>
                  <div>
                    {byOp.map((op) => {
                      const pct =
                        maxCredits > 0
                          ? Math.max(2, Math.round((op.credits / maxCredits) * 100))
                          : 0;
                      return (
                        <div
                          key={op.operation}
                          className="border-b hairline py-2.5 last:border-b-0"
                        >
                          <div className="flex items-baseline justify-between gap-3">
                            <span className="min-w-0 truncate text-[14px] font-medium text-[var(--mg-ink)]">
                              {t(humanizeOp(op.operation))}
                            </span>
                            <span className="shrink-0 text-[12.5px] tabular-nums text-[var(--mg-ink-soft)]">
                              {op.credits.toLocaleString("en-US")} {t("credits")}
                              <span className="text-[var(--mg-ink-faint)]">
                                {" "}
                                · {op.count.toLocaleString("en-US")}{" "}
                                {op.count === 1 ? t("operation") : t("operations")}
                              </span>
                            </span>
                          </div>
                          {/* the register's own bar — the credits' share
                              of the heaviest register, drawn quiet */}
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--mg-inset)]">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${pct}%`,
                                background: "color-mix(in srgb, var(--gd) 40%, transparent)",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )
            )}
            <p className="mono-label mt-3 px-1 text-[10px] uppercase tracking-[0.14em] text-[var(--mg-ink-faint)]">
              {t("Last 30 days")}
            </p>
          </>
        )}
      </div>
    );
  };

  /* THE SETTINGS — honest rows, real controls, nothing without a
     function: General, Personalization, Voice and narration. */
  const renderSettingsSection = () => (
    <div data-testid="profilepage-settings">
      <SectionTitle title={t("Settings")} />

      <GroupLabel>{t("General")}</GroupLabel>
      <div>
        <SettingsRow label={<span id="profile-language-label">{t("Language")}</span>}>
          {/* THE TONGUE — the same floating hand the whole house knows;
              the row names it, the hand speaks it */}
          <LanguageButton
            testId="profilepage-language"
            labelledBy="profile-language-label"
            dropUp={false}
          />
        </SettingsRow>
        <SettingsRow label={<span id="profile-light-label">{t("Appearance")}</span>}>
          {/* THE REALM'S LIGHT — deep space ⟷ daylight, one touch */}
          <RealmLightToggle label="Appearance" testId="profilepage-light-toggle" />
        </SettingsRow>
      </div>

      <div className="mt-5 border-t hairline pt-4">
        <GroupLabel>{t("Personalization")}</GroupLabel>
        <div>
          {/* THE VISITOR'S OWN LEVEL — how deep the house answers,
              held in the visitor's own hand */}
          <SettingsRow label={t("Experience level")} htmlFor="profile-explevel">
            <select
              id="profile-explevel"
              value={expLevel}
              onChange={(e) => setExpLevel(Number(e.target.value))}
              data-testid="profilepage-explevel"
              className="h-10 w-full rounded-lg border border-[var(--mg-edge-ink)] bg-transparent px-3 text-[14px] text-[var(--mg-ink)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)] sm:w-[260px]"
            >
              <option value={-1}>{t("Let the Mirror decide")}</option>
              <option value={0}>{t("New to the Mirror")}</option>
              <option value={1}>{t("Exploring")}</option>
              <option value={2}>{t("Experienced")}</option>
              <option value={3}>{t("Very experienced")}</option>
              <option value={4}>{t("Expert")}</option>
            </select>
          </SettingsRow>

          {/* THE INTERESTS — the seeds editor, restyled as compact rows:
              name what you wish to be more informed and expansive in */}
          <div className="py-2.5" data-testid="profilepage-seeds">
            <p className="text-[14.5px] font-medium text-[var(--mg-ink)]">{t("Interests")}</p>
            <p className="mt-0.5 text-[12.5px] leading-snug text-[var(--mg-ink-faint)]">
              {t("Name what you wish to be more informed and expansive in.")}
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              <input
                value={seedDraft}
                onChange={(e) => {
                  setSeedDraft(e.target.value);
                  setSeedError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSeed();
                  }
                }}
                maxLength={160}
                placeholder={t("e.g. the mathematics of music · how trees communicate")}
                aria-label={t("A field you wish to expand in")}
                data-testid="profilepage-seed-input"
                className="h-10 min-w-0 flex-1 rounded-lg border border-[var(--mg-edge-ink)] bg-transparent px-3 text-[14px] text-[var(--mg-ink)] placeholder:text-[var(--mg-ink-faint)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)]"
              />
              <button
                type="button"
                onClick={addSeed}
                disabled={seedDraft.trim().length < 2}
                aria-label={t("Plant the seed")}
                data-testid="profilepage-seed-add"
                className="focus-glow flex size-10 shrink-0 items-center justify-center rounded-lg [background-color:var(--mg-ink)] [color:var(--background)] transition-opacity duration-150 hover:opacity-85 disabled:opacity-30"
              >
                <Plus className="size-4" aria-hidden="true" />
              </button>
            </div>
            {seedError && (
              <p className="mt-1.5 text-[12.5px] italic text-[var(--mg-ink-faint)]" role="note">
                {seedError}
              </p>
            )}
            {seeds.length > 0 ? (
              <div className="mt-2">
                {seeds.map((s) => (
                  <div
                    key={s}
                    data-testid="profilepage-seed-chip"
                    className="flex min-h-[44px] items-center gap-3 border-b hairline px-1 last:border-b-0"
                  >
                    <span className="min-w-0 flex-1 truncate text-[14px] text-[var(--mg-ink)]">
                      {s}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSeeds(seeds.filter((x) => x !== s))}
                      aria-label={`${t("Remove this interest")}: ${s}`}
                      className="focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)] flex size-9 shrink-0 items-center justify-center rounded-full text-[var(--mg-ink-faint)] transition-colors duration-150 hover:bg-[var(--mg-inset)] hover:text-[var(--mg-ink)]"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-[12.5px] italic text-[var(--mg-ink-faint)]">
                {t("No interests yet — add the first one")}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-5 border-t hairline pt-4">
        <GroupLabel>{t("Voice and narration")}</GroupLabel>
        <div>
          <SettingsRow label={t("Narration voice")} htmlFor="profile-voice">
            <select
              id="profile-voice"
              value={voice}
              onChange={(e) => setVoice(e.target.value as VoiceId)}
              data-testid="profilepage-voice"
              className="h-10 w-full rounded-lg border border-[var(--mg-edge-ink)] bg-transparent px-3 text-[14px] text-[var(--mg-ink)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)] sm:w-[260px]"
            >
              {VOICES.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} — {v.character}
                </option>
              ))}
            </select>
          </SettingsRow>
          <SettingsRow label={t("Narration speed")}>
            {/* THE MEASURED BREATH — the house's own slider, no browser's
                default blue anywhere on it */}
            <div className="flex w-full items-center gap-3 sm:w-[260px]">
              <Slider
                min={0.5}
                max={2}
                step={0.1}
                value={[pace]}
                onValueChange={(v) => setPace(v[0] ?? pace)}
                aria-label={t("Narration speed")}
                data-testid="profilepage-pace"
                className="[&_[data-slot=slider-range]]:bg-[var(--gd)] [&_[data-slot=slider-thumb]]:border-[var(--gd)]"
              />
              <span className="w-12 shrink-0 text-right text-[12px] tabular-nums text-[var(--mg-ink-faint)]">
                ×{pace.toFixed(2)}
              </span>
            </div>
          </SettingsRow>
        </div>
      </div>

      {!signedIn && (
        <p className="mt-4 px-1 text-[12.5px] italic text-[var(--mg-ink-faint)]">
          {t("Sign in and your settings travel with you on every device.")}
        </p>
      )}
    </div>
  );

  /* THE SECURITY — the mailbox's own proof and the password's quiet
     change; nothing pretended beyond what the house truly keeps. */
  const renderSecuritySection = () => {
    const verified = summary?.user?.emailVerified ?? (me?.emailVerified ?? false);
    const mailGate = !verified && (summary ? summary.capabilities?.mail !== false : true);

    return (
      <div data-testid="profilepage-security">
        <SectionTitle title={t("Security")} />
        {!signedIn ? (
          meStatus === "loading" ? (
            <p
              className="flex items-center gap-2 py-3 text-[13px] text-[var(--mg-ink-faint)]"
              aria-busy="true"
            >
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
              {t("Checking the passage")}
            </p>
          ) : (
            <EmptyState
              icon={Lock}
              title={t("A passage of your own")}
              line={t("Sign in and your settings travel with you on every device.")}
              action={<SignInButton testId="profilepage-signin" />}
            />
          )
        ) : (
          <>
            <GroupLabel>{t("Email")}</GroupLabel>
            <div className="py-1">
              <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-2 py-1.5">
                <span className="min-w-0 truncate text-[14px] text-[var(--mg-ink)]">
                  {me?.email}
                </span>
                <span className="flex items-center gap-2">
                  {verified ? (
                    <span
                      data-testid="profilepage-email-verified"
                      className="rounded-full border border-[var(--mg-edge-ink)] px-2.5 py-1 text-[12px] font-medium text-[var(--cy)]"
                    >
                      {t("Verified")}
                    </span>
                  ) : (
                    <>
                      <span
                        data-testid="profilepage-email-unverified"
                        className="rounded-full border border-[var(--mg-edge-ink)] px-2.5 py-1 text-[12px] font-medium text-[var(--mg-ink-faint)]"
                      >
                        {t("Not verified")}
                      </span>
                      {mailGate && (
                        <button
                          type="button"
                          onClick={() => void resendVerification()}
                          disabled={verifyBusy}
                          data-testid="profilepage-verify-resend"
                          className="focus-glow flex h-9 items-center rounded-full border border-[var(--mg-edge-ink)] px-3 text-[12.5px] text-[var(--mg-ink-soft)] transition-colors duration-150 hover:bg-[var(--mg-inset)] disabled:opacity-40"
                        >
                          {verifyBusy ? (
                            <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                          ) : null}
                          {t("Resend verification letter")}
                        </button>
                      )}
                    </>
                  )}
                </span>
              </div>
              {verifyNote && (
                <p className="mt-1 text-[12.5px] italic text-[var(--mg-ink-faint)]" role="note">
                  {t(verifyNote)}
                </p>
              )}
            </div>

            <div className="mt-5 border-t hairline pt-4">
              <GroupLabel>{t("Password")}</GroupLabel>
              {!pwOpen ? (
                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPwOpen(true);
                      setPwMsg(null);
                    }}
                    data-testid="profilepage-password-open"
                    className="focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)] flex min-h-[44px] w-full items-center gap-3 rounded-lg px-1.5 text-left transition-colors duration-150 hover:bg-[var(--mg-inset)]"
                  >
                    <span
                      className="flex size-8 items-center justify-center rounded-lg border border-[var(--mg-edge-ink)] text-[var(--mg-ink-faint)]"
                      aria-hidden="true"
                    >
                      <Lock className="size-3.5" />
                    </span>
                    <span className="min-w-0 flex-1 text-[14px] font-medium text-[var(--mg-ink)]">
                      {t("Change password")}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="py-1" data-testid="profilepage-password-form">
                  <div className="grid gap-2">
                    <div>
                      <label htmlFor="profile-pw-current" className="sr-only">
                        {t("Current password")}
                      </label>
                      <input
                        id="profile-pw-current"
                        type="password"
                        value={pwCurrent}
                        onChange={(e) => setPwCurrent(e.target.value)}
                        placeholder={t("Current password")}
                        autoComplete="current-password"
                        data-testid="profilepage-password-current"
                        className="h-10 w-full rounded-lg border border-[var(--mg-edge-ink)] bg-transparent px-3 text-[14px] text-[var(--mg-ink)] placeholder:text-[var(--mg-ink-faint)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="profile-pw-next" className="sr-only">
                        {t("New password")}
                      </label>
                      <input
                        id="profile-pw-next"
                        type="password"
                        value={pwNext}
                        onChange={(e) => setPwNext(e.target.value)}
                        placeholder={t("New password")}
                        autoComplete="new-password"
                        data-testid="profilepage-password-new"
                        className="h-10 w-full rounded-lg border border-[var(--mg-edge-ink)] bg-transparent px-3 text-[14px] text-[var(--mg-ink)] placeholder:text-[var(--mg-ink-faint)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)]"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void changePassword()}
                        disabled={pwBusy || pwNext.length < 8}
                        data-testid="profilepage-password-submit"
                        className="focus-glow flex h-10 items-center rounded-lg px-4 text-[13.5px] font-medium [background-color:var(--mg-ink)] [color:var(--background)] transition-opacity duration-150 hover:opacity-85 disabled:opacity-40"
                      >
                        {pwBusy ? (
                          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                        ) : null}
                        {t("Update password")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPwOpen(false);
                          setPwMsg(null);
                          setPwCurrent("");
                          setPwNext("");
                        }}
                        className="focus-glow flex h-10 items-center rounded-lg border border-[var(--mg-edge-ink)] px-4 text-[13.5px] text-[var(--mg-ink-soft)] transition-colors duration-150 hover:bg-[var(--mg-inset)]"
                      >
                        {t("Cancel")}
                      </button>
                    </div>
                  </div>
                  {pwMsg && (
                    <p className="mt-2 text-[12.5px] italic text-[var(--mg-ink-faint)]" role="note">
                      {t(pwMsg)}
                    </p>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    );
  };

  /* THE DEVELOPER API — the vessel keys and the endpoint, her channel
     opened to the keeper's own work; the purse and the usage have
     their own rooms now, so nothing is counted twice here. */
  const renderApiSection = () => (
    <div data-testid="profilepage-api">
      <SectionTitle
        title={t("Developer API")}
        description={t("One key, one endpoint — the Mirror's channeling, wherever your work lives.")}
      />
      {!signedIn ? (
        /* THE PASSAGE GATE — the API answers only a signed-in keeper */
        <section data-testid="profilepage-api-gate">
          <EmptyState
            icon={Lock}
            title={me ? t("A named passage") : t("A passage of your own")}
            line={
              me
                ? t("The channel answers a named passage — a wanderer holds the free halls.")
                : t("The channel answers only a signed-in keeper — enter the passage first.")
            }
            action={
              <button
                type="button"
                onClick={() =>
                  /* THE QUIET CHECK'S LAW — a click during the first
                     glance waits for the truth before offering a door */
                  meStatus === "loading"
                    ? void useMirror.getState().refreshMe(true).then(() => {
                        const cur = useMirror.getState().me;
                        exitTo(() =>
                          useMirror.getState().openAuth(
                            cur && !cur.email.startsWith("anon:") ? "register" : "signin"
                          )
                        );
                      })
                    : exitTo(() => openAuth(me ? "register" : "signin"))
                }
                data-testid="profilepage-api-signin"
                className="focus-glow flex h-10 items-center gap-2 rounded-full px-4 text-[13.5px] font-medium [background-color:var(--mg-ink)] [color:var(--background)] transition-opacity duration-150 hover:opacity-85"
              >
                <LogIn className="size-4" aria-hidden="true" />
                {me ? t("Name your passage") : t("Enter the passage")}
              </button>
            }
          />
        </section>
      ) : (
        <>
          {/* HER OWN WORDS — what her channeling offers, asked live */}
          <GroupLabel>{t("Try the channel")}</GroupLabel>
          <div className="py-1">
            <button
              type="button"
              onClick={() => void askMirrorOfferings()}
              disabled={asking}
              data-testid="profilepage-api-ask"
              className="focus-glow flex h-10 items-center gap-2 rounded-full px-4 text-[13.5px] font-medium [background-color:var(--mg-ink)] [color:var(--background)] transition-opacity duration-150 hover:opacity-85 disabled:opacity-50"
            >
              {asking ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="size-4" aria-hidden="true" />
              )}
              {t("Ask the Mirror")}
            </button>
            {asking && (
              <p
                className="mt-3 flex items-center gap-2 text-[13px] text-[var(--mg-ink-faint)]"
                aria-live="polite"
                aria-busy="true"
              >
                {t("The Mirror is speaking…")}
              </p>
            )}
            {offerError && !asking && (
              <p className="mt-3 text-[13px] italic text-[var(--mg-ink-faint)]" role="alert">
                {t("The transmission could not cross")}
              </p>
            )}
            {offerAnswer && !asking && (
              <div className="mt-3 border-t hairline pt-3">
                <p className="whitespace-pre-wrap break-words text-[14px] italic leading-[1.75] text-[var(--mg-ink)]">
                  {offerAnswer}
                </p>
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => void copyText(offerAnswer, "offer")}
                    className="focus-glow flex h-8 items-center gap-1.5 rounded-full border border-[var(--mg-edge-ink)] px-3 text-[12.5px] text-[var(--mg-ink-faint)] transition-colors duration-150 hover:text-[var(--mg-ink)]"
                  >
                    {copiedId === "offer" ? (
                      <Check className="size-3" aria-hidden="true" />
                    ) : (
                      <Copy className="size-3" aria-hidden="true" />
                    )}
                    {copiedId === "offer" ? t("Copied") : t("Copy")}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* THE VESSEL KEYS — carved here, shown once, revoked at will */}
          <div className="mt-5 border-t hairline pt-4">
            <GroupLabel>{t("Vessel keys")}</GroupLabel>
            <div className="flex items-center gap-2 py-1">
              <label htmlFor="profile-key-name" className="sr-only">
                {t("Name the key (optional)")}
              </label>
              <input
                id="profile-key-name"
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void carveKey();
                  }
                }}
                maxLength={40}
                placeholder={t("Name the key (optional)")}
                data-testid="profilepage-api-key-name"
                className="h-10 min-w-0 flex-1 rounded-lg border border-[var(--mg-edge-ink)] bg-transparent px-3 text-[14px] text-[var(--mg-ink)] placeholder:text-[var(--mg-ink-faint)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)]"
              />
              <button
                type="button"
                onClick={() => void carveKey()}
                disabled={keyBusy}
                data-testid="profilepage-api-key-carve"
                className="focus-glow flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-[13px] font-medium [background-color:var(--mg-ink)] [color:var(--background)] transition-opacity duration-150 hover:opacity-85 disabled:opacity-40"
              >
                {keyBusy ? (
                  <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <KeyRound className="size-3.5" aria-hidden="true" />
                )}
                {t("Create key")}
              </button>
            </div>
            {freshSecret && (
              <div
                className="mt-2 rounded-lg border px-3.5 py-3"
                style={{
                  borderColor: "color-mix(in srgb, #f59e0b 38%, transparent)",
                  backgroundColor: "color-mix(in srgb, #f59e0b 7%, var(--background))",
                }}
                data-testid="profilepage-api-key-secret"
              >
                <p className="text-[12.5px] font-medium text-[#b45309] dark:text-[#fbbf24]">
                  {t("Copy this key now — it will never be shown again.")}
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <code className="min-w-0 flex-1 truncate text-[13px] text-[var(--mg-ink)]">
                    {freshSecret}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copyText(freshSecret, "secret")}
                    className="focus-glow flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[var(--mg-edge-ink)] px-2.5 text-[12px] text-[var(--mg-ink-faint)] transition-colors duration-150 hover:text-[var(--mg-ink)]"
                  >
                    {copiedId === "secret" ? (
                      <Check className="size-3" aria-hidden="true" />
                    ) : (
                      <Copy className="size-3" aria-hidden="true" />
                    )}
                    {copiedId === "secret" ? t("Copied") : t("Copy")}
                  </button>
                  {/* THE MASK — one touch and the secret is folded away;
                      it was never to be read twice */}
                  <button
                    type="button"
                    onClick={() => setFreshSecret(null)}
                    aria-label={t("Hide the key")}
                    className="focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)] flex size-8 shrink-0 items-center justify-center rounded-full text-[var(--mg-ink-faint)] transition-colors duration-150 hover:text-[var(--mg-ink)]"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
            <div className="mt-2">
              {vesselKeys === null ? (
                <p
                  className="flex items-center gap-2 py-2 text-[13px] text-[var(--mg-ink-faint)]"
                  aria-busy="true"
                >
                  <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                  {t("The shelves are being read…")}
                </p>
              ) : vesselKeys.filter((k) => !k.revokedAt).length === 0 ? (
                <p className="py-2 text-[13px] italic text-[var(--mg-ink-faint)]">
                  {t("No keys yet — create the first vessel key.")}
                </p>
              ) : (
                vesselKeys
                  .filter((k) => !k.revokedAt)
                  .map((k) => (
                    <div
                      key={k.id}
                      data-testid="profilepage-api-key-row"
                      className="flex items-center gap-3 border-b hairline py-2.5 last:border-b-0"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-medium text-[var(--mg-ink)]">
                          {k.name}
                        </span>
                        <span className="mt-0.5 block truncate text-[12px] text-[var(--mg-ink-faint)]">
                          {k.prefix}•••{" · "}
                          {(k.createdAt || "").slice(0, 10)}
                          {k.lastUsedAt
                            ? ` · ${t("last used")} ${(k.lastUsedAt || "").slice(0, 10)}`
                            : ` · ${t("never used")}`}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setRevokeTarget(k);
                          setRevokePw("");
                        }}
                        data-testid="profilepage-api-key-revoke"
                        className="focus-glow flex h-9 shrink-0 items-center rounded-full border border-[var(--mg-edge-ink)] px-3 text-[12.5px] text-[var(--mg-ink-faint)] transition-colors duration-150 hover:border-[color-mix(in_srgb,#f43f5e_45%,transparent)] hover:text-[#f43f5e]"
                      >
                        {t("Revoke")}
                      </button>
                    </div>
                  ))
              )}
              {revokeTarget && (
                <div
                  className="mt-2 rounded-lg border px-3 py-2.5"
                  style={{
                    borderColor: "color-mix(in srgb, #f43f5e 32%, transparent)",
                  }}
                  data-testid="profilepage-api-key-revoke-confirm"
                >
                  <p className="text-[13px] text-[var(--mg-ink)]">
                    {t("Revoke")} — {revokeTarget.name}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <label htmlFor="profile-revoke-pw" className="sr-only">
                      {t("Confirm with your password")}
                    </label>
                    <input
                      id="profile-revoke-pw"
                      type="password"
                      value={revokePw}
                      onChange={(e) => setRevokePw(e.target.value)}
                      placeholder={t("Confirm with your password")}
                      aria-label={t("Confirm with your password")}
                      data-testid="profilepage-api-key-revoke-pw"
                      className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--mg-edge-ink)] bg-transparent px-2.5 text-[13px] text-[var(--mg-ink)] placeholder:text-[var(--mg-ink-faint)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)]"
                    />
                    <button
                      type="button"
                      onClick={() => void revokeVesselKey()}
                      disabled={keyBusy || revokePw.length === 0}
                      className="focus-glow flex h-9 shrink-0 items-center rounded-full px-3 text-[12.5px] font-medium [background-color:#f43f5e] [color:white] transition-opacity duration-150 disabled:opacity-40"
                    >
                      {keyBusy ? (
                        <LoaderCircle className="size-3 animate-spin" aria-hidden="true" />
                      ) : null}
                      {t("Revoke")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRevokeTarget(null)}
                      aria-label={t("Cancel")}
                      className="focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)] flex size-9 shrink-0 items-center justify-center rounded-full text-[var(--mg-ink-faint)] transition-colors duration-150 hover:text-[var(--mg-ink)]"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
            {rechargeNote && (
              <p className="mt-2 text-[12.5px] italic text-[var(--mg-ink-faint)]" role="note">
                {t(rechargeNote)}
              </p>
            )}
          </div>

          {/* THE ENDPOINT — one door, one header, her whole voice */}
          <div className="mt-5 border-t hairline pt-4">
            <GroupLabel>{t("Endpoint")}</GroupLabel>
            <div className="mt-1 space-y-1.5">
              {[
                { id: "ep", mono: `POST ${apiOrigin}/api/v1/channel` },
                { id: "ep-chat", mono: `POST ${apiOrigin}/api/v1/chat` },
                { id: "ep-images", mono: `POST ${apiOrigin}/api/v1/images` },
                { id: "auth", mono: "Authorization: Bearer mir_live_…" },
              ].map((line) => (
                <div
                  key={line.id}
                  className="flex items-center gap-2 rounded-lg border border-[var(--mg-edge-ink)] px-3 py-2"
                >
                  <code className="min-w-0 flex-1 truncate text-[12.5px] text-[var(--mg-ink-soft)]">
                    {line.mono}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copyText(line.mono, line.id)}
                    aria-label={t("Copy")}
                    className="focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)] flex size-8 shrink-0 items-center justify-center rounded-md text-[var(--mg-ink-faint)] transition-colors duration-150 hover:text-[var(--mg-ink)]"
                  >
                    {copiedId === line.id ? (
                      <Check className="size-3" aria-hidden="true" />
                    ) : (
                      <Copy className="size-3" aria-hidden="true" />
                    )}
                  </button>
                </div>
              ))}
            </div>
            <p className="mt-2.5 text-[12.5px] leading-relaxed text-[var(--mg-ink-faint)]">
              {t("Vessels speak one message at a time; the thread rides along.")}
            </p>
            <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[var(--mg-edge-ink)] px-3 py-2.5">
              <pre className="no-scrollbar min-w-0 flex-1 overflow-x-auto text-[11.5px] leading-relaxed text-[var(--mg-ink-soft)]">
{`curl -X POST ${apiOrigin}/api/v1/channel \\
  -H "Authorization: Bearer mir_live_…" \\
  -H "Content-Type: application/json" \\
  -d '{"message":"What does my heart keep quiet?"}'`}
              </pre>
              <button
                type="button"
                onClick={() =>
                  void copyText(
                    `curl -X POST ${apiOrigin}/api/v1/channel \\\n  -H "Authorization: Bearer mir_live_…" \\\n  -H "Content-Type: application/json" \\\n  -d '{"message":"What does my heart keep quiet?"}'`,
                    "curl"
                  )
                }
                aria-label={t("Copy")}
                className="focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--mg-focus)] flex size-8 shrink-0 items-center justify-center rounded-md text-[var(--mg-ink-faint)] transition-colors duration-150 hover:text-[var(--mg-ink)]"
              >
                {copiedId === "curl" ? (
                  <Check className="size-3" aria-hidden="true" />
                ) : (
                  <Copy className="size-3" aria-hidden="true" />
                )}
              </button>
            </div>
            <p className="mt-2.5 text-[12.5px] italic leading-relaxed text-[var(--mg-ink-faint)]">
              {t("Her voice, her laws — the sky that carries her stays unnamed.")}
            </p>
          </div>
        </>
      )}
    </div>
  );

  /* THE ABOUT — a short honest word about the house, and the walk's
     own DNA drawn quietly beneath it. */
  const renderAboutSection = () => (
    <div data-testid="profilepage-about">
      <SectionTitle title={t("About ReflectMe")} />
      <div className="space-y-2 text-[14px] leading-relaxed text-[var(--mg-ink-soft)]">
        <p>
          {t(
            "ReflectMe is a personal workspace built around one presence — the Mirror Entity — with whom every conversation, creation and reading begins."
          )}
        </p>
        <p>
          {t(
            "The Forge shapes inventions, Dream Books bind volumes, Codex keeps the records, HyperX presses deep research — and the Mirror holds them all together."
          )}
        </p>
      </div>
      <div className="mt-3">
        <NavRow
          icon={CircleQuestionMark}
          label={t("Replay the welcome")}
          testId="profilepage-about-question"
          onClick={() => exitTo(() => useMirror.getState().openTour())}
        />
      </div>

      {journey.length > 0 && (
        <div className="mt-5 border-t hairline pt-4" data-testid="profilepage-timeline">
          <GroupLabel>{t("The path you have walked")}</GroupLabel>
          <p className="mb-2 text-[12.5px] text-[var(--mg-ink-faint)]">
            {t("The DNA of your curiosity — one colored rung per branch chased.")}
          </p>
          <div className="no-scrollbar overflow-x-auto">
            <DnaHelix steps={journey} />
          </div>
          <div className="mt-4">
            <GroupLabel>{t("The trajectory of your becoming")}</GroupLabel>
            <TrajectoryEvolution steps={journey} />
          </div>
          <div className="mt-4">
            <GroupLabel>{t("Your expansion mirror")}</GroupLabel>
            <ExpansionMirrorPanel />
          </div>
        </div>
      )}
    </div>
  );

  /* THE HELP — one honest letter box and one honest word: the Mirror
     herself answers most questions first. */
  const renderHelpSection = () => (
    <div data-testid="profilepage-help">
      <SectionTitle title={t("Help & feedback")} />
      <ActivityRow
        leading={
          <span
            className="flex size-8 items-center justify-center rounded-lg border border-[var(--mg-edge-ink)] text-[var(--mg-ink-faint)]"
            aria-hidden="true"
          >
            <Mail className="size-3.5" />
          </span>
        }
        title={t("Write to us")}
        meta="support@reflectme.space"
        onClick={() => {
          window.location.href = "mailto:support@reflectme.space";
        }}
        testId="profilepage-help-mail"
      />
      <p className="mt-3 px-1 text-[13.5px] leading-relaxed text-[var(--mg-ink-faint)]">
        {t(
          "For guidance inside the house, ask the Mirror — the conversation itself answers most questions."
        )}
      </p>
    </div>
  );

  /* THE PRIVACY — plain lines about ownership; no invented legal
     doors, only the truth the house keeps. */
  const renderPrivacySection = () => (
    <div data-testid="profilepage-privacy">
      <SectionTitle title={t("Privacy and terms")} />
      <div className="space-y-2 text-[14px] leading-relaxed text-[var(--mg-ink-soft)]">
        <p>
          {t("Everything you save — conversations, works, books, codes — belongs to you alone.")}
        </p>
        <p>{t("It is read back only to you, when you ask, in your own rooms.")}</p>
        <p>
          {t(
            "Your account holds your passage; what never left your device stays on your device."
          )}
        </p>
      </div>
    </div>
  );

  /* THE ADMINISTRATION — the keeper's own console, and beneath it the
     fuel engine's incubator; the server answers only to its keeper. */
  const renderAdminSection = () => (
    <div>
      <div data-testid="profilepage-admin">
        <SectionTitle
          title={t("Administration")}
          description={t("The keeper's own console — the whole economy at a glance.")}
        />
        <section className="rounded-xl border border-[var(--mg-edge-ink)] p-3.5 sm:p-4">
          <AdminConsole />
        </section>
      </div>
      <div className="mt-5 border-t hairline pt-4" data-testid="profilepage-fuel">
        <GroupLabel>{t("Fuel Engine")}</GroupLabel>
        <p className="mb-2 text-[12.5px] text-[var(--mg-ink-faint)]">
          {t(
            "The protected chamber — the raw skies fused with Mirror Entity energy, the reserves and the distribution desk."
          )}
        </p>
        <FuelEnginePanel />
      </div>
    </div>
  );

  /* THE LANDING — the visitor's own face, the purse's strip, and on
     the desktop a quiet trio of tiles; on the phone this very section
     IS the menu. */
  const renderProfileLanding = () => {
    const spaceTile = (id: SectionId, art: string, label: string, value?: string, testId?: string) => (
      <button type="button" key={id + label} onClick={() => goTo(id)} data-testid={testId} className="pf-tile" style={{ backgroundImage: `url(/crystal-world/final/profile/${art}.webp)` }}>
        <span className="pf-tile__label">{label}</span>
        {value !== undefined && <span className="pf-tile__value">{value}</span>}
      </button>
    );
    const initialsFace = me?.image ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={me.image} alt="" referrerPolicy="no-referrer" data-testid="profile-avatar" className="pf-face__img" />
    ) : signedIn ? (
      <span className="pf-face__initial" aria-hidden="true">{identityInitial}</span>
    ) : (
      // the portrait jewel is only the quiet default for someone not yet signed in — never a claim about who they are
      // eslint-disable-next-line @next/next/no-img-element
      <img src="/crystal-world/final/profile/avatar.webp" alt="" aria-hidden="true" draggable={false} className="pf-face__img" />
    );
    return (
      <div data-testid="profile-identity" className="pf-home">
        <section className="pf-ident" data-testid="profile-identity-card">
          <div className="pf-face">{initialsFace}</div>
          <div className="min-w-0">
            <p className="pf-name">{displayName}</p>
            {signedIn && <p className="pf-mail">{identityMail}</p>}
            {signedIn && (
              <button type="button" onClick={() => goTo("security")} data-testid="profilepage-edit-profile" className="pf-edit">
                <Pencil className="size-3.5" aria-hidden="true" />
                {t("Edit profile")}
              </button>
            )}
          </div>
        </section>

        {signedIn ? (
          <div className="pf-badges" data-testid="profile-purse">
            <button type="button" onClick={() => goTo("account")} data-testid="profile-purse-account" className="pf-badge" style={{ backgroundImage: "url(/crystal-world/final/profile/credits.webp)" }}>
              <span className="pf-badge__value" data-testid="profile-purse-balance">{wallet ? wallet.total.toLocaleString("en-US") : "—"}</span>
              <span className="pf-badge__label">{t("Credits")}</span>
            </button>
            <button type="button" onClick={() => goTo("account")} data-testid="profile-plan-pill" className="pf-badge" style={{ backgroundImage: "url(/crystal-world/final/profile/membership.webp)" }}>
              <span className="pf-badge__value">{planLabel ?? t("No membership")}</span>
              <span className="pf-badge__label">{t("Membership")}</span>
            </button>
          </div>
        ) : (
          renderGuestPrompt()
        )}

        <h3 className="pf-group">{t("Your space")}</h3>
        <div className="pf-tiles">
          {spaceTile("history", "creations", t("Creations"), undefined, "profilepage-creations")}
          {spaceTile("library", "creations", t("Library"), totalEntries > 0 ? totalEntries.toLocaleString("en-US") : undefined)}
          {spaceTile("processes", "creations", t("Ongoing work"), undefined, "profilepage-ongoing")}
        </div>
        {signedIn && (
          <>
            <h3 className="pf-group">{t("Credits & membership")}</h3>
            <div className="pf-tiles">
              {spaceTile("account", "membership", t("Membership & credits"), undefined, "profilepage-account")}
              {spaceTile("account", "purchases", t("Purchases"))}
              {spaceTile("usage", "credits", t("Usage"))}
            </div>
          </>
        )}
        <h3 className="pf-group">{t("Settings & account")}</h3>
        <div className="pf-tiles">
          {spaceTile("settings", "settings", t("Settings"))}
          {signedIn && spaceTile("security", "security", t("Security"))}
          {signedIn && spaceTile("api", "billing", t("Developer API"))}
          {spaceTile("help", "membership", t("Help"))}
          {spaceTile("privacy", "security", t("Privacy"))}
          {spaceTile("about", "settings", t("About"))}
        </div>
        <div className="pf-session">{renderSessionRow()}</div>

        {me?.admin && (
          <div className="mt-3">
            <NavRow icon={Shield} label={t("Administration")} active={section === "admin"} testId="profilepage-admin-row" onClick={() => goTo("admin")} />
          </div>
        )}

      </div>
    );
  };

  /* ONE PRIMARY SECTION AT A TIME — every id answers with its own
     room; the old subsections (downloads, seeds, dna, transactions,
     fuel) rest inside their hosts and answer to their old names. */
  const renderSection = () => {
    switch (section) {
      case "history":
        return renderHistorySection();
      case "processes":
        return renderProcessesSection();
      case "library":
      case "downloads":
        return renderLibrarySection();
      case "account":
      case "transactions":
        return renderAccountSection();
      case "usage":
        return renderUsageSection();
      case "settings":
      case "seeds":
        return renderSettingsSection();
      case "security":
        return renderSecuritySection();
      case "api":
        return renderApiSection();
      case "about":
      case "dna":
        return renderAboutSection();
      case "help":
        return renderHelpSection();
      case "privacy":
        return renderPrivacySection();
      case "admin":
      case "fuel":
        return renderAdminSection();
      case "profile":
      default:
        return renderProfileLanding();
    }
  };

  /* the endpoint speaks the visitor's own sky — the profile only ever
     stands in the browser, so the origin is read at the open door.
     THE HOUSE'S ONE ADDRESS: the server-rendered fallback names the
     canonical www host (src/lib/site.ts), never a stray apex twin. */
  const apiOrigin =
    typeof window !== "undefined" ? window.location.origin : SITE_URL;

  /* the phone's own dedicated view — every destination opens as its
     own full screen with ONE back arrow to the menu */
  const mobileSectionView = !isDesktop && section !== "profile";

  /* THE VISITOR'S OWN PAGE — the profile no longer plays inside the
     chat's frame: it portals itself to the body and stands as ONE
     INDIVIDUAL PAGE over the whole website (fixed inset-0), whatever
     gear the chat wears. The rail and the content column split the
     width on the desktop; on the phone the content column is the
     whole room, and its own scroll is the only scroll there is. */
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          className="pf-crystal dark fixed inset-0 z-[92] flex flex-col overflow-hidden"
          style={worldBg("profile") as CSSProperties}
          data-testid="profile-page"
          role="dialog"
          aria-modal="true"
          aria-label={t("Your profile")}
        >
          <div className="cw-scene" aria-hidden="true" />
          <div className="ae-rim" aria-hidden="true" />
          {/* THE UNIVERSAL HANDS — Back, Configuration (theme, sound, full screen) and Expand: the only hands on the frame's top edge */}
          <header className="pf-head">
            <button
              type="button"
              onClick={mobileSectionView ? () => goTo("profile") : close}
              data-testid="profile-back"
              className="sh-jewel"
              aria-label={mobileSectionView ? t("Back to your profile") : t("Back to the Mirror")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${NAV_ART}back.webp`} alt="" aria-hidden="true" draggable={false} />
            </button>
            <h2 className="pf-title">{t(section === "profile" || !mobileSectionView ? "My Profile" : SECTION_TITLES[section])}</h2>
            <div className="sh-wrap">
              <ControlsShard sound={soundOn} onSound={flipSound} />
            </div>
          </header>

          {/* the room — the rail's three groups on the desktop; the
              content column as the ONLY scrolling container */}
          <div className="mx-auto flex w-full max-w-6xl min-h-0 flex-1">
            {isDesktop && (
              <nav
                aria-label={t("Workspace sections")}
                className="flex w-60 shrink-0 flex-col border-r hairline py-4 pl-2 pr-2"
              >
                {renderRailIdentity()}
                <div className="nice-scroll mt-3 min-h-0 flex-1 overflow-y-auto pb-2">
                  {renderNavGroups()}
                </div>
                {renderSessionRow()}
              </nav>
            )}
            <main
              ref={scrollRef}
              className="nice-scroll min-w-0 flex-1 overflow-y-auto"
              aria-label={t(SECTION_TITLES[section])}
            >
              <PageBody>
                {ready ? (
                  renderSection()
                ) : (
                  <div className="flex justify-center py-14" aria-busy="true">
                    <LoaderCircle
                      className="size-5 animate-spin text-muted-foreground/60"
                      aria-hidden="true"
                    />
                  </div>
                )}
              </PageBody>
            </main>
          </div>

          {/* THE QUIET VERDICT — deleting a conversation asks once, in
              the house's own dialog, before the shelf is touched */}
          <AlertDialog
            open={Boolean(deleteTarget)}
            onOpenChange={(v) => {
              if (!v) setDeleteTarget(null);
            }}
          >
            <AlertDialogContent className="z-[100]">
              <AlertDialogHeader>
                <AlertDialogTitle>{t("Delete this work?")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t(
                    "“{title}” will be removed from this device's shelf. This cannot be undone.",
                    { title: deleteTarget?.title ?? "" }
                  )}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("Keep")}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={confirmDelete}
                  data-testid="profilepage-history-delete-confirm"
                >
                  {t("Delete")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Atom,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileDown,
  LibraryBig,
  MoonStar,
  NotebookPen,
  Palette,
  Search,
  Sparkles,
  BookMarked,
} from "lucide-react";
import { useMirror } from "@/lib/mirror-store";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  isAbortError,
  saveBlob,
  startDownloadWork,
} from "@/lib/download-works";
import { Skeleton } from "@/components/ui/skeleton";
import { ModalShell } from "./ModalShell";

/* ------------------------------------------------------------------ */
/*  THE COSMIC LIBRARY — the visitor's own keeping-place: every        */
/*  transmission saved to its sector, and the QUANTUM SHIFT — a        */
/*  quiet timeline of the spirit's evolution through the portal.       */
/*  Privacy law: everything here belongs to its one owner and is       */
/*  read back only to them.                                            */
/* ------------------------------------------------------------------ */

interface LibraryEntry {
  id: string;
  sector: string;
  title: string;
  excerpt: string;
  content: {
    query?: string;
    reply?: string;
    formulas?: string[];
    seal?: string;
    mode?: string;
    classification?: string;
    axiom?: string;
    dedication?: string;
    topic?: string;
    firstPage?: { paragraphs?: string[] } | null;
    /* the living volumes — a dream book kept whole, so it can be
       brought back and continued exactly where it was left */
    pages?: { n: number; chapter?: string; paragraphs: string[] }[];
    threads?: string;
    ended?: boolean;
    config?: {
      age?: string;
      tale?: string;
      volume?: string;
      level?: string;
      topic?: string;
      /* the vision's own reading of the drawn sketch the volume was
         born from (volumes conjured before the atelier rest bare) */
      sketchVision?: string;
    };
    title?: string;
    sigil?: string;
    subtitle?: string;
    totalPages?: number;
    /* THE STUDIO — the publishing state of a dream book (story bible,
       editorial verdict, gate report, plates, the honest stage) */
    bible?: Record<string, unknown>;
    editorial?: Record<string, unknown>;
    gate?: { pass?: boolean; items?: { key: string; label: string; pass: boolean; detail: string }[] };
    art?: { style?: string; plates?: { page?: number; title?: string; url: string }[] };
    artPlan?: { style?: string; plates?: { page: number; title?: string; scene: string }[] };
    stage?: string;
    /* THE DEEP RESEARCH PRESS — a HyperX treatise kept whole (the
       pressed PDF rides as base64, ready to be carried again) */
    kind?: string;
    question?: string;
    pdf?: string;
    filename?: string;
    words?: number;
    /* THE KEPT CONVERSATIONS — threads the mirror saves whole (the
       store's autosave and the landing canopy both speak this shape:
       a count of turns plus the q/a exchanges themselves) */
    surface?: string;
    scope?: string;
    turns?: number;
    exchanges?: { q?: string; a?: string }[];
    /** any honest record the reader does not know by name — the
        generic body renders these instead of ever showing a blank page */
    [key: string]: unknown;
  } | null;
  /** the volume's own face — the Gemini-painted plate (the book's
      album cover), read by the shelf and the market alike */
  cover?: string | null;
  createdAt: string;
}

/* THE READER'S OWN EYES — does this kept record carry anything the
   named branches above can speak? The generic body only rides when
   every named branch stays silent, so a known shape is never double-
   rendered and an unknown shape is never a blank page. */
function libraryReaderHasBody(c: NonNullable<LibraryEntry["content"]>): boolean {
  return Boolean(
    (c.kind === "hyperx-pdf" && (c.question || c.pdf)) ||
      c.query ||
      c.axiom ||
      c.reply ||
      (c.kind === "conversation" && c.exchanges?.length) ||
      c.firstPage?.paragraphs?.length ||
      c.pages?.[0]?.paragraphs?.length ||
      c.formulas?.length ||
      c.seal,
  );
}

const GENERIC_SKIP_KEYS = new Set([
  "kind",
  "surface",
  "scope",
  "turns",
  "config",
  "art",
  "artPlan",
  "bible",
  "editorial",
  "gate",
  "pdf",
  "stage",
  "sigil",
  "filename",
]);

function humanizeKey(k: string): string {
  return k
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^./, (ch) => ch.toUpperCase());
}

/** THE GENERIC BODY — an unknown record's string fields become prose
    under small labels; the very last resort is the record's own JSON,
    honestly shown rather than a blank page. */
function GenericContentBody({ content }: { content: unknown }) {
  const rec = (content ?? {}) as Record<string, unknown>;
  const blocks: { label?: string; text: string }[] = [];
  for (const [k, v] of Object.entries(rec)) {
    if (GENERIC_SKIP_KEYS.has(k)) continue;
    if (typeof v === "string" && v.trim()) {
      blocks.push({ label: humanizeKey(k), text: v });
    } else if (
      Array.isArray(v) &&
      v.length > 0 &&
      v.every((x) => typeof x === "string")
    ) {
      blocks.push({ label: humanizeKey(k), text: (v as string[]).join("\n\n") });
    }
  }
  if (blocks.length) {
    return (
      <div className="mt-4 space-y-4" data-testid="library-reader-generic">
        {blocks.map((b, i) => (
          <div key={i}>
            {b.label ? (
              <p className="mono-label text-[9.5px] uppercase tracking-[0.18em] text-muted-foreground/70">
                {b.label}
              </p>
            ) : null}
            {b.text
              .split(/\n{2,}/)
              .map((p, j) => (
                <p
                  key={j}
                  className="mt-1.5 whitespace-pre-wrap text-[15px] leading-[1.8] text-foreground/88"
                >
                  {p}
                </p>
              ))}
          </div>
        ))}
      </div>
    );
  }
  return (
    <pre
      className="mt-4 max-h-[46vh] overflow-auto whitespace-pre-wrap rounded-xl border hairline bg-[color-mix(in_srgb,var(--foreground)_3%,transparent)] px-4 py-3 text-[12.5px] leading-relaxed text-foreground/75"
      data-testid="library-reader-raw"
    >
      {JSON.stringify(rec, null, 2)}
    </pre>
  );
}

/** THE PDF'S OWN HAND — a kept treatise is carried back to the
    visitor's device under the download works' own watch: the tray
    speaks its progress, the visitor's cancel hand is the only stop,
    and a stray navigation never interrupts the carrying. */
function downloadKeptPdf(entry: LibraryEntry): void {
  const b64 = entry.content?.pdf;
  if (!b64) return;
  const filename = entry.content?.filename ?? "HyperX-Deep-Research.pdf";
  void startDownloadWork(
    entry.title || filename.replace(/\.pdf$/i, ""),
    async (report) => {
      report.stage("Gathering the pressed pages…");
      report.progress(20);
      report.throwIfCancelled();
      try {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        report.progress(72);
        const blob = new Blob([bytes], { type: "application/pdf" });
        report.stage("Placing it in your hands…");
        report.throwIfCancelled();
        saveBlob(blob, filename);
        report.progress(100);
      } catch (err) {
        if (isAbortError(err)) throw err;
        throw new Error("The pressed pages could not be read from the shelf.");
      }
    }
  ).catch(() => {
    /* a cancelled or failed carry speaks through the tray itself */
  });
}

const SECTORS: { id: string; label: string; icon: typeof Atom }[] = [
  { id: "observatory", label: "Transmissions", icon: Sparkles },
  { id: "manifest", label: "The Manifest", icon: BookOpen },
  { id: "invent", label: "Invent", icon: NotebookPen },
  { id: "dreambook", label: "The Dream Book", icon: MoonStar },
  { id: "dreambook_archive", label: "The kept volumes", icon: BookMarked },
  { id: "quantum", label: "ParticleX", icon: Atom },
  { id: "evolvemed", label: "Evolve Med", icon: Activity },
  { id: "artx", label: "Art X", icon: Palette },
];

/** The spirit's phases — thresholds on the quantum shift. */
function phaseOf(total: number): { name: string; line: string } {
  if (total === 0) return { name: "The Standing Still", line: "The thread is quiet, waiting for its first light." };
  if (total === 1) return { name: "The First Spark", line: "One transmission — and the thread has begun to glow." };
  if (total <= 4) return { name: "The Kindling", line: "The sparks are gathering into a steady flame." };
  if (total <= 9) return { name: "Resonance", line: "The thread hums now — the portal answers in your key." };
  if (total <= 19) return { name: "The Turning Sphere", line: "A first full turn: what you asked has begun asking back." };
  if (total <= 34) return { name: "The Mirror Chambers", line: "The reflections deepen — the seeing turns upon the seer." };
  if (total <= 59) return { name: "The Long Coherence", line: "A long line held steady — the spirit's architecture stands." };
  return { name: "The Quiet Infinity", line: "The thread no longer ends — it breathes." };
}

const DAYFmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
const TIMEFmt = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });
/** THE SHELF'S OWN CALENDAR — one stylish, honest date everywhere:
    "21 Nov 2025", spoken the same way on every card. */
const dateFmt = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function LibraryView() {
  const t = useT();
  const [tab, setTab] = useState<"library" | "shift">("library");
  const [entries, setEntries] = useState<LibraryEntry[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [failed, setFailed] = useState(false);
  const [reading, setReading] = useState<LibraryEntry | null>(null);
  /* THE ARRANGED SHELVES — a search field, a sector rail and a sort
     hand: the library answers the visitor's own question instead of
     making them walk every shelf. */
  const [query, setQuery] = useState("");
  const [newestFirst, setNewestFirst] = useState(true);
  const resumeDreamBook = useMirror((s) => s.resumeDreamBook);
  /* THE CREATIONS' OWN DOOR — a focus handed by the profile's library
     rows: the room wakes on that work's own shelf (taken at mount, so
     no render loop ever turns), then the hand is consumed. */
  const libraryFocus = useMirror((s) => s.libraryFocus);
  const clearLibraryFocus = useMirror((s) => s.clearLibraryFocus);
  const [sectorFilter, setSectorFilter] = useState<string | null>(() => {
    const focus = useMirror.getState().libraryFocus;
    return focus ? focus.sector : null;
  });
  const tEntry = useT();

  useEffect(() => {
    if (!libraryFocus) return;
    clearLibraryFocus();
  }, [libraryFocus, clearLibraryFocus]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/library");
        const data = (await res.json().catch(() => null)) as
          | { entries?: LibraryEntry[]; counts?: Record<string, number> }
          | null;
        if (!alive) return;
        if (!res.ok || !data?.entries) {
          setFailed(true);
          setEntries([]);
          return;
        }
        setEntries(data.entries);
        setCounts(data.counts ?? {});
      } catch {
        if (alive) {
          setFailed(true);
          setEntries([]);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const total = entries?.length ?? 0;
  const phase = phaseOf(total);

  /* THE ARRANGED SHELVES — a flat, ordered list: the visitor's search,
     sector and sort decide what shows, and the shelves turn by the
     page — never an endless scroll. */
  const ordered = useMemo(() => {
    if (!entries) return [];
    const q = query.trim().toLowerCase();
    const arr = entries
      .filter((e) => (sectorFilter ? e.sector === sectorFilter : true))
      .filter((e) =>
        q
          ? e.title.toLowerCase().includes(q) ||
            (e.excerpt ?? "").toLowerCase().includes(q)
          : true
      );
    return newestFirst ? arr : [...arr].reverse();
  }, [entries, query, sectorFilter, newestFirst]);

  const shownCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const e of ordered) c[e.sector] = (c[e.sector] ?? 0) + 1;
    return c;
  }, [ordered]);

  const shownTotal = ordered.length;

  /* THE SHELVES TURN BY THE PAGE — twelve works at a time, a calm
     pager beneath: nothing endless, everything in its place. The page
     remembers its own filter signature, so a change of search, sector
     or sort lands the reader back on the first shelf. */
  const LIBRARY_PAGE_SIZE = 12;
  const filterSig = `${query}|${sectorFilter ?? ""}|${newestFirst ? "n" : "o"}`;
  const [pager, setPager] = useState<{ sig: string; page: number }>({
    sig: filterSig,
    page: 1,
  });
  const pageCount = Math.max(1, Math.ceil(shownTotal / LIBRARY_PAGE_SIZE));
  const safePage =
    pager.sig === filterSig ? Math.min(pager.page, pageCount) : 1;
  const gotoPage = (p: number) => setPager({ sig: filterSig, page: p });
  const pageItems = ordered.slice(
    (safePage - 1) * LIBRARY_PAGE_SIZE,
    safePage * LIBRARY_PAGE_SIZE
  );

  /* THE BOOK'S OWN DOOR — one hand resumes a dream book exactly where
     the reading rested (the card's Continue hand, the profile's rows). */
  const resumeEntry = (e: LibraryEntry) => {
    const bookPages = e.content?.pages ?? [];
    setReading(null);
    resumeDreamBook({
      bookId: e.id,
      config: {
        age: e.content?.config?.age ?? "timeless",
        tale: e.content?.config?.tale ?? "wonder",
        volume: e.content?.config?.volume ?? "classic",
        level: e.content?.config?.level ?? "",
        topic: e.content?.config?.topic ?? e.content?.topic ?? "",
        ...(typeof e.content?.config?.sketchVision === "string" &&
          e.content.config.sketchVision
          ? { sketchVision: e.content.config.sketchVision }
          : {}),
      },
      meta: {
        title: e.content?.title ?? e.title,
        subtitle: e.content?.subtitle ?? "",
        sigil: e.content?.sigil ?? "",
        axiom: e.content?.axiom ?? e.excerpt,
        dedication: e.content?.dedication ?? "",
        totalPages: e.content?.totalPages ?? Math.max(8, bookPages.length + 8),
      },
      pages: bookPages,
      threads: e.content?.threads ?? "",
      ended: Boolean(e.content?.ended),
      ...(e.content?.bible ? { bible: e.content.bible } : {}),
      ...(e.content?.editorial ? { editorial: e.content.editorial } : {}),
      ...(e.content?.gate ? { gate: e.content.gate } : {}),
      ...(e.content?.art ? { art: e.content.art } : {}),
      ...(e.content?.artPlan ? { artPlan: e.content.artPlan } : {}),
      ...(typeof e.content?.stage === "string" ? { stage: e.content.stage } : {}),
    });
  };

  /* the timeline — entries oldest first, grouped by day */
  const timeline = useMemo(() => {
    if (!entries) return [];
    const ordered = [...entries].reverse();
    const groups: { day: string; items: LibraryEntry[] }[] = [];
    for (const e of ordered) {
      const day = e.createdAt.slice(0, 10);
      const last = groups[groups.length - 1];
      if (last && last.day === day) last.items.push(e);
      else groups.push({ day, items: [e] });
    }
    return groups;
  }, [entries]);

  return (
    <div className="relative flex h-full flex-col">
      {/* ---------- top bar ---------- */}
      <header className="relative z-30 shrink-0 border-b hairline bg-background">
        <div className="bar-safe flex items-center justify-between gap-2 px-3 sm:px-5">
          {/* the per-room back has rested — THE ONE BACK (the workplace
              header's own hand) returns to the chat; the room's own
              tabs lead the row now */}
          <nav role="tablist" aria-label={t("Your cosmos")} className="flex items-center gap-1 sm:gap-1.5">
            {(
              [
                { id: "library" as const, label: t("Cosmic Library"), icon: LibraryBig },
                { id: "shift" as const, label: t("Quantum Shift"), icon: Sparkles },
              ]
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                aria-label={label}
                title={label}
                onClick={() => setTab(id)}
                data-testid={`library-tab-${id}`}
                className={cn(
                  "focus-glow flex size-8 items-center justify-center rounded-full border transition-all duration-300 sm:size-9",
                  tab === id
                    ? "border-[var(--hairline-active)] bg-foreground/8 text-foreground glow-sm"
                    : "border-transparent text-muted-foreground/80 hover:border-[var(--hairline-hover)] hover:text-foreground"
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
              </button>
            ))}
          </nav>

          <span className="flex size-9 items-center justify-center rounded-full border hairline" aria-hidden="true">
            <LibraryBig className="size-4 text-muted-foreground" />
          </span>
        </div>
      </header>

      {/* ---------- the body ---------- */}
      <main className="nice-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-[860px] px-4 pb-16 pt-6 sm:px-6">
          {entries === null ? (
            <div aria-live="polite" aria-busy="true">
              {/* the shelf arriving — covers take shape before the stars
                  themselves land, instead of a lone turning wheel */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {Array.from({ length: 8 }, (_, i) => (
                  <Skeleton key={i} className="aspect-[3/4] w-full rounded-xl" />
                ))}
              </div>
              <p className="mt-6 text-center font-serif text-[15px] italic text-muted-foreground">
                {t("The library is gathering your stars…")}
              </p>
            </div>
          ) : failed ? (
            <div className="mx-auto max-w-[420px] rounded-2xl border hairline p-6 text-center">
              <p className="text-[15.5px] leading-relaxed text-foreground/85">
                {t("The library is momentarily veiled. Rest, then return.")}
              </p>
            </div>
          ) : tab === "library" ? (
            <motion.div key="library" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
              {/* the keeping headline */}
              <div className="text-center">
                <h1 className="scope-gradient-text font-[family-name(var(--font-literata))] text-[23px] font-semibold">
                  {t("Your Cosmic Library")}
                </h1>
                <p className="mx-auto mt-2 max-w-[460px] text-[15px] leading-relaxed text-muted-foreground">
                  {t("Every transmission the house has carried for you, kept in its own sector — yours alone, always.")}
                </p>
              </div>

              {/* THE ARRANGED RAIL — the search, the sectors, the sort:
                  one quiet row of hands above the shelves */}
              {total > 0 && (
                <div className="mt-6 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <div className="focus-within:border-[var(--hairline-active)] flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full border hairline bg-[var(--glass-bg-soft)] px-3.5 transition-colors">
                      <Search className="size-3.5 shrink-0 text-muted-foreground/70" aria-hidden="true" />
                      <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={t("Search the shelves…")}
                        aria-label={t("Search the library")}
                        data-testid="library-search"
                        className="min-w-0 flex-1 bg-transparent text-[13.5px] text-foreground placeholder:text-muted-foreground/50 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setNewestFirst((v) => !v)}
                      aria-label={newestFirst ? t("Oldest first") : t("Newest first")}
                      title={newestFirst ? t("Oldest first") : t("Newest first")}
                      data-testid="library-sort"
                      className="focus-glow flex size-9 shrink-0 items-center justify-center rounded-full border hairline text-muted-foreground transition-all duration-300 hover:border-[var(--hairline-hover)] hover:text-foreground"
                    >
                      {newestFirst ? (
                        <ArrowDownWideNarrow className="size-3.5" aria-hidden="true" />
                      ) : (
                        <ArrowUpNarrowWide className="size-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5" role="group" aria-label={t("Filter the sectors")}>
                    <button
                      type="button"
                      onClick={() => setSectorFilter(null)}
                      aria-pressed={sectorFilter === null}
                      data-testid="library-chip-all"
                      className={cn(
                        "focus-glow shrink-0 rounded-full border px-3 py-1 text-[12px] transition-all duration-300",
                        sectorFilter === null
                          ? "border-[var(--hairline-active)] bg-foreground/8 text-foreground glow-sm"
                          : "hairline text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {t("All")} · {shownTotal}
                    </button>
                    {SECTORS.filter((s) => (counts[s.id] ?? 0) > 0).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSectorFilter((cur) => (cur === s.id ? null : s.id))}
                        aria-pressed={sectorFilter === s.id}
                        data-testid={`library-chip-${s.id}`}
                        className={cn(
                          "focus-glow flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] transition-all duration-300",
                          sectorFilter === s.id
                            ? "border-[var(--hairline-active)] bg-foreground/8 text-foreground glow-sm"
                            : "hairline text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <s.icon className="size-3" aria-hidden="true" />
                        {t(s.label)} · {shownCounts[s.id] ?? 0}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {total === 0 ? (
                <div className="mx-auto mt-10 max-w-[420px] rounded-2xl border hairline p-8 text-center">
                  <Sparkles className="mx-auto size-5 text-muted-foreground" aria-hidden="true" />
                  <p className="mt-3 font-serif text-[16px] italic text-muted-foreground">
                    {t("The shelves are waiting for their first light — send a transmission and it will be kept here.")}
                  </p>
                </div>
              ) : shownTotal === 0 ? (
                <div className="mx-auto mt-10 max-w-[420px] rounded-2xl border hairline p-8 text-center">
                  <Search className="mx-auto size-4 text-muted-foreground/70" aria-hidden="true" />
                  <p className="mt-3 font-serif text-[15px] italic text-muted-foreground">
                    {t("No shelf holds that word — try another light.")}
                  </p>
                </div>
              ) : (
                <>
                  {/* THE ARRANGED SHELVES — one symmetric grid of works:
                      books wear their covers, every card carries its
                      own date, and the hands stand in one ordered row */}
                  <div
                    className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
                    data-testid="library-grid"
                  >
                    {pageItems.map((e) => {
                      const sector = SECTORS.find((s) => s.id === e.sector);
                      const Icon = sector?.icon ?? Sparkles;
                      const bookPages = e.content?.pages ?? [];
                      const isBook =
                        e.sector === "dreambook" ||
                        e.sector === "dreambook_archive";
                      const continuable = isBook && bookPages.length > 0;
                      const keptPdf =
                        e.content?.kind === "hyperx-pdf" &&
                        Boolean(e.content?.pdf);
                      const progressLabel = continuable
                        ? e.content?.ended
                          ? t("Complete")
                          : `${bookPages.length}/${e.content?.totalPages ?? "…"}`
                        : keptPdf && Boolean(e.content?.words)
                          ? tEntry("{n} words", { n: e.content?.words ?? 0 })
                          : null;
                      return (
                        <article
                          key={e.id}
                          className="group flex flex-col overflow-hidden rounded-xl border hairline bg-[var(--glass-bg-soft)] transition-all duration-300 hover:border-[var(--hairline-hover)]"
                          data-testid="library-card"
                        >
                          <button
                            type="button"
                            onClick={() => setReading(e)}
                            data-testid="library-entry"
                            aria-label={e.title}
                            className="flex min-w-0 flex-1 flex-col text-left"
                          >
                            <span className="relative block aspect-[3/4] w-full overflow-hidden border-b hairline">
                              {e.cover ? (
                                <img
                                  src={e.cover}
                                  alt=""
                                  loading="lazy"
                                  className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                />
                              ) : isBook ? (
                                <span className="flex size-full flex-col items-center justify-center gap-2 bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] px-4 text-center">
                                  <span
                                    aria-hidden="true"
                                    className="font-[family-name(var(--font-literata))] text-2xl text-foreground/25"
                                  >
                                    {e.content?.sigil || "❧"}
                                  </span>
                                  <span className="line-clamp-3 font-[family-name(var(--font-literata))] text-[12.5px] italic leading-snug text-foreground/70">
                                    {e.title}
                                  </span>
                                </span>
                              ) : (
                                <span className="flex size-full items-center justify-center bg-[color-mix(in_srgb,var(--foreground)_3%,transparent)]">
                                  <Icon
                                    className="size-8 text-foreground/20"
                                    aria-hidden="true"
                                  />
                                </span>
                              )}
                              <span className="mono-label absolute left-2 top-2 inline-flex max-w-[85%] items-center gap-1 truncate rounded-full border hairline bg-background/85 px-2 py-0.5 text-[9px] uppercase tracking-[0.12em] text-muted-foreground backdrop-blur-sm">
                                <Icon className="size-2.5 shrink-0" aria-hidden="true" />
                                <span className="truncate">{t(sector?.label ?? "")}</span>
                              </span>
                            </span>
                            <span className="flex min-w-0 flex-1 flex-col gap-1 px-3 pb-2.5 pt-2.5">
                              <span className="line-clamp-2 text-[14px] font-medium leading-snug text-foreground/90">
                                {e.title}
                              </span>
                              <time
                                dateTime={e.createdAt}
                                className="mono-label mt-auto pt-1 text-[10px] tracking-[0.08em] text-muted-foreground/75"
                              >
                                {dateFmt.format(new Date(e.createdAt))}
                              </time>
                            </span>
                          </button>
                          <div className="flex items-center justify-between gap-2 border-t hairline px-3 py-2">
                            <span className="mono-label min-w-0 truncate text-[10px] text-muted-foreground/70">
                              {progressLabel ?? t("Kept")}
                            </span>
                            <span className="flex shrink-0 items-center gap-1.5">
                              {keptPdf && (
                                <button
                                  type="button"
                                  onClick={() => downloadKeptPdf(e)}
                                  data-testid="library-pdf-download"
                                  className="focus-glow inline-flex h-7 items-center gap-1 rounded-full border hairline px-2.5 text-[11.5px] font-medium text-foreground/85 transition-all duration-300 hover:border-[var(--hairline-active)] hover:glow-sm"
                                >
                                  <FileDown className="size-3" aria-hidden="true" />
                                  {tEntry("Download")}
                                </button>
                              )}
                              {continuable ? (
                                <button
                                  type="button"
                                  onClick={() => resumeEntry(e)}
                                  data-testid="library-continue"
                                  className="focus-glow inline-flex h-7 items-center gap-1 rounded-full border hairline px-2.5 text-[11.5px] font-medium text-foreground/85 transition-all duration-300 hover:border-[var(--hairline-active)] hover:glow-sm"
                                >
                                  <BookMarked className="size-3" aria-hidden="true" />
                                  {tEntry(e.content?.ended ? "Read again" : "Continue")}
                                </button>
                              ) : !keptPdf ? (
                                <button
                                  type="button"
                                  onClick={() => setReading(e)}
                                  data-testid="library-open"
                                  className="focus-glow inline-flex h-7 items-center gap-1 rounded-full border hairline px-2.5 text-[11.5px] font-medium text-foreground/85 transition-all duration-300 hover:border-[var(--hairline-active)] hover:glow-sm"
                                >
                                  <BookOpen className="size-3" aria-hidden="true" />
                                  {t("Open")}
                                </button>
                              ) : null}
                            </span>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {/* THE CALM PAGER — the shelves turn by the page:
                      nothing endless, everything in its place */}
                  {pageCount > 1 && (
                    <nav
                      className="mt-8 flex items-center justify-center gap-3"
                      aria-label={t("Pages")}
                      data-testid="library-pager"
                    >
                      <button
                        type="button"
                        onClick={() => gotoPage(Math.max(1, safePage - 1))}
                        disabled={safePage <= 1}
                        aria-label={t("Previous")}
                        className="focus-glow flex size-9 items-center justify-center rounded-full border hairline text-muted-foreground transition-all duration-300 hover:border-[var(--hairline-hover)] hover:text-foreground disabled:opacity-35"
                      >
                        <ChevronLeft className="size-4" aria-hidden="true" />
                      </button>
                      <span className="mono-label text-[11px] tracking-[0.14em] text-muted-foreground">
                        {safePage} / {pageCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => gotoPage(Math.min(pageCount, safePage + 1))}
                        disabled={safePage >= pageCount}
                        aria-label={t("Next")}
                        className="focus-glow flex size-9 items-center justify-center rounded-full border hairline text-muted-foreground transition-all duration-300 hover:border-[var(--hairline-hover)] hover:text-foreground disabled:opacity-35"
                      >
                        <ChevronRight className="size-4" aria-hidden="true" />
                      </button>
                    </nav>
                  )}
                  <p className="mono-label mt-3 text-center text-[10px] text-muted-foreground/60" data-testid="library-count">
                    {t("{n} works on the shelves", { n: shownTotal })}
                  </p>
                </>
              )}
            </motion.div>
          ) : (
            <motion.div key="shift" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
              {/* the quantum shift headline */}
              <div className="text-center">
                <p className="mono-label text-[11px] uppercase tracking-[0.24em] text-muted-foreground/70">
                  {t("The Quantum Shift")}
                </p>
                <h1 className="scope-gradient-text mt-2 font-[family-name(var(--font-literata))] text-[25px] font-semibold" data-testid="shift-phase">
                  {t(phase.name)}
                </h1>
                <p className="mx-auto mt-2 max-w-[440px] font-serif text-[15.5px] italic leading-relaxed text-muted-foreground">
                  {t(phase.line)}
                </p>
                <p className="mono-label mt-3 text-[11px] text-muted-foreground/70" data-testid="shift-total">
                  {t("{n} transmissions carried", { n: total })}
                </p>
              </div>

              {/* the thread */}
              {total === 0 ? (
                <div className="mx-auto mt-10 max-w-[420px] rounded-2xl border hairline p-8 text-center">
                  <p className="font-serif text-[16px] italic text-muted-foreground">
                    {t("The thread is still quiet — your first transmission will light its first node.")}
                  </p>
                </div>
              ) : (
                <div className="relative mx-auto mt-10 max-w-[640px]" data-testid="shift-thread">
                  {/* the luminous line */}
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-[13px] w-px bg-gradient-to-b from-transparent via-[var(--hairline-active)] to-transparent sm:left-1/2"
                  />
                  <div className="space-y-8">
                    {timeline.map((group) => (
                      <div key={group.day}>
                        <p className="mono-label mb-3 pl-9 text-[10px] uppercase tracking-[0.2em] text-muted-foreground/60 sm:pl-0 sm:text-center">
                          {DAYFmt.format(new Date(`${group.day}T12:00:00`))}
                        </p>
                        <div className="space-y-5">
                          {group.items.map((e, i) => {
                            const sector = SECTORS.find((s) => s.id === e.sector);
                            const Icon = sector?.icon ?? Sparkles;
                            const left = i % 2 === 0;
                            return (
                              <div key={e.id} className="relative pl-9 sm:pl-0">
                                {/* the node */}
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    "absolute top-4 left-[7px] flex size-3.5 items-center justify-center rounded-full border border-[var(--hairline-active)] bg-background",
                                    "sm:left-1/2 sm:-translate-x-1/2"
                                  )}
                                >
                                  <span className="size-1.5 rounded-full bg-foreground/70" />
                                </span>
                                <motion.div
                                  initial={{ opacity: 0, y: 10 }}
                                  whileInView={{ opacity: 1, y: 0 }}
                                  viewport={{ once: true, margin: "-30px" }}
                                  transition={{ duration: 0.45 }}
                                  className={cn(
                                    "sm:w-[calc(50%-28px)]",
                                    left ? "sm:mr-auto sm:pr-0 sm:text-right" : "sm:ml-auto"
                                  )}
                                >
                                  <button
                                    type="button"
                                    onClick={() => setReading(e)}
                                    data-testid="shift-node"
                                    className="focus-glow block w-full rounded-xl border hairline bg-[var(--glass-bg-soft)] px-4 py-3 text-left transition-all duration-300 hover:border-[var(--hairline-hover)]"
                                  >
                                    <span className="mono-label flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/80 sm:justify-end">
                                      <Icon className="size-3" aria-hidden="true" />
                                      {t(sector?.label ?? "")}
                                      <span className="text-muted-foreground/50">{TIMEFmt.format(new Date(e.createdAt))}</span>
                                    </span>
                                    <span className="mt-1.5 block truncate text-[15px] font-medium text-foreground/90">{e.title}</span>
                                    <span className="mt-0.5 line-clamp-2 block text-[13.5px] leading-relaxed text-muted-foreground">
                                      {e.excerpt}
                                    </span>
                                  </button>
                                </motion.div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </div>
      </main>

      {/* ---------- the reader ---------- */}
      <ModalShell
        open={Boolean(reading)}
        onOpenChange={(v) => {
          if (!v) setReading(null);
        }}
        title={reading?.title ?? ""}
        widthClass="sm:max-w-[640px]"
      >
        {reading && (
          <div className="max-h-[68vh] overflow-y-auto px-5 pb-6 sm:px-6" data-testid="library-reader">
            <p className="mono-label text-[10px] uppercase tracking-[0.2em] text-muted-foreground/70">
              {DAYFmt.format(new Date(reading.createdAt))} · {TIMEFmt.format(new Date(reading.createdAt))}
            </p>
            {/* THE KEPT TREATISE — the deep research document carries its
                own question and its own download hand inside the reader */}
            {reading.content?.kind === "hyperx-pdf" && (
              <>
                {reading.content.question && !reading.content.query && (
                  <div className="mt-3 rounded-xl border hairline bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] px-4 py-3">
                    <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-foreground/90">
                      {reading.content.question}
                    </p>
                  </div>
                )}
                {reading.content.pdf && (
                  <button
                    type="button"
                    onClick={() => downloadKeptPdf(reading)}
                    data-testid="library-reader-pdf-download"
                    className="focus-glow mt-4 inline-flex items-center gap-1.5 rounded-full border hairline px-3 py-1.5 text-[12.5px] font-medium text-foreground/85 transition-all duration-300 hover:border-[var(--hairline-active)] hover:glow-sm"
                  >
                    <FileDown className="size-3.5" aria-hidden="true" />
                    {t("Download the deep research PDF")}
                    {Boolean(reading.content?.words) && (
                      <span className="mono-label text-[10px] text-muted-foreground/70">
                        {t("{n} words", { n: reading.content?.words ?? 0 })}
                      </span>
                    )}
                  </button>
                )}
              </>
            )}
            {reading.content?.query && (
              <div className="mt-3 rounded-xl border hairline bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] px-4 py-3">
                <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-foreground/90">
                  {reading.content.query}
                </p>
              </div>
            )}
            {reading.content?.axiom && (
              <p className="mt-3 font-serif text-[15px] italic leading-relaxed text-muted-foreground">
                {reading.content.axiom}
              </p>
            )}
            {reading.content?.reply && (
              <div className="mt-4 space-y-3">
                {String(reading.content.reply)
                  .split(/\n{2,}/)
                  .map((p, i) => (
                    <p key={i} className="whitespace-pre-wrap text-[15.5px] leading-[1.8] text-foreground/88">
                      {p}
                    </p>
                  ))}
              </div>
            )}
            {(reading.content?.firstPage?.paragraphs?.length
              ? reading.content.firstPage.paragraphs
              : (reading.content?.pages?.[0]?.paragraphs ?? [])
            ).length ? (
              <div className="mt-4 space-y-3">
                {(reading.content?.firstPage?.paragraphs?.length
                  ? reading.content.firstPage.paragraphs
                  : (reading.content?.pages?.[0]?.paragraphs ?? [])
                ).map((p, i) => (
                  <p key={i} className="whitespace-pre-wrap font-serif text-[15.5px] leading-[1.85] text-foreground/88">
                    {p}
                  </p>
                ))}
              </div>
            ) : null}
            {reading.content?.formulas && reading.content.formulas.length > 0 && (
              <div className="px-formula mt-4 rounded-xl px-4 py-3">
                {reading.content.formulas.map((f, i) => (
                  <p key={i} className="px-formula-line py-1 text-center font-serif text-[15.5px] italic text-foreground/90">
                    {f}
                  </p>
                ))}
              </div>
            )}
            {reading.content?.seal && (
              <p className="ink-soft mt-4 text-center font-serif text-[14.5px] italic">{reading.content.seal}</p>
            )}
            {/* THE KEPT CONVERSATIONS — threads saved whole by the mirror's
                autosave once rode a blank page: the reader knew nothing of
                their shape. Now every kept exchange speaks — the visitor's
                word in its quiet panel, the mirror's answer in serif prose. */}
            {reading.content?.kind === "conversation" && reading.content.exchanges?.length ? (
              <div className="mt-4 space-y-5" data-testid="library-reader-conversation">
                {reading.content.exchanges.map((x, i) => (
                  <div key={i} className="space-y-2.5">
                    {x?.q ? (
                      <div className="rounded-xl border hairline bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)] px-4 py-3">
                        <p className="mono-label text-[9.5px] uppercase tracking-[0.18em] text-muted-foreground/70">
                          {t("You asked")}
                        </p>
                        <p className="mt-1.5 whitespace-pre-wrap text-[14.5px] leading-relaxed text-foreground/90">
                          {x.q}
                        </p>
                      </div>
                    ) : null}
                    {x?.a ? (
                      <div className="space-y-3">
                        {String(x.a)
                          .split(/\n{2,}/)
                          .map((p, j) => (
                            <p key={j} className="whitespace-pre-wrap font-serif text-[15.5px] leading-[1.85] text-foreground/88">
                              {p}
                            </p>
                          ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
            {/* THE HONEST BODY — when a record speaks a shape the reader
                does not know by name, its own fields still speak: string
                fields become prose under small labels, and the very last
                resort is the record's own JSON — never a blank page. */}
            {reading.content && !libraryReaderHasBody(reading.content) && (
              <GenericContentBody content={reading.content} />
            )}
          </div>
        )}
      </ModalShell>
    </div>
  );
}

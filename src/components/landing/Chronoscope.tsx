"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Search,
  Sparkles,
  Telescope,
  X,
  ZoomIn,
} from "lucide-react";
import { useT } from "@/lib/i18n";
import CivilizationChat from "./CivilizationChat";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  THE CHRONOSCOPE — an exobiological instrument of discovery.                    */
/*                                                                     */
/*  Codex Exobiologica's own instrument. Not a feed: ONE active        */
/*  profile card floats inside a sparse, broken chrono dial; the       */
/*  console beneath carries Previous / Discover / Next; four role      */
/*  tabs open the being, the world, the technology and the life of     */
/*  the current record. The archive stays large — 3,212 canonical      */
/*  civilisations and eight hyperspace records, all addressable —      */
/*  while the interface stays small.                                   */
/*                                                                     */
/*  UNIQUENESS CONTRACT: only the six pilot profiles' role images      */
/*  (hash-verified against the bundle manifest) are "ready". Every     */
/*  other record shows an honest, ornamental "artwork pending" plate   */
/*  carrying its own ID — never a neighbour's picture, never a         */
/*  recoloured copy. The legacy PDF-lifted library (19 distinct        */
/*  pictures across 5,436 files) is quarantined in git history.        */
/*                                                                     */
/*  CALM LAWS: the dial is static CSS/SVG; it rotates only as a        */
/*  brief transform on deliberate navigation and then rests. No        */
/*  particle fields, no continuous glows, no render loops. One card    */
/*  and at most two lightweight neighbour shells are mounted. One      */
/*  primary image decodes at a time; details text opens in a bounded   */
/*  sheet on request. Respect for reduced motion is a law, not a wish. */
/* ------------------------------------------------------------------ */

/* ------------------------------- types ------------------------------- */

type ChronoRow = {
  i: string;
  n: string;
  e?: string;
  s?: string;
  h?: string;
  d?: number | null;
  k?: string | null;
  kn?: number | null;
  b?: string | null;
  hue?: number | null;
  c: number;
  x: number;
};

export type CivRecord = {
  i: string;
  n: string;
  e: string;
  kinship?: string;
  star?: string;
  sector?: string;
  coords?: string;
  d?: number | null;
  kard?: string;
  kn?: number | null;
  bio?: string;
  morph?: string;
  home?: string;
  g?: string | number;
  atm?: string;
  gov?: string;
  comm?: string;
  pop?: string;
  year?: string | number;
  hue?: number;
  thesis?: string;
  anat?: string;
  society?: string;
  chron?: string;
  q?: { t?: string; s?: string };
  tech?: Record<string, unknown>;
  biota?: Record<string, unknown>;
  vista?: Record<string, unknown>;
};

type IdmRecord = {
  id: string;
  name: string;
  classification?: string;
  dimensionality?: string;
  resonanceSubstrate?: string;
  phenomenologicalLocus?: string;
  communicationMode?: string;
  ontologicalStability?: string;
  geometryArchetype?: string;
  accentColor?: string;
  summary?: string;
  phenomenologyAndEncounters?: string;
  hyperGeometricAnatomy?: string;
  cognitiveImpactAndMessages?: string;
  archivalQuote?: string;
  quoteAttribution?: string;
};

type ReadyAsset = {
  entityId: string;
  role: string;
  version: string;
  file: string;
  reviewStatus?: string;
};

type AssetPayload = {
  counts: { records: number; civilian: number; idm: number; readyRoleAssets: number };
  ready: ReadyAsset[];
};

type IndexPayload = {
  manifest: {
    total: number;
    civilian: number;
    idm: number;
    readyProfiles: number;
  };
  rows: ChronoRow[];
};

type Wing = "civ" | "idw";

/* the four faces — civilian and hyperspace speak their own names */
const ROLE_KEYS = ["being", "world", "technology", "life"] as const;

/* --------------------------- small helpers --------------------------- */

function fmt(n: number) {
  return n.toLocaleString("en-US");
}

function hueAccent(hue: number | null | undefined) {
  const h = typeof hue === "number" ? ((hue % 360) + 360) % 360 : 42;
  return `hsl(${h} 34% 58%)`;
}

/* a deterministic ornamental geometry — original interface ornament,
   unique to the record, never a purported alien script */
function ornamentSeed(id: string) {
  let h = 0;
  for (let k = 0; k < id.length; k++) h = (h * 31 + id.charCodeAt(k)) >>> 0;
  return h;
}

function PendingPlate({ id, hue }: { id: string; hue?: number | null }) {
  const seed = ornamentSeed(id);
  const sides = 5 + (seed % 6);
  const rot = (seed % 72) * 5;
  const accent = hueAccent(hue);
  const inner = 30 + (seed % 9);
  const pts = useMemo(() => {
    const r = 46;
    return Array.from({ length: sides }, (_, k) => {
      const a = (Math.PI * 2 * k) / sides + (rot * Math.PI) / 180;
      const rad = k % 2 === 0 ? r : inner;
      return `${60 + Math.cos(a) * rad},${60 + Math.sin(a) * rad}`;
    }).join(" ");
  }, [sides, rot, inner, seed]);

  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" className="size-full">
      <circle cx="60" cy="60" r="54" fill="none" stroke={accent} strokeOpacity="0.35" strokeWidth="0.8" strokeDasharray="3 5 40 6" />
      <circle cx="60" cy="60" r="38" fill="none" stroke={accent} strokeOpacity="0.22" strokeWidth="0.6" strokeDasharray="20 4" />
      <polygon points={pts} fill="none" stroke={accent} strokeOpacity="0.5" strokeWidth="0.9" strokeLinejoin="round" />
      <circle cx="60" cy="60" r="2.4" fill={accent} fillOpacity="0.7" />
    </svg>
  );
}

/* --------------------------- the instrument --------------------------- */

export default function Chronoscope() {
  const t = useT();

  const [index, setIndex] = useState<IndexPayload | null>(null);
  const [idm, setIdm] = useState<IdmRecord[]>([]);
  const [assets, setAssets] = useState<AssetPayload | null>(null);
  const [loadError, setLoadError] = useState(false);

  const [expanded, setExpanded] = useState(false);
  const [wing, setWing] = useState<Wing>("civ");
  const [currentId, setCurrentId] = useState("CIV-0001");
  const [role, setRole] = useState(0);

  const [record, setRecord] = useState<CivRecord | IdmRecord | null>(null);
  const [loading, setLoading] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchPage, setSearchPage] = useState(0);
  const [savedOpen, setSavedOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [civChatOpen, setCivChatOpen] = useState(false);
  const detailsScroll = useRef(0);
  const [zoomOpen, setZoomOpen] = useState(false);

  const chunkCache = useRef<Map<string, unknown[]>>(new Map());
  const rowMap = useRef<Map<string, ChronoRow>>(new Map());
  const navEpoch = useRef(0);

  /* --------------------------- the archive loads --------------------------- */
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [ix, wingFile, assetFile] = await Promise.all([
          fetch("/chronoscope/index.json").then((r) => r.json()),
          fetch("/chronoscope/idm.json").then((r) => r.json()),
          fetch("/chronoscope/assets.json").then((r) => r.json()),
        ]);
        if (!alive) return;
        setIndex(ix as IndexPayload);
        setIdm((wingFile as { entities: IdmRecord[] }).entities);
        setAssets(assetFile as AssetPayload);
        rowMap.current = new Map(
          (ix as IndexPayload).rows.map((r) => [r.i, r])
        );
      } catch {
        if (alive) setLoadError(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  /* saved-for-this-visit — temporary, under the site's own privacy law */
  const [saved, setSaved] = useState<string[]>(() => {
    try {
      const s = typeof sessionStorage !== "undefined" ? sessionStorage.getItem("chronoscope-saved") : null;
      return s ? (JSON.parse(s) as string[]) : [];
    } catch {
      return [];
    }
  });
  const toggleSave = useCallback(() => {
    setSaved((prev) => {
      const next = prev.includes(currentId)
        ? prev.filter((x) => x !== currentId)
        : [...prev, currentId];
      try {
        sessionStorage.setItem("chronoscope-saved", JSON.stringify(next));
      } catch {
        /* the visit stays unremembered */
      }
      return next;
    });
  }, [currentId]);

  /* ------------------- record resolution (stale-safe) ------------------- */
  const isIdm = currentId.startsWith("IDM-");
  /* the newest version of a slot wins — future re-illustrations simply
     arrive as v002 and step past the v001 plates without any UI change */
  const readyMap = useMemo(() => {
    const m = new Map<string, string>();
    const sorted = [...(assets?.ready ?? [])].sort((a, b) =>
      a.version > b.version ? 1 : -1
    );
    for (const a of sorted) m.set(`${a.entityId}/${a.role}`, a.file);
    return m;
  }, [assets]);

  useEffect(() => {
    if (!index && !idm.length) return;
    if (isIdm && !idm.length) return;
    const epoch = ++navEpoch.current;
    const controller = new AbortController();

    /* every state write walks one microtask behind the effect, so the
       instrument never sets state synchronously while rendering */
    if (isIdm) {
      const entity = idm.find((e) => e.id === currentId) ?? null;
      queueMicrotask(() => {
        /* a late response must never overwrite the profile being viewed */
        if (epoch !== navEpoch.current) return;
        setRecord(entity);
        setLoading(false);
      });
      return () => controller.abort();
    }

    const row = rowMap.current.get(currentId);
    if (!row) {
      queueMicrotask(() => {
        if (epoch !== navEpoch.current) return;
        setRecord(null);
        setLoading(false);
      });
      return;
    }
    const key = `chunk-${String(row.c).padStart(3, "0")}.json`;
    const cached = chunkCache.current.get(key);
    if (cached) {
      queueMicrotask(() => {
        if (epoch !== navEpoch.current) return;
        setRecord((cached as CivRecord[])[row.x] ?? null);
        setLoading(false);
      });
      return;
    }
    /* the fetch itself also walks one microtask behind the effect */
    queueMicrotask(() => {
      if (epoch !== navEpoch.current) return;
      setLoading(true);
      fetch(`/chronoscope/details/${key}`, { signal: controller.signal })
        .then((r) => r.json())
        .then((records: CivRecord[]) => {
          chunkCache.current.set(key, records);
          if (epoch === navEpoch.current) {
            setRecord(records[row.x] ?? null);
            setLoading(false);
          }
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          if (epoch === navEpoch.current) {
            setRecord(null);
            setLoading(false);
          }
        });
    });
    return () => controller.abort();
  }, [currentId, index, idm, isIdm]);

  /* ------------------------ the walk's own order ------------------------ */
  const rows = index?.rows ?? [];
  const filtered = useMemo(() => {
    if (wing === "idw") return [];
    return rows;
  }, [wing, rows]);

  const navList = useMemo<string[]>(() => {
    if (wing === "idw") return idm.map((e) => e.id);
    return filtered.map((r) => r.i);
  }, [wing, idm, filtered]);

  /* the lane's own breath — the featured worlds turn themselves; the
     still-hand and the hover-sense live beside the console's own
     state so no hand ever reads a variable before it stands */
  const [rotationHalted, setRotationHalted] = useState(false);
  const moduleHoverRef = useRef(false);

  const step = useCallback(
    (dir: 1 | -1) => {
      setRotationHalted(true);
      if (navList.length === 0) return;
      const at = navList.indexOf(currentId);
      const next =
        at === -1 ? 0 : (at + dir + navList.length) % navList.length;
      setCurrentId(navList[next]);
    },
    [navList, currentId]
  );

  /* THE DRAG HAND — the card is the carousel now: the pointer grabs
     the artwork and the card follows the finger (transform only), a
     release past the threshold walks the profiles, a short release
     springs home and a still release opens the profile. Vertical
     scrolling is never touched (pan-y keeps the page's own motion). */
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const [dragDx, setDragDx] = useState(0);
  const dragConsumedRef = useRef(false);
  const onCardPointerDown = useCallback((e: React.PointerEvent) => {
    /* only the primary hand drags; a second finger never hijacks */
    if (e.button !== 0 && e.pointerType === "mouse") return;
    dragOriginRef.current = { x: e.clientX, y: e.clientY };
    dragConsumedRef.current = false;
  }, []);
  const onCardPointerMove = useCallback((e: React.PointerEvent) => {
    const origin = dragOriginRef.current;
    if (!origin) return;
    const dx = e.clientX - origin.x;
    const dy = e.clientY - origin.y;
    /* a vertical intent hands the gesture back to the page's scroll */
    if (Math.abs(dy) > Math.abs(dx) * 1.4) {
      dragOriginRef.current = null;
      setDragDx(0);
      return;
    }
    if (Math.abs(dx) > 10) dragConsumedRef.current = true;
    setDragDx(Math.max(-110, Math.min(110, dx * 0.55)));
  }, []);
  const onCardPointerUp = useCallback(
    (e: React.PointerEvent) => {
      const origin = dragOriginRef.current;
      dragOriginRef.current = null;
      if (!origin) {
        setDragDx(0);
        return;
      }
      const dx = e.clientX - origin.x;
      const dy = e.clientY - origin.y;
      setDragDx(0);
      if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        setRotationHalted(true);
        step(dx < 0 ? 1 : -1);
      }
    },
    [step]
  );
  const onCardPointerCancel = useCallback(() => {
    dragOriginRef.current = null;
    setDragDx(0);
  }, []);
  /* THE OPEN HAND — the card itself is the door: one touch (a still
     one — a dragged card springs home instead) opens the record's own
     profile in the full instrument. */
  const openProfile = useCallback(() => {
    if (dragConsumedRef.current) {
      dragConsumedRef.current = false;
      return;
    }
    setRotationHalted(true);
    setExpanded(true);
  }, []);

  /* Discover — an unseen record within the active wing */
  const visitedRef = useRef<Set<string>>(new Set());
  const discover = useCallback(() => {
    setRotationHalted(true);
    if (navList.length === 0) return;
    const unseen = navList.filter((id) => !visitedRef.current.has(id));
    const pool = unseen.length > 0 ? unseen : navList;
    if (unseen.length === 0) visitedRef.current.clear();
    const pick = pool[Math.floor(Math.random() * pool.length)];
    visitedRef.current.add(pick);
    setCurrentId(pick);
    /* the focus walks to the new card's title once it stands */
    requestAnimationFrame(() => {
      setTimeout(() => {
        document.getElementById("chrono-card-title")?.focus();
      }, 260);
    });
  }, [navList]);

  /* ---------------- the lane's own breath ---------------- */
  /* THE FEATURED WORLDS TURN THEMSELVES — every five heartbeats the
     collapsed module rises a new fully-illustrated record (the
     owner's wish: the archive shows its filled profiles on their
     own). The rotation respects the visitor: it pauses while the
     instrument stands open, while any drawer is open, while the tab
     sleeps, while the pointer rests on the module — and one
     deliberate navigation (the console, the search, the walk) stills
     the lane for the whole visit. */
  const readyIds = useMemo(() => {
    const ids = new Set<string>();
    for (const a of assets?.ready ?? []) {
      if (!a.entityId.startsWith("IDM-")) ids.add(a.entityId);
    }
    return [...ids].sort();
  }, [assets]);
  useEffect(() => {
    if (!index || expanded || rotationHalted) return;
    if (searchOpen || savedOpen || detailsOpen || zoomOpen) return;
    if (wing !== "civ" || readyIds.length === 0) return;
    const timer = window.setInterval(() => {
      if (document.hidden || moduleHoverRef.current) return;
      if (instrumentRef.current?.contains(document.activeElement)) return;
      const pick = readyIds[Math.floor(Math.random() * readyIds.length)];
      if (pick && pick !== currentId) setCurrentId(pick);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [
    index,
    expanded,
    rotationHalted,
    searchOpen,
    savedOpen,
    detailsOpen,
    zoomOpen,
    wing,
    readyIds,
    currentId,
  ]);

  /* one record by id — the bridge's own key: it reuses the walk's
     chunk cache so the archive is fetched once, never twice, and the
     cache stays a pool, not a lake (the oldest chunks step aside).
     The lane's stations are the charted worlds alone — the
     hyperspace wing keeps its own road. */
  const fetchRecordById = useCallback(
    async (id: string): Promise<CivRecord | null> => {
      if (id.startsWith("IDM-")) return null;
      const row = rowMap.current.get(id);
      if (!row) return null;
      const key = `chunk-${String(row.c).padStart(3, "0")}.json`;
      const cached = chunkCache.current.get(key);
      if (cached) return (cached as CivRecord[])[row.x] ?? null;
      try {
        const records = (await fetch(`/chronoscope/details/${key}`).then(
          (r) => r.json()
        )) as CivRecord[];
        chunkCache.current.set(key, records);
        while (chunkCache.current.size > 24) {
          const oldest = chunkCache.current.keys().next().value;
          if (oldest === undefined) break;
          chunkCache.current.delete(oldest);
        }
        return records[row.x] ?? null;
      } catch {
        return null;
      }
    },
    []
  );

  /* ------------------------------ search ------------------------------ */
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [] as { id: string; name: string; sub?: string; hue?: number | null }[];
    const out: { id: string; name: string; sub?: string; hue?: number | null }[] = [];
    for (const r of rows) {
      if (
        r.i.toLowerCase().includes(q) ||
        r.n.toLowerCase().includes(q) ||
        (r.s ?? "").toLowerCase().includes(q) ||
        (r.h ?? "").toLowerCase().includes(q) ||
        (r.e ?? "").toLowerCase().includes(q)
      ) {
        out.push({ id: r.i, name: r.n, sub: r.s ?? r.h, hue: r.hue });
      }
      if (out.length >= 300) break;
    }
    for (const e of idm) {
      if (
        e.id.toLowerCase().includes(q) ||
        e.name.toLowerCase().includes(q) ||
        (e.classification ?? "").toLowerCase().includes(q)
      ) {
        out.push({ id: e.id, name: e.name, sub: e.classification, hue: null });
      }
    }
    return out;
  }, [query, rows, idm]);

  const SEARCH_PAGE = 12;
  const searchSlice = searchResults.slice(
    searchPage * SEARCH_PAGE,
    searchPage * SEARCH_PAGE + SEARCH_PAGE
  );
  const searchPages = Math.max(1, Math.ceil(searchResults.length / SEARCH_PAGE));

  const resetSearch = useCallback(() => {
    setQuery("");
    setSearchPage(0);
  }, []);

  /* --------------------------- keyboard paths --------------------------- */
  const instrumentRef = useRef<HTMLDivElement | null>(null);
  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
      if (detailsOpen && e.key === "Escape") {
        e.preventDefault();
        setDetailsOpen(false);
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        step(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        step(1);
      } else if (e.key === "Escape" && expanded) {
        e.preventDefault();
        setExpanded(false);
      }
    },
    [step, detailsOpen, expanded]
  );

  /* ------------------------------ render ------------------------------ */

  if (loadError) {
    return (
      <div className="rounded-2xl border border-[var(--lp-edge)] bg-[var(--lp-veil)] p-8 text-center">
        <p className="text-[14px] text-[var(--lp-mute)]">
          {t("The chronoscope could not be wound this time. One breath, then try again.")}
        </p>
      </div>
    );
  }

  if (!index) {
    return (
      <div className="flex items-center justify-center gap-3 rounded-2xl border border-[var(--lp-edge)] bg-[var(--lp-veil)] p-10">
        <span className="size-2 rounded-full bg-[var(--lp-violet)]" />
        <p className="mono-label text-[10px] uppercase tracking-[0.3em] text-[var(--lp-faint)]">
          {t("The chronoscope is winding…")}
        </p>
      </div>
    );
  }

  const civRecord = !isIdm ? (record as CivRecord | null) : null;
  const idmRecord = isIdm ? (record as IdmRecord | null) : null;
  const displayName = idmRecord?.name ?? civRecord?.n ?? currentId;
  const displayEpithet = idmRecord?.classification ?? civRecord?.e ?? "";
  const hue = isIdm ? null : civRecord?.hue;
  const accent = hueAccent(hue);
  const roleKey = ROLE_KEYS[role];
  const readyFile = isIdm ? undefined : readyMap.get(`${currentId}/${roleKey}`);
  const position = navList.indexOf(currentId);
  const counter =
    wing === "idw"
      ? `${currentId} / ${fmt(idm.length)}`
      : position >= 0
        ? `${currentId} / ${fmt(rows.length)}`
        : `${currentId}`;

  const factChips: string[] = (() => {
    if (idmRecord) {
      return [
        idmRecord.dimensionality,
        idmRecord.ontologicalStability,
        idmRecord.resonanceSubstrate,
      ].filter(Boolean) as string[];
    }
    const chips: string[] = [];
    if (typeof civRecord?.d === "number") chips.push(`${fmt(Math.round(civRecord.d))} LY`);
    if (civRecord?.kard) chips.push(civRecord.kard);
    if (civRecord?.bio) chips.push(civRecord.bio);
    return chips.slice(0, 3);
  })();

  /* the dial's rotation — one brief transform per navigation, then rest */
  const dialTurn = position >= 0 ? (position / Math.max(1, navList.length)) * 360 : 0;

  return (
    <div ref={instrumentRef} onKeyDown={onKeyDown} className="relative">
      {/* ================== the collapsed landing module ================== */}
      <div
        data-testid="chronoscope-module"
        className="overflow-hidden rounded-2xl border border-[var(--lp-edge)] bg-[var(--lp-veil)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--lp-edge)] px-4 py-2.5">
          {/* the crossing hand retired at the owner's word — the bridge
              no longer rides the codex; the header carries only the
              instrument's own name and the archive's honest counts */}
          <p className="mono-label min-w-0 truncate text-[9px] uppercase tracking-[0.26em] text-[var(--lp-faint)]">
            {t("The Chronoscope · an exobiological instrument of discovery")}
          </p>
          <p className="mono-label hidden shrink-0 text-[9px] tracking-[0.16em] text-[var(--lp-faint)] sm:block">
            {fmt(index.manifest.civilian)} {t("civilisations")} · {index.manifest.idm}{" "}
            {t("hyperspace")} · {index.manifest.readyProfiles} {t("fully illustrated")}
          </p>
        </div>

        {/* THE OUTER CARD — the artwork IS the card now: one cinematic
            plate (the record's own light filling the whole stage), the
            words living over the image's own breath, no console of
            buttons — the hand drags to travel the profiles and a still
            touch opens the record's own profile in the instrument. */}
        <div
          key={currentId}
          className="chrono-swap"
          style={{ touchAction: "pan-y" }}
          onPointerEnter={() => {
            moduleHoverRef.current = true;
          }}
          onPointerLeave={() => {
            moduleHoverRef.current = false;
          }}
          data-testid="chronoscope-card"
        >
          <div
            role="button"
            tabIndex={0}
            aria-label={`${displayName} — ${t("open the profile")}`}
            onClick={openProfile}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openProfile();
              }
            }}
            onPointerDown={onCardPointerDown}
            onPointerMove={onCardPointerMove}
            onPointerUp={onCardPointerUp}
            onPointerCancel={onCardPointerCancel}
            className="group relative cursor-pointer select-none overflow-hidden rounded-2xl border outline-none focus-visible:ring-2 focus-visible:ring-[color-mix(in_srgb,var(--lp-violet)_60%,transparent)]"
            style={{
              borderColor: `color-mix(in srgb, ${accent} 42%, var(--lp-edge))`,
              transform: `translateX(${dragDx}px)`,
              transition: dragDx === 0 ? "transform 300ms cubic-bezier(0.22,1,0.36,1)" : "none",
              boxShadow: "0 28px 90px -36px rgba(20,12,40,0.55)",
            }}
            data-testid="chronoscope-card-stage"
          >
            {/* THE STAGE — the image at full breadth and full height:
                4/5 on the phone, 16/10 on the small desk, a true 16/9
                cinema plate on the grand desk — the artwork grown taller
                at the owner's word, standing taller on every gear */}
            <div className="relative aspect-[4/5] w-full sm:aspect-[16/10] lg:aspect-[16/9]">
              {readyFile ? (
                <Image
                  key={`${currentId}/${roleKey}`}
                  src={`/chronoscope/art/${readyFile}`}
                  alt={`${currentId} — ${displayName}`}
                  fill
                  unoptimized
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 92vw, 1180px"
                  className="object-cover"
                  draggable={false}
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-[color-mix(in_srgb,var(--lp-violet)_5%,var(--lp-veil-solid))]">
                  <div className="size-[52%] max-h-[240px]">
                    <PendingPlate id={currentId} hue={hue} />
                  </div>
                </div>
              )}

              {/* THE RECORD'S OWN LIGHT — cinema words over a true scrim:
                  a deep veil pinned to the plate's lower breath, dark on
                  every artwork (bright or starfield), with fixed ivory
                  words — theme tokens never ride the image, so the name,
                  the epithet and the facts stay readable in both skies */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "linear-gradient(to top, rgba(9,6,16,0.94) 0%, rgba(9,6,16,0.78) 26%, rgba(9,6,16,0.44) 52%, rgba(9,6,16,0.12) 76%, rgba(9,6,16,0) 92%), linear-gradient(to right, rgba(9,6,16,0.44) 0%, rgba(9,6,16,0) 34%)",
                }}
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 sm:p-6 lg:p-8">
                <p
                  className="mono-label text-[9px] tracking-[0.22em]"
                  style={{ color: "rgba(242,233,216,0.88)" }}
                >
                  {counter}
                </p>
                <h3
                  id="chrono-card-title"
                  tabIndex={-1}
                  className="mt-1 line-clamp-2 break-words font-[family-name:var(--font-cinzel)] text-[24px] font-semibold leading-tight tracking-wide text-[#f6f1e4] outline-none drop-shadow-[0_2px_18px_rgba(9,6,16,0.9)] sm:text-[32px] lg:text-[40px]"
                >
                  {displayName}
                </h3>
                {displayEpithet && (
                  <p
                    className="mt-1.5 max-w-[720px] line-clamp-2 text-[13px] italic leading-snug text-[#f3dfae] drop-shadow-[0_1px_12px_rgba(9,6,16,0.9)] sm:text-[15px]"
                  >
                    {displayEpithet}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {factChips.map((chip) => (
                    <span
                      key={chip}
                      className="max-w-[220px] truncate rounded-full border bg-[rgba(9,6,16,0.68)] px-2.5 py-1 text-[11px] text-[#f0e9d9] backdrop-blur-sm"
                      style={{ borderColor: `color-mix(in srgb, ${accent} 38%, transparent)` }}
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </div>

              {/* THE TRAVEL SENSE — two faint chevrons on the hover only
                  (pointer devices): the card whispers its swipability,
                  never a button, gone the moment the hand leaves */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 hidden -translate-y-1/2 rounded-full border bg-[color-mix(in_srgb,var(--lp-veil-solid)_72%,transparent)] p-2.5 opacity-0 transition-opacity duration-300 group-hover:opacity-100 lg:block"
                style={{ borderColor: `color-mix(in srgb, ${accent} 34%, transparent)` }}
              >
                <ChevronLeft className="size-4 text-[var(--lp-head)]" />
              </span>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-full border bg-[color-mix(in_srgb,var(--lp-veil-solid)_72%,transparent)] p-2.5 opacity-0 transition-opacity duration-300 group-hover:opacity-100 lg:block"
                style={{ borderColor: `color-mix(in srgb, ${accent} 34%, transparent)` }}
              >
                <ChevronRight className="size-4 text-[var(--lp-head)]" />
              </span>
            </div>
          </div>
        </div>

        {/* the lane's own breath — the quiet line beneath the plate that
            tells the truth of the turning archive and the two hands:
            drag to travel, touch to open */}
        <p
          className="mono-label border-t border-[var(--lp-edge)] px-4 py-2 text-center text-[8.5px] uppercase tracking-[0.2em] text-[var(--lp-faint)]"
          data-testid="chronoscope-breath"
        >
          {t("Drag to travel the profiles · touch a plate to open its own profile")}
        </p>
      </div>

      {/* ==================== the expanded instrument ==================== */}
      {/* the instrument is portaled to the body: no ancestor transform may
          claim its fixed coordinates — the dial owns the whole viewport */}
      {expanded &&
        createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("The Chronoscope")}
          data-testid="chronoscope-instrument"
          className="fixed inset-0 z-[80] overflow-y-auto overscroll-contain bg-[color-mix(in_srgb,var(--lp-deep)_96%,#0d0a16)]"
        >
          <div className="mx-auto flex min-h-full w-full max-w-[1100px] flex-col px-3 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 sm:px-6 lg:max-w-[1560px]">
            {/* ------------------- the top edge ------------------- */}
            <div className="flex flex-wrap items-center gap-2 py-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setRotationHalted(true);
                    setWing("civ");
                    if (isIdm) setCurrentId("CIV-0001");
                  }}
                  aria-pressed={wing === "civ"}
                  className={cn(
                    "focus-glow inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 text-[12px] transition-all duration-200",
                    wing === "civ"
                      ? "border-[color-mix(in_srgb,var(--lp-violet)_65%,transparent)] bg-[color-mix(in_srgb,var(--lp-violet)_12%,transparent)] text-[var(--lp-violet-bright)]"
                      : "border-[var(--lp-edge)] text-[var(--lp-mute)]"
                  )}
                >
                  <Telescope className="size-3" aria-hidden="true" />
                  {t("Civilisations")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRotationHalted(true);
                    setWing("idw");
                    if (!isIdm) setCurrentId("IDM-0001");
                  }}
                  aria-pressed={wing === "idw"}
                  data-testid="chronoscope-wing-idw"
                  className={cn(
                    "focus-glow inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 text-[12px] transition-all duration-200",
                    wing === "idw"
                      ? "border-[color-mix(in_srgb,var(--lp-violet)_65%,transparent)] bg-[color-mix(in_srgb,var(--lp-violet)_12%,transparent)] text-[var(--lp-violet-bright)]"
                      : "border-[var(--lp-edge)] text-[var(--lp-mute)]"
                  )}
                >
                  <Sparkles className="size-3" aria-hidden="true" />
                  {t("Hyperspace wing")}
                </button>
              </div>

              <span className="mono-label hidden text-[9px] tracking-[0.2em] text-[var(--lp-faint)] lg:block">
                {t("CODEX EXOBIOLOGICA · THE CHRONOSCOPE")}
              </span>

              {/* THE HOUSE'S OWN HANDS — three quiet circular seals
                  (icon only, their word spoken in the tooltip): search,
                  the visit's keepsakes, and the way back to the landing.
                  No text buttons, no crowding — the crown whispers. */}
              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen((o) => !o);
                    setSavedOpen(false);
                  }}
                  aria-expanded={searchOpen}
                  aria-label={t("Search")}
                  title={t("Search")}
                  data-testid="chronoscope-search-toggle"
                  className={cn(
                    "focus-glow inline-flex size-10 items-center justify-center rounded-full border transition-all duration-200",
                    searchOpen
                      ? "border-[color-mix(in_srgb,var(--lp-violet)_60%,transparent)] bg-[color-mix(in_srgb,var(--lp-violet)_12%,transparent)] text-[var(--lp-violet-bright)]"
                      : "border-[var(--lp-edge)] text-[var(--lp-mute)] hover:text-[var(--lp-head)]"
                  )}
                >
                  <Search className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSavedOpen((o) => !o);
                    setSearchOpen(false);
                  }}
                  aria-expanded={savedOpen}
                  aria-label={t("Saved")}
                  title={t("Saved")}
                  data-testid="chronoscope-saved-toggle"
                  className={cn(
                    "focus-glow relative inline-flex size-10 items-center justify-center rounded-full border transition-all duration-200",
                    savedOpen
                      ? "border-[color-mix(in_srgb,var(--lp-violet)_60%,transparent)] bg-[color-mix(in_srgb,var(--lp-violet)_12%,transparent)] text-[var(--lp-violet-bright)]"
                      : "border-[var(--lp-edge)] text-[var(--lp-mute)] hover:text-[var(--lp-head)]"
                  )}
                >
                  <Bookmark className="size-4" aria-hidden="true" />
                  {saved.length > 0 && (
                    <span
                      className="mono-label absolute -right-0.5 -top-0.5 rounded-full px-1.5 text-[8.5px]"
                      style={{ background: `color-mix(in srgb, ${accent} 26%, transparent)`, color: "var(--lp-head)" }}
                    >
                      {saved.length}
                    </span>
                  )}
                </button>
                <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-[var(--lp-edge)]" />
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  aria-label={t("Minimise the chronoscope")}
                  title={t("Minimise the chronoscope")}
                  data-testid="chronoscope-minimise"
                  className="focus-glow inline-flex size-10 items-center justify-center rounded-full border border-[var(--lp-edge)] text-[var(--lp-mute)] transition-all duration-200 hover:text-[var(--lp-head)]"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* ------------------- the search drawer ------------------- */}
            {searchOpen && (
              <div className="rounded-2xl border border-[var(--lp-edge)] bg-[var(--lp-veil)] p-3" data-testid="chronoscope-search">
                <div className="flex items-center gap-2">
                  <label className="flex flex-1 items-center gap-2 rounded-full border border-[var(--lp-edge)] px-3.5 py-2">
                    <Search className="size-3.5 shrink-0 text-[var(--lp-faint)]" aria-hidden="true" />
                    <input
                      autoFocus
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setSearchPage(0);
                      }}
                      placeholder={t("Name, star, homeworld, or CIV-ID…")}
                      aria-label={t("Search the archive")}
                      className="w-full bg-transparent text-[13px] text-[var(--lp-head)] outline-none placeholder:text-[var(--lp-faint)]"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={resetSearch}
                    className="focus-glow min-h-[36px] rounded-full border border-[var(--lp-edge)] px-3 text-[12px] text-[var(--lp-mute)]"
                  >
                    {t("Clear")}
                  </button>
                </div>
                {query.trim() && (
                  <>
                    <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                      {searchSlice.map((r) => (
                        <li key={r.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setRotationHalted(true);
                              setCurrentId(r.id);
                              setSearchOpen(false);
                            }}
                            className="focus-glow flex w-full items-baseline gap-2 rounded-xl border border-transparent px-3 py-2 text-left transition-colors hover:border-[var(--lp-edge)] hover:bg-[var(--lp-veil)]"
                          >
                            <span className="mono-label text-[9px] tracking-[0.14em] text-[var(--lp-faint)]">
                              {r.id}
                            </span>
                            <span className="min-w-0 truncate text-[13px] text-[var(--lp-head)]">{r.name}</span>
                          </button>
                        </li>
                      ))}
                      {searchSlice.length === 0 && (
                        <li className="px-3 py-3 text-[13px] text-[var(--lp-mute)]">
                          {t("Nothing in the archive answers that name.")}
                        </li>
                      )}
                    </ul>
                    <div className="mt-2 flex items-center justify-between text-[12px] text-[var(--lp-mute)]">
                      <span className="mono-label text-[9px] tracking-[0.16em]">
                        {fmt(searchResults.length)} {t("records answer")} · {t("page")}{" "}
                        {searchPage + 1}/{searchPages}
                      </span>
                      <span className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={searchPage === 0}
                          onClick={() => setSearchPage((p) => Math.max(0, p - 1))}
                          className="focus-glow rounded-full border border-[var(--lp-edge)] px-3 py-1 disabled:opacity-40"
                        >
                          {t("Previous")}
                        </button>
                        <button
                          type="button"
                          disabled={searchPage + 1 >= searchPages}
                          onClick={() => setSearchPage((p) => p + 1)}
                          className="focus-glow rounded-full border border-[var(--lp-edge)] px-3 py-1 disabled:opacity-40"
                        >
                          {t("Next page")}
                        </button>
                      </span>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ------------------- the saved drawer ------------------- */}
            {savedOpen && (
              <div className="rounded-2xl border border-[var(--lp-edge)] bg-[var(--lp-veil)] p-3" data-testid="chronoscope-saved">
                {saved.length === 0 ? (
                  <p className="px-1 py-2 text-[13px] text-[var(--lp-mute)]">
                    {t("Nothing kept for this visit yet — the bookmark rests above the card.")}
                  </p>
                ) : (
                  <ul className="grid gap-1 sm:grid-cols-3">
                    {saved.map((id) => (
                      <li key={id}>
                        <button
                          type="button"
                          onClick={() => {
                            setRotationHalted(true);
                            setCurrentId(id);
                            setSavedOpen(false);
                          }}
                          className="focus-glow flex w-full items-baseline gap-2 rounded-xl border border-transparent px-3 py-2 text-left hover:border-[var(--lp-edge)]"
                        >
                          <span className="mono-label text-[9px] tracking-[0.14em] text-[var(--lp-faint)]">{id}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* ------------------- the dial and its card ------------------- */}
            <div className="relative flex flex-1 items-center justify-center py-4">
              {/* the two neighbour shells — lightweight, imageless */}
              <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-[150px] items-center xl:flex" aria-hidden="true">
                <NeighbourShell dir="left" navList={navList} currentId={currentId} rows={rows} idm={idm} isIdm={isIdm} />
              </div>
              <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[150px] items-center xl:flex" aria-hidden="true">
                <NeighbourShell dir="right" navList={navList} currentId={currentId} rows={rows} idm={idm} isIdm={isIdm} />
              </div>

              {/* the broken chrono dial — static SVG, brief turn on travel */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 size-[min(96vw,780px)] -translate-x-1/2 -translate-y-1/2"
              >
                <svg viewBox="0 0 200 200" className="size-full">
                  <g
                    style={{
                      transform: `rotate(${dialTurn}deg)`,
                      transformOrigin: "100px 100px",
                      transition: "transform 240ms ease-out",
                    }}
                  >
                    <circle cx="100" cy="100" r="88" fill="none" stroke="hsl(42 32% 62%)" strokeOpacity="0.34" strokeWidth="0.5" strokeDasharray="120 8 60 8 30 8" />
                    {Array.from({ length: 24 }, (_, k) => {
                      const a = (Math.PI * 2 * k) / 24;
                      const r1 = k % 2 === 0 ? 82 : 85;
                      const x1 = 100 + Math.cos(a) * r1;
                      const y1 = 100 + Math.sin(a) * r1;
                      const x2 = 100 + Math.cos(a) * 88;
                      const y2 = 100 + Math.sin(a) * 88;
                      return (
                        <line
                          key={k}
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke="hsl(42 32% 62%)"
                          strokeOpacity={k % 2 === 0 ? 0.5 : 0.28}
                          strokeWidth="0.5"
                        />
                      );
                    })}
                  </g>
                  <circle cx="100" cy="12" r="3.2" fill="hsl(42 32% 72%)" fillOpacity="0.75" />
                  <circle cx="100" cy="188" r="1.4" fill={accent} fillOpacity="0.8" />
                </svg>
              </div>

              {/* THE CARD — one active profile. ON DESKTOP THE WHOLE
                  RECORD AT ONCE: the four faces (being · world ·
                  technology · life) on the left, the artwork standing
                  in the middle, the record's own information on the
                  right — the full spread on one screen, no scrolling
                  up and down to read it. */}
              <article
                data-testid="chronoscope-card"
                className="relative z-10 w-full max-w-[680px] overflow-hidden rounded-2xl border bg-[color-mix(in_srgb,var(--lp-veil-solid)_88%,transparent)] shadow-[0_24px_80px_-32px_rgba(20,12,40,0.5)] lg:grid lg:max-w-[1560px] lg:grid-cols-[minmax(230px,0.8fr)_minmax(460px,1.7fr)_minmax(330px,1.25fr)] lg:items-stretch"
                style={{ borderColor: `color-mix(in srgb, ${accent} 42%, var(--lp-edge))` }}
              >
                {/* the card's face — one primary image decodes here.
                    Desktop: the artwork takes the MIDDLE column, in the
                    SAME LINE as both side sections, filling its whole
                    cell (cover — never a grey band), the record's main
                    focus. One single row: no empty cell beneath. */}
                <div
                  className={cn(
                    "relative aspect-[3/2] w-full overflow-hidden lg:order-2 lg:border-x",
                    readyFile && "cursor-zoom-in"
                  )}
                  style={{
                    borderColor: `color-mix(in srgb, ${accent} 24%, var(--lp-edge))`,
                    background:
                      "color-mix(in srgb, var(--lp-deep) 88%, #0d0a16)",
                  }}
                  onClick={readyFile ? () => setZoomOpen(true) : undefined}
                >
                  {readyFile ? (
                    <Image
                      key={`${currentId}/${roleKey}`}
                      src={`/chronoscope/art/${readyFile}`}
                      alt={`${currentId} · ${t("role")}: ${roleKey}`}
                      fill
                      unoptimized
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 680px, 820px"
                      className="object-cover"
                      priority={role === 0}
                    />
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[color-mix(in_srgb,var(--lp-violet)_6%,var(--lp-veil-solid))]">
                      <div className="size-[46%] max-h-[180px] max-w-[180px]" aria-hidden="true">
                        <PendingPlate id={currentId} hue={hue} />
                      </div>
                      <p className="mono-label px-4 text-center text-[9px] uppercase tracking-[0.24em] text-[var(--lp-faint)]" data-testid="chronoscope-pending">
                        {loading
                          ? `${currentId} · ${t("the record is arriving…")}`
                          : `${currentId} · ${t("artwork pending — awaiting its own illustration")}`}
                      </p>
                    </div>
                  )}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-[linear-gradient(to_top,color-mix(in_srgb,var(--lp-veil-solid)_88%,transparent),transparent)]"
                  />
                  {readyFile && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setZoomOpen(true);
                      }}
                      data-testid="chronoscope-zoom"
                      aria-label={t("Enlarge the artwork")}
                      className="focus-glow absolute left-2.5 top-2.5 flex size-11 items-center justify-center rounded-full border bg-[color-mix(in_srgb,var(--lp-veil-solid)_82%,transparent)]"
                      style={{ borderColor: `color-mix(in srgb, ${accent} 44%, transparent)` }}
                    >
                      <ZoomIn
                        className="size-4.5"
                        style={{ color: accent }}
                        aria-hidden="true"
                      />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={toggleSave}
                    data-testid="chronoscope-save"
                    aria-pressed={saved.includes(currentId)}
                    aria-label={saved.includes(currentId) ? t("Kept for this visit") : t("Save for this visit")}
                    className="focus-glow absolute right-2.5 top-2.5 flex size-11 items-center justify-center rounded-full border bg-[color-mix(in_srgb,var(--lp-veil-solid)_82%,transparent)] backdrop-none"
                    style={{ borderColor: `color-mix(in srgb, ${accent} 44%, transparent)` }}
                  >
                    <Bookmark
                      className={cn("size-4", saved.includes(currentId) ? "fill-current" : "")}
                      style={{ color: saved.includes(currentId) ? accent : "var(--lp-mute)" }}
                      aria-hidden="true"
                    />
                  </button>

                  {/* THE ARTWORK'S OWN WALK — the travel hands now live
                      where the eye already is: two quiet circles at the
                      image's edges (carousel-true), the record's walk
                      without a console beneath. They stop the click so a
                      travel never enlarges the plate. */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setRotationHalted(true);
                      step(-1);
                    }}
                    data-testid="chronoscope-art-prev"
                    aria-label={t("Previous profile")}
                    className="focus-glow absolute left-2.5 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border bg-[color-mix(in_srgb,var(--lp-veil-solid)_72%,transparent)] transition-all duration-200 hover:bg-[color-mix(in_srgb,var(--lp-veil-solid)_92%,transparent)]"
                    style={{ borderColor: `color-mix(in srgb, ${accent} 38%, transparent)` }}
                  >
                    <ChevronLeft className="size-4 text-[var(--lp-head)]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setRotationHalted(true);
                      step(1);
                    }}
                    data-testid="chronoscope-art-next"
                    aria-label={t("Next profile")}
                    className="focus-glow absolute right-2.5 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border bg-[color-mix(in_srgb,var(--lp-veil-solid)_72%,transparent)] transition-all duration-200 hover:bg-[color-mix(in_srgb,var(--lp-veil-solid)_92%,transparent)]"
                    style={{ borderColor: `color-mix(in srgb, ${accent} 38%, transparent)` }}
                  >
                    <ChevronRight className="size-4 text-[var(--lp-head)]" aria-hidden="true" />
                  </button>
                </div>

                {/* the card's voice — the record's own information.
                    Desktop: the RIGHT column. */}
                <div className="flex flex-col p-4 sm:p-5 lg:order-3 lg:py-5">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="mono-label text-[9px] tracking-[0.2em]" style={{ color: accent }}>
                      {counter}
                    </p>
                    {isIdm && idmRecord?.ontologicalStability && (
                      <span className="mono-label text-[8.5px] tracking-[0.16em] text-[var(--lp-faint)]">
                        {idmRecord.ontologicalStability}
                      </span>
                    )}
                  </div>
                  <h3
                    id="chrono-card-title"
                    tabIndex={-1}
                    className="mt-1 font-[family-name:var(--font-cinzel)] text-[21px] font-semibold leading-tight tracking-wide text-[var(--lp-head)] outline-none sm:text-[26px]"
                  >
                    {displayName}
                  </h3>
                  {displayEpithet && (
                    <p className="mt-1 text-[13.5px] italic leading-snug text-[var(--lp-gold)]">
                      {displayEpithet}
                    </p>
                  )}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {factChips.map((chip) => (
                      <span
                        key={chip}
                        className="max-w-full truncate rounded-full border border-[var(--lp-edge)] px-2.5 py-1 text-[11px] text-[var(--lp-body-soft)]"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>

                  {/* THE RECORD'S OWN DESK — the narrative breathes first
                      (the society's own words right beneath the name),
                      then the identity table, then the archival quote:
                      story, facts, memory — the reading's own order */}
                  <div className="mt-3 hidden lg:block">
                    {civRecord?.society && (
                      <Prose title={t("Society & architecture")} body={civRecord.society} />
                    )}
                    {civRecord && (
                      <div className={cn(civRecord.society && "mt-3")}>
                        <FieldGrid
                          rows={[
                            [t("Star system"), civRecord?.star],
                            [t("Homeworld"), civRecord?.home],
                            [t("Kinship"), civRecord?.kinship],
                            [t("Development"), civRecord?.kard],
                            [t("Gravity"), civRecord?.g != null ? `${civRecord.g} g` : undefined],
                            [t("Atmosphere"), civRecord?.atm],
                            [t("Governance"), civRecord?.gov],
                            [t("Population"), civRecord?.pop],
                          ]}
                          cols={1}
                        />
                      </div>
                    )}
                    {civRecord?.q?.t && (
                      <div className="mt-3">
                        <QuoteBlock text={civRecord.q.t} source={civRecord.q.s} />
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--lp-edge)] pt-3 lg:mt-auto">
                    <button
                      type="button"
                      onClick={() => setDetailsOpen(true)}
                      data-testid="chronoscope-details"
                      /* THE PHONE'S OWN LAW — no second page on the
                         phone: the card itself carries the whole record
                         (the deeper chapters ride beneath, arranged
                         once), so the visitor simply keeps scrolling. */
                      className="focus-glow hidden min-h-[44px] items-center rounded-full border border-[var(--lp-edge)] px-4 text-[12.5px] text-[var(--lp-head)] transition-colors hover:border-[color-mix(in_srgb,var(--lp-violet)_55%,transparent)] sm:inline-flex"
                    >
                      {t("Open the full record")}
                    </button>
                    {!isIdm && civRecord && (
                      <button
                        type="button"
                        onClick={() => setCivChatOpen(true)}
                        data-testid="chronoscope-speak"
                        className="focus-glow inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 text-[12.5px] text-[var(--lp-head)] transition-colors"
                        style={{ borderColor: `color-mix(in srgb, ${accent} 55%, var(--lp-edge))` }}
                      >
                        <Sparkles className="size-3.5" aria-hidden="true" style={{ color: accent }} />
                        {t("Speak with this civilization")}
                      </button>
                    )}
                    {!isIdm && readyFile && (
                      <span className="mono-label text-[8.5px] tracking-[0.14em] text-[var(--lp-faint)]">
                        {t("ready artwork · unique-batch audited")}
                      </span>
                    )}
                  </div>
                </div>

                {/* THE FOUR FACES — being · world · technology · life
                    (entity · geometry · locus · voices on the other
                    wing). Desktop: the LEFT column, the roles' own
                    shore beside the artwork — a quiet vertical rail:
                    one hairline, one accent breath on the active face,
                    the record's four ways of being read like chapters. */}
                <div className="p-4 pt-0 sm:p-5 sm:pt-0 lg:order-1 lg:flex lg:flex-col lg:py-5 lg:pl-5 lg:pr-0">
                  <div
                    className="mt-3.5 grid grid-cols-4 gap-1 border-t border-[var(--lp-edge)] pt-3 lg:mt-0 lg:grid-cols-1 lg:gap-0 lg:border-t-0 lg:pt-0"
                    role="tablist"
                    aria-label={t("The profile's four faces")}
                  >
                    {(isIdm
                      ? [t("Entity"), t("Geometry"), t("Locus"), t("Voices")]
                      : [t("Being"), t("World"), t("Technology"), t("Life")]
                    ).map((label, i) => (
                      <button
                        key={label}
                        type="button"
                        role="tab"
                        aria-selected={role === i}
                        onClick={() => setRole(i)}
                        className={cn(
                          "focus-glow relative min-h-[44px] rounded-lg text-[12px] transition-all duration-200 lg:min-h-[46px] lg:rounded-none lg:rounded-r-xl lg:py-2 lg:pl-4 lg:pr-3 lg:text-left lg:text-[12.5px]",
                          role === i
                            ? "font-semibold"
                            : "border-transparent text-[var(--lp-mute)] hover:text-[var(--lp-head)]"
                        )}
                        style={
                          role === i
                            ? {
                                background: `color-mix(in srgb, ${accent} 10%, transparent)`,
                                color: "var(--lp-head)",
                              }
                            : undefined
                        }
                      >
                        {/* the accent's own breath — a 2px spine living on
                            the active face's left edge (the rail's marker) */}
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute inset-y-1 left-0 w-[2px] rounded-full transition-opacity duration-200 lg:block",
                            role === i ? "opacity-100" : "opacity-0"
                          )}
                          style={{ background: accent }}
                        />
                        {/* the phone's own marker — a small dot under the
                            active face in the compact four-across row */}
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute inset-x-0 bottom-0.5 mx-auto h-[2px] w-6 rounded-full transition-opacity duration-200 lg:hidden",
                            role === i ? "opacity-100" : "opacity-0"
                          )}
                          style={{ background: accent }}
                        />
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* the role's short context — a breath, not a wall */}
                  <RoleContext
                    role={role}
                    civ={civRecord}
                    idm={idmRecord}
                    t={t}
                  />
                </div>

                {/* THE PHONE'S WHOLE RECORD — on mobile there is no
                    second page: the deeper chapters ride beneath the
                    card itself, arranged once (the desk's own fields,
                    society, chronicle, anatomy and the three panels) —
                    the visitor simply keeps scrolling, nothing repeats,
                    nothing is withheld. Desktop keeps the sheet. */}
                <div className="space-y-5 border-t border-[var(--lp-edge)] p-4 pb-6 sm:p-5 lg:hidden">
                  {civRecord && (
                    <>
                      <FieldGrid
                        rows={[
                          [t("Star system"), civRecord.star],
                          [t("Sector"), civRecord.sector],
                          [t("Coordinates"), civRecord.coords],
                          [t("Distance"), typeof civRecord.d === "number" ? `${fmt(civRecord.d)} LY` : (civRecord.d ?? undefined) as string | undefined],
                          [t("Homeworld"), civRecord.home],
                          [t("Kinship"), civRecord.kinship],
                          [t("Development"), civRecord.kard],
                          [t("Biochemistry"), civRecord.bio],
                          [t("Morphology"), civRecord.morph],
                          [t("Gravity"), civRecord.g != null ? `${civRecord.g} g` : undefined],
                          [t("Atmosphere"), civRecord.atm],
                          [t("Governance"), civRecord.gov],
                          [t("Communication"), civRecord.comm],
                          [t("Population"), civRecord.pop],
                          [t("Catalogued"), civRecord.year ? String(civRecord.year) : undefined],
                        ]}
                      />
                      <Prose title={t("Society & architecture")} body={civRecord.society} />
                      <Prose title={t("Chronicle")} body={civRecord.chron} />
                      <Prose title={t("Anatomy & integration")} body={civRecord.anat} />
                      <TechPanel civ={civRecord} t={t} />
                      <BiotaPanel civ={civRecord} t={t} />
                      <VistaPanel civ={civRecord} t={t} />
                      {civRecord.q?.t && (
                        <QuoteBlock text={civRecord.q.t} source={civRecord.q.s} />
                      )}
                    </>
                  )}
                  {idmRecord && (
                    <>
                      <FieldGrid
                        rows={[
                          [t("Classification"), idmRecord.classification],
                          [t("Dimensionality"), idmRecord.dimensionality],
                          [t("Resonance substrate"), idmRecord.resonanceSubstrate],
                          [t("Phenomenological locus"), idmRecord.phenomenologicalLocus],
                          [t("Communication mode"), idmRecord.communicationMode],
                          [t("Ontological stability"), idmRecord.ontologicalStability],
                        ]}
                      />
                      <Prose title={t("Phenomenology & encounters")} body={idmRecord.phenomenologyAndEncounters} />
                      <Prose title={t("Hyper-geometric anatomy")} body={idmRecord.hyperGeometricAnatomy} />
                      <Prose title={t("Cognitive impact & messages")} body={idmRecord.cognitiveImpactAndMessages} />
                      {idmRecord.archivalQuote && (
                        <QuoteBlock text={idmRecord.archivalQuote} source={idmRecord.quoteAttribution} />
                      )}
                    </>
                  )}
                </div>
              </article>
            </div>

            {/* ------------------- the bottom console -------------------
                SLIMMED TO ITS TRUTH: the walk lives on the artwork's
                own edges now, so the console carries ONE hand — the
                Discover seal — and the record's address beside it.
                The phone keeps it sticky (the thumb's own shore); the
                desk lets it rest as a quiet closing line. */}
            <div
              className="sticky bottom-0 z-10 -mx-3 mt-auto border-t border-[var(--lp-edge)] bg-[color-mix(in_srgb,var(--lp-deep)_90%,transparent)] px-3 pb-[max(env(safe-area-inset-bottom),10px)] pt-2.5 sm:-mx-6 sm:px-6 lg:sticky lg:bg-transparent lg:backdrop-blur-none"
              data-testid="chronoscope-console"
            >
              <div className="flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={discover}
                  data-testid="chronoscope-discover-big"
                  className="focus-glow flex h-[52px] items-center gap-2.5 rounded-full border px-6 font-semibold tracking-[0.18em] transition-transform duration-200 active:scale-95"
                  style={{
                    borderColor: `color-mix(in srgb, ${accent} 70%, transparent)`,
                    color: accent,
                    background: `color-mix(in srgb, ${accent} 8%, transparent)`,
                  }}
                >
                  <Sparkles className="size-4" aria-hidden="true" />
                  <span className="mono-label text-[10px] uppercase">{t("Discover")}</span>
                  <span className="mono-label text-[8.5px] opacity-70">
                    {wing === "idw" ? t("hyperspace") : t("an unseen record")}
                  </span>
                </button>
                <p
                  className="mono-label text-[8.5px] tracking-[0.18em] text-[var(--lp-faint)]"
                  data-testid="chronoscope-console-counter"
                >
                  {counter}
                </p>
              </div>
            </div>
          </div>

          {/* ------------------- the bounded details sheet ------------------- */}
          {detailsOpen && (
            <DetailsSheet
              t={t}
              civ={civRecord}
              idm={idmRecord}
              accent={accent}
              artFile={readyFile}
              beingFile={readyMap.get(`${currentId}/being`)}
              worldFile={readyMap.get(`${currentId}/world`)}
              recordId={currentId}
              scrollRef={detailsScroll}
              onClose={() => setDetailsOpen(false)}
            />
          )}
        </div>,
          document.body
        )}

      {civChatOpen && civRecord && !isIdm && (
        <CivilizationChat
          civ={civRecord}
          accent={accent}
          beingFile={readyMap.get(`${currentId}/being`)}
          onClose={() => setCivChatOpen(false)}
        />
      )}

      {/* ------------- the zoom plate — the artwork at full size ------------- */}
      <ZoomOverlay
        t={t}
        open={zoomOpen}
        onClose={() => setZoomOpen(false)}
        entityId={currentId}
        displayName={displayName}
        role={role}
        setRole={setRole}
        readyMap={readyMap}
        hue={hue}
        isIdm={isIdm}
      />
    </div>
  );
}

/* ------------------- the zoom plate ------------------- */

/* the artwork at its full size — a fixed plate above everything,
   closed by Esc, the hand, or the backdrop; the four faces stay
   reachable inside so every image of the record can be studied */
function ZoomOverlay({
  t,
  open,
  onClose,
  entityId,
  displayName,
  role,
  setRole,
  readyMap,
  hue,
  isIdm,
}: {
  t: (s: string) => string;
  open: boolean;
  onClose: () => void;
  entityId: string;
  displayName: string;
  role: number;
  setRole: (n: number) => void;
  readyMap: Map<string, string>;
  hue?: number | null;
  isIdm: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setRole((role + 3) % 4);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setRole((role + 1) % 4);
      }
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose, role, setRole]);

  if (!open) return null;

  const accent = hueAccent(hue);
  const file = isIdm ? undefined : readyMap.get(`${entityId}/${ROLE_KEYS[role]}`);
  const labels = isIdm
    ? [t("Entity"), t("Geometry"), t("Locus"), t("Voices")]
    : [t("Being"), t("World"), t("Technology"), t("Life")];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("The artwork enlarged")}
      data-testid="chronoscope-zoom-overlay"
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[color-mix(in_srgb,var(--lp-deep)_97%,#080510)] p-4"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        data-testid="chronoscope-zoom-close"
        aria-label={t("Close the enlarged artwork")}
        className="focus-glow absolute right-3 top-3 flex size-11 items-center justify-center rounded-full border border-[var(--lp-edge)] bg-[color-mix(in_srgb,var(--lp-veil-solid)_70%,transparent)] text-[var(--lp-mute)] sm:right-5 sm:top-5"
      >
        <X className="size-4" aria-hidden="true" />
      </button>

      <div
        className="flex max-h-full flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        {file ? (
          <div
            data-testid="chronoscope-zoom-image"
            className="relative h-[min(72dvh,512px)] w-[min(92vw,768px)] overflow-hidden rounded-xl border"
            style={{ borderColor: `color-mix(in srgb, ${accent} 40%, var(--lp-edge))` }}
          >
            <Image
              key={`${entityId}/${ROLE_KEYS[role]}`}
              src={`/chronoscope/art/${file}`}
              alt={`${entityId} · ${displayName} · ${labels[role]}`}
              fill
              unoptimized
              sizes="768px"
              className="object-contain"
              priority
            />
          </div>
        ) : (
          <div
            className="flex h-[min(52dvh,380px)] w-[min(92vw,560px)] items-center justify-center rounded-xl border border-[var(--lp-edge)]"
            aria-hidden="true"
          >
            <div className="size-[46%]">
              <PendingPlate id={entityId} hue={hue} />
            </div>
          </div>
        )}

        <p className="mono-label mt-3 text-center text-[9px] uppercase tracking-[0.24em] text-[var(--lp-faint)]">
          {entityId} · {displayName} · {labels[role]}
          {!file && ` · ${t("artwork pending — awaiting its own illustration")}`}
        </p>

        {/* the four faces, reachable inside the plate */}
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {labels.map((label, i) => {
            const has = readyMap.has(`${entityId}/${ROLE_KEYS[i]}`);
            return (
              <button
                key={label}
                type="button"
                disabled={!has}
                onClick={() => setRole(i)}
                aria-pressed={role === i}
                className={cn(
                  "focus-glow min-h-[44px] rounded-full border px-4 text-[12px] transition-colors disabled:cursor-not-allowed disabled:opacity-35",
                  role === i ? "font-semibold" : "text-[var(--lp-mute)]"
                )}
                style={
                  role === i
                    ? {
                        borderColor: `color-mix(in srgb, ${accent} 55%, transparent)`,
                        background: `color-mix(in srgb, ${accent} 10%, transparent)`,
                        color: "var(--lp-head)",
                      }
                    : { borderColor: "var(--lp-edge)" }
                }
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </div>,
    document.body
  );
}

/* --------------------- the neighbour shells --------------------- */

function NeighbourShell({
  dir,
  navList,
  currentId,
  rows,
  idm,
  isIdm,
}: {
  dir: "left" | "right";
  navList: string[];
  currentId: string;
  rows: ChronoRow[];
  idm: IdmRecord[];
  isIdm: boolean;
}) {
  const at = navList.indexOf(currentId);
  const nextId = at === -1 ? null : navList[(at + (dir === "left" ? -1 : 1) + navList.length) % navList.length];
  if (!nextId) return null;
  const name = isIdm
    ? idm.find((e) => e.id === nextId)?.name
    : rows.find((r) => r.i === nextId)?.n;
  return (
    <div
      className={cn(
        "w-full rounded-xl border border-[var(--lp-edge)] px-3 py-4 opacity-55",
        dir === "left" ? "text-right" : "text-left"
      )}
    >
      <p className="mono-label text-[8px] tracking-[0.16em] text-[var(--lp-faint)]">{nextId}</p>
      <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--lp-mute)]">{name}</p>
    </div>
  );
}

/* ------------------- the role's short context ------------------- */

function RoleContext({
  role,
  civ,
  idm,
  t,
}: {
  role: number;
  civ: CivRecord | null;
  idm: IdmRecord | null;
  t: (s: string) => string;
}) {
  if (idm) {
    const byRole = [
      idm.summary,
      idm.hyperGeometricAnatomy ?? idm.dimensionality,
      idm.phenomenologicalLocus,
      idm.phenomenologyAndEncounters,
    ];
    const text = byRole[role];
    if (!text) return null;
    return (
      <>
        <p className="mt-3 line-clamp-4 text-[13px] leading-[1.75] text-[var(--lp-body)] lg:line-clamp-none">
          {text}
        </p>
        {idm.cognitiveImpactAndMessages && (
          <p className="mt-3 hidden border-t border-[var(--lp-edge)] pt-3 text-[12.5px] leading-[1.75] text-[var(--lp-body-soft)] lg:block">
            {idm.cognitiveImpactAndMessages}
          </p>
        )}
      </>
    );
  }
  if (!civ) return null;
  const vista = (civ.vista ?? {}) as Record<string, string>;
  const tech = (civ.tech ?? {}) as Record<string, unknown>;
  const biota = (civ.biota ?? {}) as Record<string, string>;
  const byRole = [
    civ.morph,
    vista.cap || vista.analysis || civ.society,
    (tech.sum as string) || undefined,
    biota.sum,
  ];
  const text = byRole[role];
  if (!text) return null;
  return (
    <>
      {/* THE FACE'S OWN WORDS — full on the desk (the spread was built
          to be read at once), breathing clamped on the small screens */}
      <p className="mt-3 line-clamp-4 text-[13px] leading-[1.75] text-[var(--lp-body)] lg:line-clamp-none">
        {text}
      </p>
      {/* THE RECORD'S THESIS — the overview beneath the face's words,
          so the left shore carries more of the record on the desk */}
      {civ.thesis && (
        <p className="mt-3 hidden border-t border-[var(--lp-edge)] pt-3 text-[12.5px] leading-[1.75] text-[var(--lp-body-soft)] lg:block">
          {civ.thesis}
        </p>
      )}
    </>
  );
}

/* ------------------- the bounded details sheet ------------------- */

/* THE TRIPTYCH — three adjacent facets of one record: the BEING's
   portrait · the live DESCRIPTION · the WORLD. Each plate is the
   record's own artwork when the Codex holds it; when it does not, the
   facet says so honestly (never another record's picture standing in).
   Desktop: three columns entering 40 ms apart, once, by transform and
   opacity; phone: stacked and readable, nothing to swipe. */
function CodexTriptych({
  t,
  civ,
  accent,
  beingFile,
  worldFile,
}: {
  t: (s: string) => string;
  civ: CivRecord;
  accent: string;
  beingFile?: string;
  worldFile?: string;
}) {
  const plate = (file: string | undefined, label: string) => (
    <figure
      className="overflow-hidden rounded-xl border"
      style={{ borderColor: `color-mix(in srgb, ${accent} 30%, var(--lp-edge))`, background: "color-mix(in srgb, var(--lp-deep) 88%, #0d0a16)" }}
    >
      {file ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/chronoscope/art/${file}`} alt={`${civ.i} — ${label}`} loading="lazy" className="block aspect-[3/2] w-full object-cover" />
      ) : (
        <div className="flex aspect-[3/2] w-full items-center justify-center p-4 text-center">
          <p className="mono-label text-[9px] tracking-[0.16em] text-[var(--lp-faint)]">
            {t("This plate is not yet illustrated in the Codex")}
          </p>
        </div>
      )}
      <figcaption className="mono-label border-t px-3 py-1.5 text-[9px] tracking-[0.2em]" style={{ color: accent, borderColor: `color-mix(in srgb, ${accent} 20%, var(--lp-edge))` }}>
        {label}
      </figcaption>
    </figure>
  );
  const facet = "frag-facet min-w-0";
  return (
    <div className="grid gap-3 lg:grid-cols-3" data-testid="codex-triptych">
      <div className={facet} style={{ animationDelay: "0ms" }}>{plate(beingFile, t("THE BEING"))}</div>
      <div className={facet} style={{ animationDelay: "40ms" }}>
        <div
          className="h-full rounded-xl border p-3.5"
          style={{ borderColor: `color-mix(in srgb, ${accent} 30%, var(--lp-edge))` }}
        >
          <p className="mono-label text-[9px] tracking-[0.2em]" style={{ color: accent }}>{t("THE RECORD")}</p>
          <h3 className="mt-1 font-serif text-[18px] leading-snug text-[var(--lp-head)]">{civ.n}</h3>
          <p className="mt-0.5 text-[12.5px] text-[var(--lp-mute)]">{civ.e}</p>
          {civ.thesis && <p className="mt-2.5 text-[14px] leading-relaxed text-[var(--lp-body,var(--lp-head))]">{civ.thesis}</p>}
          <p className="mt-3 text-[11px] italic text-[var(--lp-faint)]">
            {t("The Interplanetary Codex, as the Mirror reflects it — offered, never argued. Take what resonates.")}
          </p>
        </div>
      </div>
      <div className={facet} style={{ animationDelay: "80ms" }}>{plate(worldFile, t("THE WORLD"))}</div>
    </div>
  );
}

function DetailsSheet({
  t,
  civ,
  idm,
  accent,
  artFile,
  beingFile,
  worldFile,
  recordId,
  scrollRef,
  onClose,
}: {
  t: (s: string) => string;
  civ: CivRecord | null;
  idm: IdmRecord | null;
  accent: string;
  /** the being's and the world's own plates (when the Codex holds them) */
  beingFile?: string;
  worldFile?: string;
  /** the record's own artwork — shown whole at the sheet's head */
  artFile?: string;
  recordId: string;
  scrollRef: React.MutableRefObject<number>;
  onClose: () => void;
}) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  /* THE BAR THAT YIELDS — scroll down and the top bar (with its close
     hand) folds away; scroll up a breath and it returns. On the phone
     the record's words own the glass, and the bar answers the thumb. */
  const [barGone, setBarGone] = useState(false);
  const lastTopRef = useRef(0);

  const onScroll = useCallback(() => {
    const el = sheetRef.current;
    if (!el) return;
    const top = el.scrollTop;
    const delta = top - lastTopRef.current;
    if (Math.abs(delta) > 6) {
      setBarGone(delta > 0 && top > 56);
      lastTopRef.current = top;
    }
  }, []);

  useEffect(() => {
    const el = sheetRef.current;
    if (el) {
      el.scrollTop = scrollRef.current;
      lastTopRef.current = el.scrollTop;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      if (el) scrollRef.current = el.scrollTop;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, scrollRef]);

  return (
    <div
      className="fixed inset-x-0 bottom-0 top-auto z-[90] flex max-h-[94dvh] items-stretch justify-center sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={t("The full record")}
      data-testid="chronoscope-details-sheet"
    >
      <div
        ref={sheetRef}
        onScroll={onScroll}
        className="nice-scroll w-full max-w-[880px] overflow-y-auto overscroll-contain rounded-t-3xl border border-b-0 bg-[color-mix(in_srgb,var(--lp-deep)_97%,transparent)] px-4 pb-8 pt-3 shadow-[0_-20px_60px_-30px_rgba(10,6,24,0.6)] sm:rounded-3xl sm:border sm:px-6 sm:pb-10 lg:max-w-[1080px]"
        style={{ borderColor: `color-mix(in srgb, ${accent} 30%, var(--lp-edge))` }}
      >
        <div
          className={cn(
            "sticky top-0 z-10 -mx-4 mb-2 flex items-center justify-between gap-2 bg-[color-mix(in_srgb,var(--lp-deep)_97%,transparent)] px-4 pb-2 pt-1 transition-all duration-300 sm:-mx-6 sm:px-6",
            barGone &&
              "pointer-events-none -translate-y-2 opacity-0"
          )}
          data-testid="chronoscope-details-bar"
        >
          <p className="mono-label text-[9px] tracking-[0.2em]" style={{ color: accent }}>
            {idm?.id ?? civ?.i} · {t("THE FULL RECORD")}
          </p>
          <button
            type="button"
            onClick={onClose}
            data-testid="chronoscope-details-close"
            aria-label={t("Close the record")}
            className="focus-glow flex size-11 items-center justify-center rounded-full border border-[var(--lp-edge)] text-[var(--lp-mute)]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* the record's own artwork — shown WHOLE at the head: nothing
            cropped, the plate in its full proportions (its own dark
            behind it), the record reads with its face at hand */}
        {civ && !idm && (
          <CodexTriptych
            t={t}
            key={recordId}
            civ={civ}
            accent={accent}
            beingFile={beingFile}
            worldFile={worldFile}
          />
        )}
        {artFile && !civ && (
          <figure
            className="overflow-hidden rounded-2xl border"
            style={{
              borderColor: `color-mix(in srgb, ${accent} 26%, var(--lp-edge))`,
              background: "color-mix(in srgb, var(--lp-deep) 88%, #0d0a16)",
            }}
            data-testid="chronoscope-details-art"
          >
            <img
              src={`/chronoscope/art/${artFile}`}
              alt={`${recordId} — ${t("The record's artwork")}`}
              className="mx-auto block max-h-[42dvh] w-full max-w-[720px] object-contain"
              loading="lazy"
            />
          </figure>
        )}

        {idm && (
          <div className="space-y-5 pb-2">
            <Prose title={t("Summary")} body={idm.summary} />
            <FieldGrid
              rows={[
                [t("Classification"), idm.classification],
                [t("Dimensionality"), idm.dimensionality],
                [t("Resonance substrate"), idm.resonanceSubstrate],
                [t("Phenomenological locus"), idm.phenomenologicalLocus],
                [t("Communication mode"), idm.communicationMode],
                [t("Ontological stability"), idm.ontologicalStability],
              ]}
            />
            <Prose title={t("Phenomenology & encounters")} body={idm.phenomenologyAndEncounters} />
            <Prose title={t("Hyper-geometric anatomy")} body={idm.hyperGeometricAnatomy} />
            <Prose title={t("Cognitive impact & messages")} body={idm.cognitiveImpactAndMessages} />
            {idm.archivalQuote && (
              <QuoteBlock text={idm.archivalQuote} source={idm.quoteAttribution} />
            )}
          </div>
        )}

        {civ && (
          <div className="space-y-5 pb-2">
            {/* THE DESK ALREADY SHOWS IT — on desktop the opening
                thesis, the identity table's own eight fields, the
                society's words and the quote stand on the desk spread;
                the sheet carries only what the desk does not (nothing
                ever reads twice). On the phone the sheet is the record's
                only deep page, so it keeps every word. */}
            <div className="lg:hidden">
              <Prose title={t("Overview")} body={civ.thesis} />
            </div>
            <FieldGrid
              rows={[
                [t("Sector"), civ.sector],
                [t("Coordinates"), civ.coords],
                [t("Distance"), typeof civ.d === "number" ? `${fmt(civ.d)} LY` : (civ.d ?? undefined) as string | undefined],
                [t("Biochemistry"), civ.bio],
                [t("Morphology"), civ.morph],
                [t("Communication"), civ.comm],
                [t("Catalogued"), civ.year ? String(civ.year) : undefined],
              ]}
            />
            <div className="lg:hidden">
              <FieldGrid
                rows={[
                  [t("Star system"), civ.star],
                  [t("Homeworld"), civ.home],
                  [t("Kinship"), civ.kinship],
                  [t("Development"), civ.kard],
                  [t("Gravity"), civ.g != null ? `${civ.g} g` : undefined],
                  [t("Atmosphere"), civ.atm],
                  [t("Governance"), civ.gov],
                  [t("Population"), civ.pop],
                ]}
              />
              <Prose title={t("Society & architecture")} body={civ.society} />
            </div>
            <Prose title={t("Chronicle")} body={civ.chron} />
            <Prose title={t("Anatomy & integration")} body={civ.anat} />
            <TechPanel civ={civ} t={t} />
            <BiotaPanel civ={civ} t={t} />
            <VistaPanel civ={civ} t={t} />
            {civ.q?.t && (
              <div className="lg:hidden">
                <QuoteBlock text={civ.q.t} source={civ.q.s} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function Prose({ title, body }: { title: string; body?: string | null }) {
  if (!body) return null;
  return (
    <section>
      <h4 className="mono-label text-[10px] uppercase tracking-[0.24em] text-[var(--lp-violet-bright)]">
        {title}
      </h4>
      <p className="mt-1.5 text-[13.5px] leading-[1.8] text-[var(--lp-body)]">{body}</p>
    </section>
  );
}

export function FieldGrid({
  rows,
  cols,
}: {
  rows: [string, string | undefined][];
  /** the columns' own breath — 1 keeps every fact on one reading line
   * (the desk's right rail), 2 packs two facts abreast (wide sheets). */
  cols?: 1 | 2;
}) {
  const clean = rows.filter(([, v]) => v && String(v).trim());
  if (clean.length === 0) return null;
  return (
    <dl
      className={cn(
        "grid grid-cols-1 gap-x-4 gap-y-1.5 rounded-2xl border border-[var(--lp-edge)] bg-[var(--lp-veil)] p-4",
        cols !== 1 && "sm:grid-cols-2"
      )}
    >
      {clean.map(([label, val]) => (
        <div key={label} className="flex items-baseline gap-2">
          <dt className="mono-label w-[104px] shrink-0 text-[8.5px] uppercase tracking-[0.14em] text-[var(--lp-faint)]">
            {label}
          </dt>
          <dd className="min-w-0 flex-1 text-[12.5px] leading-snug text-[var(--lp-body)]">{val}</dd>
        </div>
      ))}
    </dl>
  );
}

export function TechPanel({ civ, t }: { civ: CivRecord; t: (s: string) => string }) {
  const tech = (civ.tech ?? {}) as Record<string, string>;
  const metrics = (civ.tech?.metrics ?? {}) as Record<string, number>;
  if (!tech.name) return null;
  return (
    <section>
      <h4 className="mono-label text-[10px] uppercase tracking-[0.24em] text-[var(--lp-violet-bright)]">
        {t("Signature technology")} · {tech.id}
      </h4>
      <p className="mt-1.5 font-[family-name:var(--font-cinzel)] text-[15px] font-semibold text-[var(--lp-head)]">
        {tech.name}
      </p>
      {tech.sum && <p className="mt-1.5 text-[13.5px] leading-[1.8] text-[var(--lp-body)]">{tech.sum}</p>}
      {tech.mech && (
        <p className="mt-2 text-[13px] leading-[1.8] text-[var(--lp-body-soft)]">
          <span className="mono-label mr-2 text-[9px] uppercase tracking-[0.2em] text-[var(--lp-violet-bright)]">
            {t("Mechanism")}
          </span>
          {tech.mech}
        </p>
      )}
      <div className="mt-3">
        <FieldGrid
          rows={[
            [t("Domain"), tech.domain],
            [t("Energy output"), tech.energy],
            [t("Frequency"), tech.freq],
            [t("Materials"), tech.mat],
            [t("Schematic"), tech.schem],
          ]}
        />
      </div>
      {Object.keys(metrics).length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
          {Object.entries(metrics).map(([label, val]) => (
            <div key={label}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[11px] text-[var(--lp-mute)]">{label}</span>
                <span className="mono-label text-[10px] text-[var(--lp-head)]">{val}</span>
              </div>
              <div className="mt-1 h-[3px] w-full overflow-hidden rounded-full bg-[var(--lp-edge)]">
                <div
                  className="h-full rounded-full bg-[color-mix(in_srgb,var(--lp-violet)_76%,var(--lp-gold))]"
                  style={{ width: `${Math.max(0, Math.min(100, val))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
      {tech.notes && (
        <p className="mt-2 text-[12.5px] italic leading-relaxed text-[var(--lp-mute)]">{tech.notes}</p>
      )}
    </section>
  );
}

export function BiotaPanel({ civ, t }: { civ: CivRecord; t: (s: string) => string }) {
  const b = (civ.biota ?? {}) as Record<string, string>;
  if (!b.name) return null;
  return (
    <section>
      <h4 className="mono-label text-[10px] uppercase tracking-[0.24em] text-[var(--lp-violet-bright)]">
        {t("Native life")} · {b.id}
      </h4>
      <p className="mt-1.5 font-[family-name:var(--font-cinzel)] text-[15px] font-semibold text-[var(--lp-head)]">
        {b.name}
        {b.sci ? <span className="ml-2 font-[family-name:var(--font-literata)] text-[12.5px] italic text-[var(--lp-gold)]">{b.sci}</span> : null}
      </p>
      {b.sum && <p className="mt-1.5 text-[13.5px] leading-[1.8] text-[var(--lp-body)]">{b.sum}</p>}
      <div className="mt-3">
        <FieldGrid
          rows={[
            [t("Kingdom"), b.kingdom],
            [t("Trophic method"), b.trophic],
            [t("Typical scale"), b.scale],
            [t("Bioluminescence"), b.lum],
            [t("Anatomy"), b.anat],
          ]}
        />
      </div>
      {b.eco && <p className="mt-2 text-[13px] leading-[1.8] text-[var(--lp-body-soft)]">{b.eco}</p>}
      {b.sym && <p className="mt-2 text-[13px] leading-[1.8] text-[var(--lp-body-soft)]">{b.sym}</p>}
    </section>
  );
}

export function VistaPanel({ civ, t }: { civ: CivRecord; t: (s: string) => string }) {
  const v = (civ.vista ?? {}) as Record<string, string>;
  if (!v.title) return null;
  return (
    <section>
      <h4 className="mono-label text-[10px] uppercase tracking-[0.24em] text-[var(--lp-violet-bright)]">
        {t("Homeworld vista")} · {v.id}
      </h4>
      <p className="mt-1.5 font-[family-name:var(--font-cinzel)] text-[15px] font-semibold text-[var(--lp-head)]">
        {v.title}
      </p>
      {v.cap && <p className="mt-1.5 text-[13.5px] leading-[1.8] text-[var(--lp-body)]">{v.cap}</p>}
      <div className="mt-3">
        <FieldGrid
          rows={[
            [t("Location"), v.loc],
            [t("Architecture"), v.style],
            [t("Elevation / orbit"), v.elev],
            [t("Density"), v.dens],
            [t("Star spectrum"), v.starSpec],
          ]}
        />
      </div>
      {v.analysis && <p className="mt-2 text-[13px] leading-[1.8] text-[var(--lp-body-soft)]">{v.analysis}</p>}
      {v.sensory && <p className="mt-2 text-[13px] italic leading-[1.8] text-[var(--lp-mute)]">{v.sensory}</p>}
    </section>
  );
}

function QuoteBlock({ text, source }: { text?: string; source?: string }) {
  if (!text) return null;
  return (
    <blockquote className="rounded-2xl border border-[var(--lp-edge)] bg-[var(--lp-veil)] p-5">
      <p className="font-[family-name:var(--font-literata)] text-[15px] italic leading-relaxed text-[var(--lp-head)]">
        “{text}”
      </p>
      {source && (
        <cite className="mono-label mt-2 block text-[9px] not-italic uppercase tracking-[0.2em] text-[var(--lp-faint)]">
          — {source}
        </cite>
      )}
    </blockquote>
  );
}

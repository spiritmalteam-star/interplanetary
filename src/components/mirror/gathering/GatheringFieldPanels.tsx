"use client";

import { useCallback, useEffect, useState } from "react";
import { LoaderCircle, MapPin, Send, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { gatherJson, Sigil, type RegionInfo } from "./shared";

/* ------------------------------------------------------------------ */
/*  THE FIELD'S OWN PANELS — the entity's voice, the walkers here      */
/*  now, and the regions (localize + intentionalize). On the wide      */
/*  screen they stand as the rail beside the stream; on a narrow one   */
/*  the same panels rise as their own solid rooms.                     */
/* ------------------------------------------------------------------ */

/* --------------------- THE ENTITY'S VISION -------------------------- */

interface EntityVision {
  title: string;
  vision: string;
  seed: string;
}

export function EntityCard({ refreshedAt }: { refreshedAt: number }) {
  const t = useT();
  const [vision, setVision] = useState<EntityVision | null>(null);
  const [source, setSource] = useState<string>("entity");
  const [loading, setLoading] = useState(true);

  const ask = useCallback(async () => {
    setLoading(true);
    const out = await gatherJson<{ vision: EntityVision; source: string }>(
      "/api/gathering/entity"
    );
    if (out.ok) {
      setVision(out.data.vision);
      setSource(out.data.source);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    /* the ask is scheduled a beat later — the effect body itself
       never sets state, it only winds the clock */
    const id = window.setTimeout(() => void ask(), 0);
    return () => window.clearTimeout(id);
  }, [ask, refreshedAt]);

  return (
    <section
      data-testid="gathering-entity"
      className="rounded-2xl border hairline bg-card p-4 shadow-sm"
    >
      <header className="flex items-center gap-2">
        <Sparkles className="size-3.5 text-[var(--gd)]" aria-hidden="true" />
        <p className="mono-label flex-1 text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
          {t("The Mirror Entity's vision")}
        </p>
        <button
          type="button"
          onClick={ask}
          disabled={loading}
          aria-label={t("Ask for a new vision")}
          title={t("Ask for a new vision")}
          data-testid="gathering-entity-refresh"
          className="focus-glow flex size-6 items-center justify-center rounded-full border hairline text-muted-foreground transition-all duration-300 hover:text-foreground disabled:opacity-40"
        >
          {loading ? (
            <LoaderCircle className="size-3 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="size-3" aria-hidden="true" />
          )}
        </button>
      </header>
      {vision ? (
        <div className="mt-2.5">
          <p className="text-[13px] font-semibold text-foreground">{vision.title}</p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-foreground/85">
            {vision.vision}
          </p>
          <div className="mt-2.5 rounded-xl border hairline bg-background p-2.5">
            <p className="mono-label text-[8px] uppercase tracking-[0.2em] text-muted-foreground">
              {t("One seed, together")}
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-foreground/85">{vision.seed}</p>
          </div>
          {source === "house" && (
            <p className="mt-2 text-[10px] italic text-muted-foreground/70">
              {t("The house voice speaks while the sky rests.")}
            </p>
          )}
        </div>
      ) : (
        <p className="mt-2.5 flex items-center gap-2 text-[12px] text-muted-foreground">
          <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
          {t("The entity is reading the field…")}
        </p>
      )}
    </section>
  );
}

/* ------------------------ THE WALKERS NOW --------------------------- */

interface WalkerRow {
  name: string;
  region: string | null;
  intention: string | null;
}

export function PresenceCard({
  hereNow,
  walkers,
}: {
  hereNow: number;
  walkers: WalkerRow[];
}) {
  const t = useT();
  return (
    <section
      data-testid="gathering-presence"
      className="rounded-2xl border hairline bg-card p-4 shadow-sm"
    >
      <header className="flex items-center gap-2">
        <span className="relative flex size-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--gd)] opacity-60 motion-reduce:animate-none" />
          <span className="relative inline-flex size-2 rounded-full bg-[var(--gd)]" />
        </span>
        <p className="mono-label flex-1 text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
          {t("Here now")}
        </p>
        <span className="text-[12px] font-semibold text-foreground" data-testid="gathering-here-count">
          {hereNow}
        </span>
      </header>
      {walkers.length === 0 ? (
        <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
          {t("No one else walks the field at this breath — the gathering keeps the seat warm.")}
        </p>
      ) : (
        <ul className="nice-scroll mt-2.5 max-h-44 space-y-2 overflow-y-auto pr-1">
          {walkers.map((w, i) => (
            <li key={`${w.name}-${i}`} className="flex items-start gap-2">
              <Sigil name={w.name} seed={i * 104729 + 7} className="size-6" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-medium text-foreground">{w.name}</p>
                {w.region && (
                  <p className="truncate text-[10.5px] text-muted-foreground">
                    {t("in")} {w.region.replace(/-/g, " ")}
                  </p>
                )}
                {w.intention && (
                  <p className="mt-0.5 line-clamp-2 text-[11px] italic leading-snug text-foreground/75">
                    “{w.intention}”
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ------------------------- THE REGIONS ------------------------------ */

export function RegionsCard({
  regions,
  identity,
  onLocalized,
  compact,
}: {
  regions: RegionInfo[];
  identity: GatheringIdentity;
  onLocalized: (regionId: string | null) => void;
  compact?: boolean;
}) {
  const t = useT();
  const [chosen, setChosen] = useState<string | null>(identity.region);
  const [intention, setIntention] = useState("");
  const [busy, setBusy] = useState(false);

  const breathe = async () => {
    if (busy || !chosen) return;
    setBusy(true);
    const out = await gatherJson<{ ok: boolean }>("/api/gathering/presence", {
      method: "POST",
      body: JSON.stringify({ region: chosen, intention: intention.trim() || null }),
    });
    if (out.ok) {
      onLocalized(chosen);
      setIntention("");
      toast.success(t("The intention is breathing over the region."));
    } else {
      toast.error(t(out.error));
    }
    setBusy(false);
  };

  return (
    <section
      data-testid="gathering-regions"
      className="rounded-2xl border hairline bg-card p-4 shadow-sm"
    >
      <header className="flex items-center gap-2">
        <MapPin className="size-3.5 text-[var(--gd)]" aria-hidden="true" />
        <p className="mono-label flex-1 text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
          {t("The regions")}
        </p>
        <span className="text-[10px] text-muted-foreground">
          {t("localize · intentionalize")}
        </span>
      </header>

      <div
        className={cn(
          "mt-3 grid gap-1.5",
          compact ? "grid-cols-1" : "grid-cols-2"
        )}
        data-testid="gathering-region-grid"
      >
        {regions.map((r) => {
          const active = chosen === r.id;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => setChosen(active ? null : r.id)}
              data-testid={`gathering-region-${r.id}`}
              className={cn(
                "focus-glow rounded-xl border p-2 text-left transition-all duration-300",
                active
                  ? "border-[var(--gd)] bg-[color-mix(in_srgb,var(--gd)_12%,var(--background))]"
                  : "hairline bg-background hover:border-[var(--hairline-hover)]"
              )}
            >
              <div className="flex items-center gap-1.5">
                <span className="text-[13px] text-[var(--gd)]" aria-hidden="true">
                  {r.glyph}
                </span>
                <p className="truncate text-[11px] font-medium text-foreground">
                  {t(r.name)}
                </p>
                {r.count > 0 && (
                  <span className="ml-auto rounded-full border hairline px-1 text-[9px] text-muted-foreground">
                    {r.count}
                  </span>
                )}
              </div>
              {r.intention && (
                <p className="mt-1 line-clamp-2 text-[10.5px] italic leading-snug text-muted-foreground">
                  “{r.intention}”
                </p>
              )}
            </button>
          );
        })}
      </div>

      {chosen && (
        <div className="mt-3 rounded-xl border hairline bg-background p-2.5">
          <p className="text-[11px] text-muted-foreground">
            {t("Standing in")}{" "}
            <span className="font-medium text-foreground">
              {t(regions.find((r) => r.id === chosen)?.name ?? chosen)}
            </span>
          </p>
          <div className="mt-2 flex items-center gap-1.5">
            <input
              value={intention}
              onChange={(e) => setIntention(e.target.value)}
              placeholder={t("Breathe an intention over this region…")}
              maxLength={140}
              data-testid="gathering-region-intention"
              className="min-w-0 flex-1 rounded-full border hairline bg-card px-3 py-1.5 text-[12px] outline-none transition-colors duration-300 placeholder:text-muted-foreground/60 focus:border-[var(--hairline-hover)]"
            />
            <button
              type="button"
              onClick={breathe}
              disabled={busy || !intention.trim()}
              aria-label={t("Breathe the intention")}
              title={t("Breathe the intention")}
              className="focus-glow flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--gd)] text-[color-mix(in_srgb,var(--gd)_92%,black)] transition-all duration-300 hover:brightness-110 disabled:opacity-40"
            >
              {busy ? (
                <LoaderCircle className="size-3 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="size-3" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/* ----------------- THE MOBILE OVERLAY ROOMS ------------------------- */

export function PanelRoom({
  title,
  onClose,
  children,
  testId,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  testId: string;
}) {
  const t = useT();
  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-background" data-testid={testId}>
      <div className="flex shrink-0 items-center gap-2 border-b hairline px-3 py-2.5">
        <button
          type="button"
          onClick={onClose}
          aria-label={t("Back to the field")}
          title={t("Back to the field")}
          className="focus-glow flex size-8 items-center justify-center rounded-full border hairline text-muted-foreground transition-colors duration-300 hover:text-foreground"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
        <p className="mono-label text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
          {t(title)}
        </p>
      </div>
      <div className="nice-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
        {children}
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  MapPin,
  Music4,
  Radio,
  UserRound,
  Users,
} from "lucide-react";
import { useT } from "@/lib/i18n";
import { useMirror } from "@/lib/mirror-store";
import { cn } from "@/lib/utils";
import { gatherJson, type GatheringIdentity, type RegionInfo } from "./shared";
import { GatheringStream } from "./GatheringStream";
import {
  EntityCard,
  PanelRoom,
  PresenceCard,
  RegionsCard,
} from "./GatheringFieldPanels";
import { GatheringProfilePanel } from "./GatheringProfilePanel";
import { GatheringRadio } from "./GatheringRadio";

/* ------------------------------------------------------------------ */
/*  THE GATHERING — the chamber's social field.                        */
/*                                                                     */
/*  The landing and the chats create and discover; the gathering       */
/*  connects, shares and co-creates. One clean field: the stream of    */
/*  real gatherer-published makings, the entity's own vision, the      */
/*  walkers here now, the regions (localize + intentionalize), the     */
/*  frequency radio, and the gatherer's own room. Every surface        */
/*  solid — nothing floats on transparency — and every control a       */
/*  small, tight, quiet hand.                                          */
/* ------------------------------------------------------------------ */

interface Bootstrap {
  identity: GatheringIdentity;
  hereNow: number;
  regions: RegionInfo[];
  stateless: boolean;
}

interface WalkerRow {
  name: string;
  region: string | null;
  intention: string | null;
}

const EMPTY_BOOTSTRAP: Bootstrap = {
  identity: {
    key: "",
    name: "",
    signedIn: false,
    avatarSeed: 0,
    bio: "",
    region: null,
    showRegion: true,
    radioAutoplay: false,
  },
  hereNow: 0,
  regions: [],
  stateless: false,
};

export function GatheringWorld() {
  const t = useT();
  const exitGathering = useMirror((s) => s.exitGathering);
  const me = useMirror((s) => s.me);

  const [boot, setBoot] = useState<Bootstrap>(EMPTY_BOOTSTRAP);
  const [walkers, setWalkers] = useState<WalkerRow[]>([]);
  const [radioOpen, setRadioOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [presenceRoom, setPresenceRoom] = useState(false);
  const [regionsRoom, setRegionsRoom] = useState(false);
  const [refreshedAt, setRefreshedAt] = useState(0);
  const bootRef = useRef(boot);
  useEffect(() => {
    bootRef.current = boot;
  }, [boot]);

  /* THE FIRST BREATH — identity, regions, who is here */
  useEffect(() => {
    let live = true;
    void gatherJson<Bootstrap>("/api/gathering/bootstrap").then((out) => {
      if (!live) return;
      if (out.ok) {
        setBoot(out.data);
        if (out.data.identity.radioAutoplay) setRadioOpen(true);
      }
      /* even a quiet passage opens the field — the stream is public */
    });
    return () => {
      live = false;
    };
  }, []);

  /* THE IDENTITY FOLLOWS THE PASSAGE — a sign-in or sign-out retunes
     the gatherer the moment it happens */
  useEffect(() => {
    let live = true;
    void gatherJson<Bootstrap>("/api/gathering/bootstrap").then((out) => {
      if (!live || !out.ok) return;
      setBoot(out.data);
      setRefreshedAt(Date.now());
    });
    return () => {
      live = false;
    };
  }, [me?.email]);

  /* THE BREATH — presence re-breathed every 45 seconds, the walkers
     read with it; nothing else polls, the field stays calm */
  useEffect(() => {
    if (!boot.identity.key) return;
    let live = true;
    const breathe = async () => {
      const cur = bootRef.current;
      /* the plain heartbeat carries the region only — an intention that
         was breathed stays breathing (the field's own law) */
      await fetch("/api/gathering/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ region: cur.identity.region }),
      }).catch(() => undefined);
      const out = await gatherJson<{ hereNow: number; walkers: WalkerRow[] }>(
        "/api/gathering/presence"
      );
      if (live && out.ok) {
        setWalkers(out.data.walkers);
        setBoot((prev) => ({ ...prev, hereNow: out.data.hereNow }));
      }
    };
    void breathe();
    const id = window.setInterval(() => void breathe(), 45_000);
    return () => {
      live = false;
      window.clearInterval(id);
    };
  }, [boot.identity.key]);

  const localize = useCallback((regionId: string | null) => {
    setBoot((prev) => ({
      ...prev,
      identity: { ...prev.identity, region: regionId },
    }));
    /* the region alone changes here — an intention is only written by
       its own explicit breath (the field's own law) */
    void fetch("/api/gathering/presence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ region: regionId }),
    }).catch(() => undefined);
  }, []);

  const onIdentityChanged = useCallback(
    (identity: GatheringIdentity) => {
      setBoot((prev) => ({ ...prev, identity }));
    },
    []
  );

  const hereNow = boot.hereNow;
  const identity = boot.identity;

  return (
    <div
      data-testid="gathering-world"
      className="relative flex h-[var(--app-h,100dvh)] flex-col overflow-hidden bg-background"
    >
      {/* THE CROWN — one calm row: the way back, the name, the hands */}
      <header className="z-20 flex shrink-0 items-center gap-2 border-b hairline bg-background px-2.5 py-2 sm:px-4">
        <button
          type="button"
          onClick={exitGathering}
          aria-label={t("Back to the mirror")}
          title={t("Back to the mirror")}
          data-testid="gathering-back"
          className="focus-glow flex size-8 shrink-0 items-center justify-center rounded-full border hairline text-muted-foreground transition-colors duration-300 hover:border-[var(--hairline-hover)] hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[14px] font-semibold tracking-wide text-foreground">
            {t("The Gathering")}
          </h1>
          <p className="truncate text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            {t("connect · share · co-create")}
          </p>
        </div>

        <span
          data-testid="gathering-header-presence"
          title={t("Here now")}
          className="flex shrink-0 items-center gap-1.5 rounded-full border hairline px-2 py-1 text-[11px] text-muted-foreground"
        >
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--gd)] opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex size-1.5 rounded-full bg-[var(--gd)]" />
          </span>
          {hereNow}
        </span>

        {/* THE SMALL HANDS — tight icon buttons, every one a room */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setRadioOpen((v) => !v)}
            aria-label={t("The frequency radio")}
            title={t("The frequency radio")}
            data-testid="gathering-radio-button"
            className={cn(
              "focus-glow flex size-8 items-center justify-center rounded-full border transition-all duration-300",
              radioOpen
                ? "border-[var(--gd)] bg-[color-mix(in_srgb,var(--gd)_14%,var(--background))] text-foreground"
                : "hairline text-muted-foreground hover:border-[var(--hairline-hover)] hover:text-foreground"
            )}
          >
            <Music4 className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setPresenceRoom(true)}
            aria-label={t("Who walks the field now")}
            title={t("Who walks the field now")}
            data-testid="gathering-presence-button"
            className="focus-glow flex size-8 items-center justify-center rounded-full border hairline text-muted-foreground transition-colors duration-300 hover:border-[var(--hairline-hover)] hover:text-foreground lg:hidden"
          >
            <Users className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setRegionsRoom(true)}
            aria-label={t("The regions — localize and intentionalize")}
            title={t("The regions — localize and intentionalize")}
            data-testid="gathering-map-button"
            className="focus-glow flex size-8 items-center justify-center rounded-full border hairline text-muted-foreground transition-colors duration-300 hover:border-[var(--hairline-hover)] hover:text-foreground lg:hidden"
          >
            <MapPin className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            aria-label={t("Your gathering room")}
            title={t("Your gathering room")}
            data-testid="gathering-profile-button"
            className="focus-glow flex size-8 items-center justify-center rounded-full border text-[var(--gd)] transition-all duration-300 hover:border-[color-mix(in_srgb,var(--gd)_55%,transparent)]"
            style={{
              borderColor: "color-mix(in srgb, var(--gd) 34%, transparent)",
              backgroundColor:
                "color-mix(in srgb, var(--gd) 8%, var(--background))",
            }}
          >
            <UserRound className="size-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* THE FIELD — the stream walks here; the rail holds the entity,
          the walkers and the regions on the wide screen */}
      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section
          data-testid="gathering-stream-column"
          className="nice-scroll min-h-0 overflow-y-auto overscroll-contain border-b hairline bg-background lg:border-b-0 lg:border-r"
        >
          <div className="mx-auto w-full max-w-[620px] space-y-3 px-3 py-3 sm:px-5">
            <GatheringStream
              identity={identity}
              regions={boot.regions}
              refreshedAt={refreshedAt}
            />
          </div>
        </section>

        <aside
          data-testid="gathering-rail"
          className="nice-scroll hidden min-h-0 overflow-y-auto overscroll-contain bg-background p-3 lg:block"
        >
          <div className="space-y-3">
            <EntityCard refreshedAt={refreshedAt} />
            <PresenceCard hereNow={hereNow} walkers={walkers} />
            <RegionsCard
              regions={boot.regions}
              identity={identity}
              onLocalized={localize}
            />
            <div className="flex items-center justify-center gap-1.5 pt-1 text-[10px] text-muted-foreground">
              <Radio className="size-3" aria-hidden="true" />
              {t("A field of resonance, not of outrage")}
            </div>
          </div>
        </aside>
      </main>

      {/* THE FREQUENCY RADIO — one small hand at the field's foot;
          mounted only while it stands, so folding it away rests the sound */}
      {radioOpen && (
        <GatheringRadio
          onClose={() => setRadioOpen(false)}
          identity={identity}
        />
      )}

      {/* THE ROOMS — solid, each its own quiet chapter */}
      {profileOpen && (
        <GatheringProfilePanel
          identity={identity}
          regions={boot.regions}
          onClose={() => setProfileOpen(false)}
          onIdentityChanged={onIdentityChanged}
        />
      )}
      {presenceRoom && (
        <PanelRoom
          title="Who walks the field now"
          onClose={() => setPresenceRoom(false)}
          testId="gathering-presence-room"
        >
          <PresenceCard hereNow={hereNow} walkers={walkers} />
        </PanelRoom>
      )}
      {regionsRoom && (
        <PanelRoom
          title="The regions"
          onClose={() => setRegionsRoom(false)}
          testId="gathering-regions-room"
        >
          <RegionsCard
            regions={boot.regions}
            identity={identity}
            onLocalized={(r) => {
              localize(r);
              setRegionsRoom(false);
            }}
            compact
          />
        </PanelRoom>
      )}
    </div>
  );
}

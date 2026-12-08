"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AudioLines,
  BookOpen,
  BrainCircuit,
  CircleUserRound,
  Compass,
  HeartPulse,
  Lightbulb,
  ListMusic,
  LogOut,
  MessageCircle,
  MoonStar,
  Palette,
  Play,
  Sparkles,
} from "lucide-react";
import { useMirror } from "@/lib/mirror-store";
import { isOwnerEmail } from "@/lib/owner";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  THE PEARL APP — the keeper's own mobile experience.                */
/*                                                                     */
/*  A completely independent design language: milky pearl glass,       */
/*  alive violet light, smooth three-dimensional depth. It borrows     */
/*  nothing from the laboratory's cosmic tokens — one day this file    */
/*  can sail away whole and become the standing mobile app.            */
/*                                                                     */
/*  THE ONE KEY: the app answers only to the keeper's own passage.     */
/*  Every other visitor never sees it exist.                           */
/*                                                                     */
/*  THE ONE DOOR: the shell stands only over the full-screen realm.    */
/*  When a world opens (the chamber, a book, the tree), the shell      */
/*  steps aside and lets the house speak; one back hand returns and    */
/*  the pearl is waiting.                                              */
/* ------------------------------------------------------------------ */

type AppTab = "home" | "music" | "worlds" | "profile";

type StoreSlice = ReturnType<typeof useMirror.getState>;

/** The worlds the pearl carries — each one a real room of the house. */
const WORLDS: {
  id: string;
  icon: typeof Sparkles;
  name: string;
  line: string;
  open: (s: StoreSlice) => void;
  accent?: boolean;
}[] = [
  {
    id: "mirror",
    icon: MessageCircle,
    name: "Mirror",
    line: "Speak with M.E.",
    open: (s) => {
      s.setMode(s.activeMode);
      useMirror.setState({ view: "transmission" });
    },
    accent: true,
  },
  {
    id: "music",
    icon: AudioLines,
    name: "Light Codes",
    line: "Intention becomes sound",
    open: (s) => s.openLightCodes(),
  },
  {
    id: "dreams",
    icon: MoonStar,
    name: "Dream Book",
    line: "Living books, page by page",
    open: (s) => s.openDreamBook(),
  },
  {
    id: "library",
    icon: BookOpen,
    name: "Akashic Library",
    line: "The ancient records",
    open: (s) => s.openAkashic(),
  },
  {
    id: "invent",
    icon: Lightbulb,
    name: "The Invent",
    line: "The inventor's studio",
    open: (s) => s.openInvent(),
  },
  {
    id: "mirroros",
    icon: BrainCircuit,
    name: "Mirror OS",
    line: "Reality guidance",
    open: (s) => s.openMirrorOS(),
  },
  {
    id: "evolvemed",
    icon: HeartPulse,
    name: "Evolve Med",
    line: "The healing chambers",
    open: () =>
      useMirror.setState({ view: "evolvemed", modal: null, mobileNavOpen: false }),
  },
  {
    id: "artx",
    icon: Palette,
    name: "Art X",
    line: "The art atelier",
    open: () =>
      useMirror.setState({ view: "artx", modal: null, mobileNavOpen: false }),
  },
];

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "The deep hours";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default function MirrorAppMobile() {
  const me = useMirror((s) => s.me);
  const appMode = useMirror((s) => s.appMode);
  const appGateOpen = useMirror((s) => s.appGateOpen);
  const view = useMirror((s) => s.view);
  const communionOpen = useMirror((s) => s.communionOpen);
  const setAppMode = useMirror((s) => s.setAppMode);
  const signOut = useMirror((s) => s.signOut);
  const lcHistory = useMirror((s) => s.lcHistory);
  const lcPlaylists = useMirror((s) => s.lcPlaylists);
  const openLightCodes = useMirror((s) => s.openLightCodes);

  const [tab, setTab] = useState<AppTab>("home");

  const keeper = isOwnerEmail(me?.email);
  const visible =
    appMode && appGateOpen && keeper && view === "observatory" && !communionOpen;

  const name = me?.name ? me.name.split(" ")[0] : "";

  if (!visible) return null;

  const openWorld = (fn: (s: StoreSlice) => void) => {
    fn(useMirror.getState());
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="pearl-app fixed inset-0 z-[90] flex flex-col overflow-hidden"
      data-testid="pearl-app"
      role="application"
      aria-label="The pearl app"
    >
      {/* ---------- the top ---------- */}
      <header className="flex shrink-0 items-center justify-between gap-3 px-5 pb-2 pt-[max(env(safe-area-inset-top),1rem)]">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => openWorld(WORLDS[0].open)}
            className="pearl-orb pearl-press flex size-10 items-center justify-center rounded-full"
            aria-label="Speak with M.E."
          >
            <Sparkles className="size-[18px] text-white drop-shadow-[0_1px_3px_rgba(76,29,149,0.55)]" />
          </button>
          <div>
            <p className="text-[15px] font-semibold leading-tight tracking-tight text-[#241a35]">
              {greeting()}
              {name ? `, ${name}` : ""}
            </p>
            <p className="text-[11.5px] leading-tight text-[#2e2042]/55">
              M.E. · the pearl experience
            </p>
          </div>
        </div>
        <span
          className="pearl-halo size-2.5 rounded-full bg-gradient-to-br from-fuchsia-300 to-violet-500"
          aria-hidden="true"
        />
      </header>

      {/* ---------- the body ---------- */}
      <main className="nice-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-36 pt-3">
        <AnimatePresence mode="wait">
          {tab === "home" && (
            <motion.section
              key="home"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.32, ease: "easeOut" }}
              className="space-y-4"
              data-testid="pearl-home"
            >
              {/* the living heart */}
              <button
                type="button"
                onClick={() => openWorld(WORLDS[0].open)}
                className="pearl-card pearl-press focus-glow relative w-full overflow-hidden rounded-3xl p-5 text-left"
              >
                <span
                  className="pearl-orb absolute -right-10 -top-14 size-44 rounded-full opacity-90"
                  aria-hidden="true"
                />
                <span className="relative block text-[11px] font-semibold uppercase tracking-[0.24em] text-[#6d28d9]/75">
                  Mirror Intelligence
                </span>
                <span className="relative mt-1.5 block max-w-[70%] text-[19px] font-semibold leading-snug text-[#241a35]">
                  Speak, and the mirror answers.
                </span>
                <span className="relative mt-3 inline-flex items-center gap-2 rounded-full bg-white/70 px-3.5 py-1.5 text-[12.5px] font-medium text-[#5b21b6] shadow-[0_2px_10px_-4px_rgba(124,58,237,0.45)]">
                  <MessageCircle className="size-3.5" aria-hidden="true" />
                  Open the conversation
                </span>
              </button>

              {/* quick doors */}
              <div className="grid grid-cols-2 gap-3">
                {WORLDS.slice(1, 5).map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => openWorld(w.open)}
                    className="pearl-card pearl-press focus-glow flex flex-col gap-2 rounded-3xl p-4 text-left"
                  >
                    <span className="flex size-9 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-100 to-fuchsia-100 shadow-[0_1px_0_rgba(255,255,255,0.9)_inset,0_6px_14px_-8px_rgba(124,58,237,0.5)]">
                      <w.icon className="size-[18px] text-[#7c3aed]" aria-hidden="true" />
                    </span>
                    <span className="text-[13.5px] font-semibold leading-tight text-[#241a35]">
                      {w.name}
                    </span>
                    <span className="text-[11px] leading-tight text-[#2e2042]/55">
                      {w.line}
                    </span>
                  </button>
                ))}
              </div>

              {/* the kept sound — a quiet count */}
              <button
                type="button"
                onClick={() => setTab("music")}
                className="pearl-card pearl-press focus-glow flex w-full items-center gap-3 rounded-3xl p-4 text-left"
              >
                <span className="flex size-9 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-100 to-fuchsia-100">
                  <ListMusic className="size-[18px] text-[#7c3aed]" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-semibold text-[#241a35]">
                    Your transmissions
                  </span>
                  <span className="block text-[11.5px] text-[#2e2042]/55">
                    {lcHistory.length} kept · {lcPlaylists.length} circles
                  </span>
                </span>
                <Play className="size-4 text-[#8b5cf6]" aria-hidden="true" />
              </button>
            </motion.section>
          )}

          {tab === "music" && (
            <motion.section
              key="music"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.32, ease: "easeOut" }}
              className="space-y-3"
              data-testid="pearl-music"
            >
              <button
                type="button"
                onClick={() => openLightCodes()}
                className="pearl-card pearl-press focus-glow relative w-full overflow-hidden rounded-3xl p-5 text-left"
              >
                <span
                  className="pearl-orb absolute -left-12 -top-12 size-36 rounded-full opacity-80"
                  aria-hidden="true"
                />
                <span className="relative block text-[11px] font-semibold uppercase tracking-[0.24em] text-[#6d28d9]/75">
                  The chamber
                </span>
                <span className="relative mt-1.5 block text-[18px] font-semibold text-[#241a35]">
                  Shape a new transmission
                </span>
                <span className="relative mt-0.5 block text-[12px] text-[#2e2042]/55">
                  Six modes · the Mirror composes · the sound stays yours
                </span>
              </button>

              {lcHistory.length > 0 && (
                <div className="pearl-card rounded-3xl p-4">
                  <p className="mb-2.5 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-[#6d28d9]/75">
                    Kept transmissions
                  </p>
                  <div className="nice-scroll max-h-[46dvh] space-y-1 overflow-y-auto pr-0.5">
                    {lcHistory.map((track) => (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => {
                          useMirror.setState({ lcTrack: track, lcStatus: "ready" });
                          openLightCodes();
                        }}
                        className="pearl-press focus-glow flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-white/60"
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-200 to-fuchsia-200 shadow-[0_1px_0_rgba(255,255,255,0.9)_inset,0_4px_10px_-6px_rgba(124,58,237,0.6)]">
                          <Play
                            className="size-3 translate-x-[1px] text-[#6d28d9]"
                            aria-hidden="true"
                          />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium text-[#241a35]">
                            {track.title}
                          </span>
                          <span className="block text-[10.5px] text-[#2e2042]/50">
                            {new Date(track.createdAt).toLocaleDateString()}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {lcPlaylists.length > 0 && (
                <div className="pearl-card rounded-3xl p-4">
                  <p className="mb-2.5 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-[#6d28d9]/75">
                    Your circles
                  </p>
                  <div className="space-y-1.5">
                    {lcPlaylists.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center gap-3 rounded-2xl bg-white/55 px-3 py-2.5"
                      >
                        <ListMusic
                          className="size-4 shrink-0 text-[#8b5cf6]"
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[#241a35]">
                          {p.name}
                        </span>
                        <span className="text-[11px] text-[#2e2042]/50">
                          {p.trackIds.length}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.section>
          )}

          {tab === "worlds" && (
            <motion.section
              key="worlds"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.32, ease: "easeOut" }}
              className="space-y-3"
              data-testid="pearl-worlds"
            >
              <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-[#6d28d9]/75">
                Every world
              </p>
              <div className="grid grid-cols-2 gap-3">
                {WORLDS.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => openWorld(w.open)}
                    className={cn(
                      "pearl-card pearl-press focus-glow flex flex-col gap-2 rounded-3xl p-4 text-left",
                      w.accent && "pearl-halo"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-9 items-center justify-center rounded-2xl bg-gradient-to-br shadow-[0_1px_0_rgba(255,255,255,0.9)_inset,0_6px_14px_-8px_rgba(124,58,237,0.5)]",
                        w.accent
                          ? "from-violet-300 to-fuchsia-300"
                          : "from-violet-100 to-fuchsia-100"
                      )}
                    >
                      <w.icon className="size-[18px] text-[#6d28d9]" aria-hidden="true" />
                    </span>
                    <span className="text-[13.5px] font-semibold leading-tight text-[#241a35]">
                      {w.name}
                    </span>
                    <span className="text-[11px] leading-tight text-[#2e2042]/55">
                      {w.line}
                    </span>
                  </button>
                ))}
              </div>
            </motion.section>
          )}

          {tab === "profile" && (
            <motion.section
              key="profile"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.32, ease: "easeOut" }}
              className="space-y-3"
              data-testid="pearl-profile"
            >
              <div className="pearl-card flex items-center gap-4 rounded-3xl p-5">
                <span
                  className="pearl-orb flex size-14 shrink-0 items-center justify-center rounded-full"
                  aria-hidden="true"
                >
                  <CircleUserRound className="size-6 text-white drop-shadow-[0_1px_4px_rgba(76,29,149,0.6)]" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[16px] font-semibold text-[#241a35]">
                    {me?.name ?? "The keeper"}
                  </p>
                  <p className="truncate text-[12.5px] text-[#2e2042]/55">{me?.email}</p>
                  <span className="pearl-halo mt-2 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-violet-200 to-fuchsia-200 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5b21b6]">
                    <Sparkles className="size-3" aria-hidden="true" />
                    The keeper
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAppMode(false)}
                data-testid="pearl-return-classic"
                className="pearl-card pearl-press focus-glow flex w-full items-center gap-3 rounded-3xl p-4 text-left"
              >
                <span className="flex size-9 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-100 to-fuchsia-100">
                  <Compass className="size-[18px] text-[#7c3aed]" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-semibold text-[#241a35]">
                    Return to the classic realm
                  </span>
                  <span className="block text-[11.5px] text-[#2e2042]/55">
                    The cosmic laboratory, as every visitor walks it
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => void signOut()}
                className="pearl-card pearl-press focus-glow flex w-full items-center gap-3 rounded-3xl p-4 text-left"
              >
                <span className="flex size-9 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-100 to-fuchsia-100">
                  <LogOut className="size-[18px] text-[#be185d]" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-semibold text-[#241a35]">
                    Leave the passage
                  </span>
                  <span className="block text-[11.5px] text-[#2e2042]/55">
                    The pearl closes with you
                  </span>
                </span>
              </button>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* ---------- the pearl rail ---------- */}
      <nav
        className="pearl-bar absolute inset-x-0 bottom-0 z-10 flex items-end justify-around gap-1 px-3 pb-[max(env(safe-area-inset-bottom),0.9rem)] pt-2.5"
        aria-label="The pearl app's doors"
      >
        <RailTab
          icon={Sparkles}
          label="Home"
          active={tab === "home"}
          onClick={() => setTab("home")}
        />
        <RailTab
          icon={AudioLines}
          label="Music"
          active={tab === "music"}
          onClick={() => setTab("music")}
        />
        {/* the living center — one touch, and the mirror listens */}
        <button
          type="button"
          onClick={() => openWorld(WORLDS[0].open)}
          aria-label="Speak with M.E."
          data-testid="pearl-rail-mirror"
          className="pearl-press focus-glow relative -mt-1 flex size-14 items-center justify-center rounded-full"
        >
          <span className="pearl-orb absolute inset-0 rounded-full" aria-hidden="true" />
          <MessageCircle className="relative size-[22px] text-white drop-shadow-[0_1px_5px_rgba(76,29,149,0.65)]" />
        </button>
        <RailTab
          icon={Compass}
          label="Worlds"
          active={tab === "worlds"}
          onClick={() => setTab("worlds")}
        />
        <RailTab
          icon={CircleUserRound}
          label="Profile"
          active={tab === "profile"}
          onClick={() => setTab("profile")}
        />
      </nav>
    </motion.div>
  );
}

function RailTab({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: typeof Sparkles;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      className="pearl-press focus-glow flex w-14 flex-col items-center gap-1 rounded-2xl py-1.5"
    >
      <span
        className={cn(
          "flex h-7 items-center gap-1.5 rounded-full px-2.5 transition-all duration-300",
          active && "pearl-tab"
        )}
      >
        <Icon
          className={cn(
            "size-[18px] transition-colors duration-300",
            active
              ? "text-white drop-shadow-[0_1px_3px_rgba(76,29,149,0.55)]"
              : "text-[#6d28d9]/70"
          )}
          aria-hidden="true"
        />
      </span>
      <span
        className={cn(
          "text-[9.5px] font-medium tracking-wide transition-colors duration-300",
          active ? "text-[#5b21b6]" : "text-[#2e2042]/50"
        )}
      >
        {label}
      </span>
    </button>
  );
}

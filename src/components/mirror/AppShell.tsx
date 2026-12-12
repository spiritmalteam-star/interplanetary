"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence } from "framer-motion";
import { useMirror } from "@/lib/mirror-store";
import { setLearningIdentity } from "@/lib/learning-branches";
import { useT } from "@/lib/i18n";
import { CosmicBackdrop } from "./CosmicBackdrop";
import { StarField } from "./StarField";
import { WalletGuard } from "./WalletGuard";
import { BranchCanopy } from "./BranchCanopy";
import { LandingChatNav } from "./landing/LandingChatNav";
import { AuthModal } from "./PassageModal";
import { PurseReturn } from "./purse/PurseReturn";

/* THE LAZY HOUSES — every room beyond the chat's first breath is
   lifted in only when its door is pressed: the frame opens with the
   tree, the composer, the passage and the purse keeper alone, and no
   visitor downloads the visitor's room, the account chamber, the
   tour, the reading rooms or the workplaces until they walk through
   that door. (ssr:false — every room is client-born.) */
const ReplyBranches = dynamic(
  () => import("./ReplyBranches").then((m) => ({ default: m.ReplyBranches })),
  { ssr: false }
);
const ProfilePage = dynamic(
  () => import("./ProfilePage").then((m) => ({ default: m.ProfilePage })),
  { ssr: false }
);
const AccountModal = dynamic(
  () => import("./AccountModal").then((m) => ({ default: m.AccountModal })),
  { ssr: false }
);
const BranchHub = dynamic(
  () => import("./BranchHub").then((m) => ({ default: m.BranchHub })),
  { ssr: false }
);
const FederationModal = dynamic(
  () => import("./FederationModal").then((m) => ({ default: m.FederationModal })),
  { ssr: false }
);
const AstralJobsModal = dynamic(
  () => import("./AstralJobsModal").then((m) => ({ default: m.AstralJobsModal })),
  { ssr: false }
);
/* THE GATHERING'S PORTAL — the presences' hall, lifted only when its
   door is pressed (the crown's own gathering door or the threshold's
   sigil); the house keeps breathing beneath it. */
const GatheringPortal = dynamic(
  () => import("@/components/gathering/GatheringPortal"),
  { ssr: false }
);
const DossierModal = dynamic(
  () => import("./DossierModal").then((m) => ({ default: m.DossierModal })),
  { ssr: false }
);
const SettingsModal = dynamic(
  () => import("./SettingsModal").then((m) => ({ default: m.SettingsModal })),
  { ssr: false }
);
const SpeciesModal = dynamic(
  () => import("./SpeciesModal").then((m) => ({ default: m.SpeciesModal })),
  { ssr: false }
);
const WelcomeTourLazy = dynamic(
  () => import("./WelcomeTour").then((m) => ({ default: m.WelcomeTour })),
  { ssr: false }
);
const AboutRoomLazy = dynamic(
  () => import("./WelcomeTour").then((m) => ({ default: m.AboutRoom })),
  { ssr: false }
);
const ToolWorkspace = dynamic(
  () => import("./living/ToolWorkspace").then((m) => ({ default: m.ToolWorkspace })),
  { ssr: false }
);
const ScopesWorkplace = dynamic(
  () => import("./ScopesWorkplace").then((m) => ({ default: m.ScopesWorkplace })),
  { ssr: false }
);

/* THE LAZY ROOM — the technology table is a modal of its own: its
   code only rides along when first shown, never in the frame's
   opening bundle (client-only, no server weight). */
const TechnologyModal = dynamic(
  () => import("./TechnologyModal").then((m) => ({ default: m.TechnologyModal })),
  { ssr: false, loading: () => null }
);

const UrlRoomsLazy = dynamic(
  () => import("./UrlRooms").then((m) => ({ default: m.UrlRooms })),
  { ssr: false }
);

/* THE DOWNLOADS TRAY — every download set in motion stands here with
   its progress and its cancel hand, above every room, until it lands.
   Only the visitor's own hand can stop a work; the sky never does. */
const DownloadWorksTray = dynamic(
  () => import("./DownloadWorksTray").then((m) => ({ default: m.default })),
  { ssr: false }
);

/* THE DOOR'S FIRST OPENING — a lazy room used to stand mounted from the
   frame's first breath (it only drew nothing while closed), and a
   mounted `dynamic()` room asks for its chunk at once: the profile and
   its administration (with the charts), the account, the tour and the
   workplaces all rode in at idle although no hand had touched their
   doors. Here each room is mounted the first time its own door stands
   open — the chunk is requested then — and stays mounted after that,
   exactly as before: its exit animation, its state and its next
   opening are untouched. `when` must be a module-level selector. */
type MirrorSnapshot = ReturnType<typeof useMirror.getState>;
function OnFirstOpening({
  when,
  children,
}: {
  when: (s: MirrorSnapshot) => boolean;
  children: ReactNode;
}) {
  const open = useMirror(when);
  const [seen, setSeen] = useState(open);
  if (open && !seen) setSeen(true);
  return seen || open ? <>{children}</> : null;
}
const profileDoorOpen = (s: MirrorSnapshot) => s.profilePageOpen;
const accountDoorOpen = (s: MirrorSnapshot) => s.accountOpen;
const tourDoorOpen = (s: MirrorSnapshot) => s.tourOpen;
const aboutDoorOpen = (s: MirrorSnapshot) => s.aboutOpen;
const workspaceDoorOpen = (s: MirrorSnapshot) => s.toolTabs.length > 0;
const scopesDoorOpen = (s: MirrorSnapshot) => s.activeToolTab === "scopes";
const federationDoorOpen = (s: MirrorSnapshot) => s.modal?.type === "federation";
const astralDoorOpen = (s: MirrorSnapshot) => s.modal?.type === "astral";
const dossierDoorOpen = (s: MirrorSnapshot) =>
  s.modal?.type === "entity" || s.modal?.type === "dossier" || s.modal?.type === "hyperspace";
const settingsDoorOpen = (s: MirrorSnapshot) => s.modal?.type === "settings";
const technologyDoorOpen = (s: MirrorSnapshot) => s.modal?.type === "technology";
const speciesDoorOpen = (s: MirrorSnapshot) => s.modal?.type === "species";

/* The frame-lift class: every top-level application frame lifts itself
   by the visual viewport's offset so the keyboard can never bury the
   composer (iOS pans the visible band; the frame follows it). */
const FRAME_LIFT = "[transform:translateY(calc(var(--app-shift,0px)*-1))]";

/* ------------------------------------------------------------------ */
/*  THE BRANCH REALM.                                                  */
/*                                                                     */
/*  The whole application is branches and chat now: the living tree    */
/*  fills the screen — the logo at the centre where every branch       */
/*  emerges, the categories at the very top, the doors of the house    */
/*  (akashic · book · about · the passage) beside them. A pressed      */
/*  whisper opens its room and the transmission answers inside it;     */
/*  the walk continues from the branches grown on every reply.         */
/*  The old interface is gone — no rails, no handles, no composer      */
/*  floor: one tree, its rooms, and four quiet doors.                  */
/*                                                                     */
/*  THE MINIATURE — the threshold docks this very realm inside the     */
/*  landing page as the portal in miniature; there it stands `bare`:   */
/*  the same crown, the same whisper line, the same rooms — only the   */
/*  wall of suggestions rests until the portal is given the whole      */
/*  screen.                                                            */
/* ------------------------------------------------------------------ */
export default function AppShell({
  bare = false,
  onExpand,
  onMinimize,
}: {
  bare?: boolean;
  /** THE DOCKED HAND — grows the one portal to the whole screen
      (given by the threshold; the crown's corner wears it while
      docked). */
  onExpand?: () => void;
  /** THE RETURN HAND — folds the portal back into its landing slot
      (given by the threshold; the crown's corner wears it at full
      size). */
  onMinimize?: () => void;
}) {
  return (
    <div className="paper-grain relative h-[var(--app-h,var(--vh-safe))] overflow-hidden">
      {/* the purse keeper rides above every world — the 402 watch, the
          Stripe greeting, the unlock modal */}
      <WalletGuard />
      {/* the real address layer — every room's own ?room= address,
          refreshed links land true, Back / Forward walk the visit */}
      <UrlRoomsLazy />
      <AppShellViews
        bare={bare}
        onExpand={onExpand}
        onMinimize={onMinimize}
      />
      {/* THE GATHERING'S PORTAL — ONE mount for the whole house, raised
          only while the store's door stands open: the landing's sigil
          and the crown's own door both write that one truth, and the
          return hand folds it — so the hall never stands by default
          and the back hand always works. */}
      <GatheringPortalGate />
      {/* THE DOWNLOADS TRAY — above every room and the hall alike */}
      <DownloadWorksTray />
    </div>
  );
}

/* THE GATHERING'S GATE — the hall exists only while the store's door
   is open. Nothing renders by default; the landing always leads. */
function GatheringPortalGate() {
  const open = useMirror((s) => s.gatheringPortalOpen);
  return <AnimatePresence>{open && <GatheringPortal />}</AnimatePresence>;
}

function AppShellViews({
  bare,
  onExpand,
  onMinimize,
}: {
  bare: boolean;
  onExpand?: () => void;
  onMinimize?: () => void;
}) {
  const activeMode = useMirror((s) => s.activeMode);
  const refreshMe = useMirror((s) => s.refreshMe);
  const meEmail = useMirror((s) => s.me?.email ?? null);
  const t = useT();

  /* THE TREE'S OWN CHANNEL — the room's transmission still streams
     through the active mode's channel; the realm watches it and the
     answer rises inside the tree. */
  const channel = useMirror((s) => s.sessions[s.activeMode]);
  const channelLoading = channel.status === "loading";
  const lastChannelMsg =
    channel.messages.length > 0
      ? channel.messages[channel.messages.length - 1]
      : null;

  /* THE WORKING ROOM IS GONE — a reply that carries a living artifact
     (a book being woven, a record, a card, a song, a poem, a painting)
     now rises INLINE inside the realm's own conversation room, exactly
     where the ask was spoken — the way the generic ais serve their
     makers. The channel's last message rides to the tree as
     liveMessage; the room reads the making from it. The landing's
     docked chat stays free: its floor never touches the channel. */

  /* Restore persisted preferences and greet the passage (the visitor's
     account, if one is held, and today's remaining transmissions). */
  useEffect(() => {
    useMirror.getState().bootPreferences();
    void refreshMe();
    /* the return of the Google passage — when it could not open, the
       callback sends the visitor home with the reason; speak it gently
       and clean the window, so no silent query string remains */
    const params = new URLSearchParams(window.location.search);
    const reason = params.get("google");
    if (reason) {
      window.history.replaceState(null, "", window.location.pathname);
      const notes: Record<string, [string, string]> = {
        state: [
          "The Google passage lost its key mid-crossing.",
          "Nothing was harmed — try the Google door once more.",
        ],
        unconfigured: [
          "The Google passage rests unkeyed — the email passage serves.",
          "Place GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the vault, then it opens.",
        ],
        token: [
          "Google did not hand over the passage token.",
          "Rest a breath, then try the Google door again.",
        ],
        profile: [
          "Google kept the profile closed.",
          "Grant the email permission, or pass by the email door.",
        ],
        unverified: [
          "Google could not vouch for that email.",
          "Verify the address with Google first, or pass by the email door.",
        ],
        error: [
          "The Google passage stumbled.",
          "Rest a breath, then try again — the email door always serves.",
        ],
      };
      const [title, body] = notes[reason] ?? notes.error;
      import("sonner").then(({ toast }) => toast.error(t(title), { description: t(body) }));
    }
  }, [refreshMe, t]);

  /* THE SESSION'S OWN WATCH — multi-tab sync and bfcache returns:
     when the tab becomes visible again (or a cached page re-shows),
     the session is gently re-verified — throttled, never more than
     once in half a minute, never while the first boot check runs. */
  useEffect(() => {
    let last = 0;
    const reverify = () => {
      const now = Date.now();
      if (now - last < 30_000) return;
      last = now;
      if (useMirror.getState().meStatus === "loading") return;
      void useMirror.getState().refreshMe(true);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") reverify();
    };
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) reverify();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  /* The learning memory is identity-keyed — a signed-in visitor keeps
     their own grove, so the tree never repeats itself for them. */
  useEffect(() => {
    setLearningIdentity(meEmail ?? "anon");
  }, [meEmail]);

  /* The frame fits every device: when the on-screen keyboard (or any
     visual-viewport change) reshapes the window, the whole application
     re-fits to the VISIBLE viewport AND re-centers itself on the
     visible band — iOS pans the visual viewport downward when the
     keyboard rises, so without the shift the composer hides BEHIND
     the keys. The offset is applied as --app-shift and every top
     frame lifts itself by exactly that amount. */
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    /* THE SANITY CLAMP — some wrapped browsers (Instagram's and other
       in-app webviews) report absurd visual-viewport values: a zero or
       near-zero height, or a scroll offset larger than the screen. A
       trustful frame would collapse or drift off the screen — the
       visitor sees the page open and never a working word of it. So
       the frame only accepts sane numbers: the height never below 200
       px (a real keyboard never takes more than that), and the lift
       never more than the keyboard's own measure. The whole application
       stays on the screen in every weather, and the keyboard still
       buries nothing. */
    const apply = () => {
      const inner = window.innerHeight || vv.height;
      const keyboard = Math.max(0, inner - vv.height);
      const height = vv.height >= 200 ? vv.height : inner;
      const shift = Math.min(Math.max(0, vv.offsetTop), Math.min(keyboard, 260));
      document.documentElement.style.setProperty("--app-h", `${height}px`);
      document.documentElement.style.setProperty("--app-shift", `${shift}px`);
    };
    apply();
    vv.addEventListener("resize", apply);
    vv.addEventListener("scroll", apply);
    return () => {
      vv.removeEventListener("resize", apply);
      vv.removeEventListener("scroll", apply);
      document.documentElement.style.removeProperty("--app-h");
      document.documentElement.style.removeProperty("--app-shift");
    };
  }, []);

  /* Wherever words are typed, the caret must stay in sight: when any
     field receives focus, gently bring it just INTO view once the
     keyboard has settled (twice — the first pass while the viewport
     still moves, the second after it rests). "nearest" — never
     "center": the smallest possible move, so a composer already in
     sight never drags the whole page with it (the docked landing
     glass once jumped half a page on every tap). This guards every
     composer in every world. */
  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el) return;
      const tag = el.tagName;
      if (
        tag !== "TEXTAREA" &&
        tag !== "INPUT" &&
        !(el as HTMLTextAreaElement).isContentEditable
      )
        return;
      const show = () => {
        try {
          el.scrollIntoView({ block: "nearest", behavior: "smooth" });
        } catch {
          /* older engines — silent */
        }
      };
      const t1 = window.setTimeout(show, 280);
      const t2 = window.setTimeout(show, 650);
      const clear = () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
      el.addEventListener("blur", clear, { once: true });
    };
    window.addEventListener("focusin", onFocusIn);
    return () => window.removeEventListener("focusin", onFocusIn);
  }, []);

  /* The passage modals ride above every world — the profile (the
     visitor's own INDIVIDUAL page — it portals itself to the body
     and fills the viewport, never confined to the chat's frame), the
     passage, the account, and the branches' hub (a branch's own link
     in any chat still summons the tree over the room). */
  const passageModals = (
    <>
      <OnFirstOpening when={profileDoorOpen}>
        <ProfilePage />
      </OnFirstOpening>
      {/* the return from PayPal: finishes a purchase wherever the visitor lands */}
      <PurseReturn />
      <AuthModal />
      <OnFirstOpening when={accountDoorOpen}>
        <AccountModal />
      </OnFirstOpening>
      {/* the hub stays mounted: it listens for the branch panels' drift
          event, and an event that arrives before the hub stands is lost */}
      <BranchHub />
      <OnFirstOpening when={tourDoorOpen}>
        <WelcomeTourLazy />
      </OnFirstOpening>
      <OnFirstOpening when={aboutDoorOpen}>
        <AboutRoomLazy />
      </OnFirstOpening>
    </>
  );

  /* ----------------------- THE BRANCH REALM -------------------------
     ONE SURFACE, ONE FRAME: the whole application is the one chat
     now. Every room — tool, workplace, the visitor's profile —
     plays WITHIN the chat's own frame (the window rises over the
     chat at its exact size, the way the profile always played); no
     view ever leaves for a separate page any more (the old
     full-screen early-returns are gone with the expand hand). The
     canopy never folds (open stands true), the seed sits at the
     centre, the categories crown the very top, and the crown's own
     navigator rides beside the where-pill. The transmission streams
     into the room from the channel below; the walk continues from
     every reply's own grown branches. */
  /* THE ZOOM'S OWN SKY — while a workplace room stands zoomed, the
     root lays its scroll-shift transform DOWN: a transform here would
     hold the zoomed frame inside the docked lens (a transformed
     ancestor becomes the containing block for fixed children). The
     frame itself is one stable tree — the class change remounts
     nothing. */
  const workspaceZoomed = useMirror((s) => s.workspaceZoomed);
  return (
    <div
      className={`relative h-[var(--app-h,var(--vh-safe))] overflow-hidden ${workspaceZoomed ? "" : FRAME_LIFT}`}
      data-zoomed-sky={workspaceZoomed || undefined}
      data-chamber="true"
    >
      {/* the chat's own layers (backdrop, stars, canopy, reply branches) are one box-less group,
          so a crystal room that stands over the chat can lay the whole chat down at once
          (see [data-chat-layer] in globals.css) — no layout of its own */}
      <div className="contents" data-chat-layer="true">
      <CosmicBackdrop />
      <StarField />
      <BranchCanopy
        realm
        bare={bare}
        onExpand={onExpand}
        onMinimize={onMinimize}
        category={activeMode}
        open={true}
        onPick={(q, scope, attachments) => {
          /* the tree stays standing — the answer rises in the room,
             the walk continues from the reply's own branches.
             THE CATEGORY'S OWN DOOR — the ask rides the pressed
             whisper's (or the focused category's) own scope voice,
             and the paperclip's cargo rides with it (the image seen,
             the documents read). */
          void useMirror.getState().askMirror(q, attachments, scope);
        }}
        onClose={() => {}}
        disabled={channelLoading}
        testIdPrefix="realm-tree"
        introSub={null}
        contextText={channel.messages
          .slice(-6)
          .map((m) => `${m.query ?? ""}\n${m.text}`)
          .join("\n")}
        channeling={
          [...channel.messages].reverse().find((m) => m.branches?.length)
            ?.branches ?? null
        }
        liveLoading={channelLoading}
        liveQuestion={
          channelLoading ? channel.activeQuery || null : lastChannelMsg?.query || null
        }
        liveAnswer={channelLoading ? null : lastChannelMsg?.text || null}
        liveError={channel.error}
        liveMessage={lastChannelMsg}
        realmControls={
          /* THE CROWN'S QUIET — the number has left the top bar at the
             visitor's word: the purse now lives in the visitor's own
             room (the profile — where the live balance and the account
             chamber stand together), and the crown carries only the
             profile icon, the making rooms and the scopes. THE FREE
             LAW — the crossing wears no coin: the whole realm stands
             open to every visitor, no passage demanded, nothing
             acquired. */
          <div className="flex min-w-0 items-center gap-1.5">
            <LandingChatNav />
          </div>
        }
      />

      {/* THE QUIET GROWER — the latest reply's own branches are grown
          headlessly and attached to the message: the tree wears them as
          its golden row, and the room drops them down as the walk's
          next horizon. */}
      {lastChannelMsg && !channelLoading && lastChannelMsg.text.trim() && (
        <ReplyBranches
          headless
          message={lastChannelMsg}
          kind={activeMode}
          active={!channelLoading && !!lastChannelMsg.text.trim()}
          disabled={channelLoading}
          onPick={() => {}}
        />
      )}
      </div>

      {/* THE WORKSPACE — the tools' own room: every open tool stands
          as a tab over the chat at the chat's own exact size; the chat
          stays mounted underneath. THE ONE FRAME — there is no
          expansion beyond the frame any more: the same window is the
          room's whole world in both gears, the way the profile plays
          (bare now only gears the docking physics, never the
          window's geometry). */}
      <OnFirstOpening when={workspaceDoorOpen}>
        <ToolWorkspace bare={bare} />
      </OnFirstOpening>

      {/* THE SCOPES WORKPLACE — the fields' own independent room: the
          crown's Scopes hand opens it directly (never a tab of the
          tools' window), the fields' subcategories render inside, and
          its own back hand returns to the main chat landing. */}
      <OnFirstOpening when={scopesDoorOpen}>
        <ScopesWorkplace />
      </OnFirstOpening>

      {/* the reading rooms' own modals — every door keeps its keys; each
          room's code is requested when its door first opens */}
      <OnFirstOpening when={federationDoorOpen}>
        <FederationModal />
      </OnFirstOpening>
      <OnFirstOpening when={astralDoorOpen}>
        <AstralJobsModal />
      </OnFirstOpening>
      <OnFirstOpening when={dossierDoorOpen}>
        <DossierModal />
      </OnFirstOpening>
      <OnFirstOpening when={settingsDoorOpen}>
        <SettingsModal />
      </OnFirstOpening>
      <OnFirstOpening when={technologyDoorOpen}>
        <TechnologyModal />
      </OnFirstOpening>
      <OnFirstOpening when={speciesDoorOpen}>
        <SpeciesModal />
      </OnFirstOpening>
      {passageModals}
    </div>
  );
}

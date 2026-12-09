"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence } from "framer-motion";
import { useMirror } from "@/lib/mirror-store";
import { useFragments } from "@/lib/mirror/fragment-store";
import { useT } from "@/lib/i18n";
import { WalletGuard } from "@/components/mirror/WalletGuard";
import { AuthModal } from "@/components/mirror/PassageModal";
import FragmentLayer from "@/components/mirror/landing/FragmentLayer";
import { HouseSemantic } from "@/components/mirror/landing/HouseIndex";

/* ------------------------------------------------------------------ */
/*  THE FRESH HOME (2026-12-09) — the whole application, reduced to:   */
/*                                                                     */
/*    the Mirror Mosaic (the entrance)  →  fourteen EMPTY rooms        */
/*    + the corner doors that are not fragments: Profile & sign-in,    */
/*      the Gathering, About / privacy / terms, the welcome tour       */
/*    + the passage (Google & email sign-in), the purse keeper, and    */
/*      the real ?room= address layer.                                  */
/*                                                                     */
/*  Everything that used to live inside a fragment is gone from the    */
/*  code (it stays in git history — see docs/FRESH_START.md).           */
/* ------------------------------------------------------------------ */

const UrlRoomsLazy = dynamic(() => import("@/components/mirror/UrlRooms").then((m) => ({ default: m.UrlRooms })), { ssr: false });
const ProfilePage = dynamic(() => import("@/components/mirror/ProfilePage").then((m) => ({ default: m.ProfilePage })), { ssr: false, loading: () => null });
const AccountModal = dynamic(() => import("@/components/mirror/AccountModal").then((m) => ({ default: m.AccountModal })), { ssr: false, loading: () => null });
const GatheringPortal = dynamic(() => import("@/components/gathering/GatheringPortal"), { ssr: false, loading: () => null });
const WelcomeTourLazy = dynamic(() => import("@/components/mirror/WelcomeTour").then((m) => ({ default: m.WelcomeTour })), { ssr: false, loading: () => null });
const AboutRoomLazy = dynamic(() => import("@/components/mirror/WelcomeTour").then((m) => ({ default: m.AboutRoom })), { ssr: false, loading: () => null });

/* a lazy room is requested the first time its own door stands open, and stays mounted after */
type Snap = ReturnType<typeof useMirror.getState>;
function OnFirstOpening({ when, children }: { when: (s: Snap) => boolean; children: ReactNode }) {
  const open = useMirror(when);
  const [seen, setSeen] = useState(open);
  if (open && !seen) setSeen(true);
  return seen || open ? <>{children}</> : null;
}
const profileOpen = (s: Snap) => s.profilePageOpen;
const accountOpen = (s: Snap) => s.accountOpen;
const tourOpen = (s: Snap) => s.tourOpen;
const aboutOpen = (s: Snap) => s.aboutOpen;

function GatheringGate() {
  const open = useMirror((s) => s.gatheringPortalOpen);
  return <AnimatePresence>{open && <GatheringPortal />}</AnimatePresence>;
}

export default function FreshApp() {
  const refreshMe = useMirror((s) => s.refreshMe);
  const t = useT();

  /* preferences, the visitor's own session, and the return of the Google passage */
  useEffect(() => {
    useMirror.getState().bootPreferences();
    void refreshMe();
    const params = new URLSearchParams(window.location.search);
    const reason = params.get("google");
    if (reason) {
      window.history.replaceState(null, "", window.location.pathname);
      const notes: Record<string, [string, string]> = {
        state: ["The Google passage lost its key mid-crossing.", "Nothing was harmed — try the Google door once more."],
        unconfigured: ["The Google passage rests unkeyed — the email passage serves.", "Google sign-in is not configured on this deployment yet."],
        token: ["Google did not hand over the passage token.", "Rest a breath, then try the Google door again."],
        profile: ["Google kept the profile closed.", "Grant the email permission, or pass by the email door."],
        unverified: ["Google could not vouch for that email.", "Verify the address with Google first, or pass by the email door."],
        error: ["The Google passage stumbled.", "Rest a breath, then try again — the email door always serves."],
      };
      const [title, body] = notes[reason] ?? notes.error;
      import("sonner").then(({ toast }) => toast.error(t(title), { description: t(body) }));
    }
  }, [refreshMe, t]);

  /* the session is re-verified when the tab returns (multi-tab sync, bfcache) — throttled */
  useEffect(() => {
    let last = 0;
    const reverify = () => {
      const now = Date.now();
      if (now - last < 30_000) return;
      last = now;
      if (useMirror.getState().meStatus === "loading") return;
      void useMirror.getState().refreshMe(true);
    };
    const onVisible = () => document.visibilityState === "visible" && reverify();
    const onPageShow = (e: PageTransitionEvent) => e.persisted && reverify();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  /* the frame fits the VISIBLE viewport (keyboards, in-app webviews): --app-h and --app-shift */
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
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

  /* a dead ?room= link (a deleted room) must never leave a blank screen: when nothing is open, the mosaic is */
  useEffect(() => {
    const t = window.setTimeout(() => {
      const m = useMirror.getState();
      const f = useFragments.getState();
      const overlay = m.profilePageOpen || m.accountOpen || m.tourOpen || m.aboutOpen || m.gatheringPortalOpen || m.authOpen;
      if (!overlay && !f.open && !f.active) f.openMosaic();
    }, 700);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div
      className="relative h-[var(--app-h,var(--vh-safe,100dvh))] overflow-hidden bg-[#0a0912] [transform:translateY(calc(var(--app-shift,0px)*-1))]"
      data-testid="fresh-app"
    >
      <WalletGuard />
      <UrlRoomsLazy />
      <HouseSemantic />
      <FragmentLayer immersive />
      <OnFirstOpening when={profileOpen}><ProfilePage /></OnFirstOpening>
      <AuthModal />
      <OnFirstOpening when={accountOpen}><AccountModal /></OnFirstOpening>
      <OnFirstOpening when={tourOpen}><WelcomeTourLazy /></OnFirstOpening>
      <OnFirstOpening when={aboutOpen}><AboutRoomLazy /></OnFirstOpening>
      <GatheringGate />
    </div>
  );
}

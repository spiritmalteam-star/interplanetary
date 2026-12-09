"use client";

import { useEffect, useRef } from "react";
import { useMirror } from "@/lib/mirror-store";

/* THE ADDRESS LAYER for the corner doors that are not rooms of the universe — Profile, the
   Gathering, About, the welcome tour, sign-in and credits. Each is a query of the current page
   (?room=profile): a deep link opens it, a refresh keeps it, Back and Forward walk it.
   The fourteen rooms themselves are real routes (/mirror, /healx …) and need none of this. */

const OVERLAYS = ["profile", "gathering", "about", "tour", "signin", "billing"] as const;
type Overlay = (typeof OVERLAYS)[number];
const TITLES: Record<Overlay, string> = {
  profile: "Profile", gathering: "The Gathering", about: "About Us", tour: "Welcome tour", signin: "Sign in", billing: "Credits & plans",
};

type Snap = ReturnType<typeof useMirror.getState>;
function overlayFromState(s: Snap): Overlay | null {
  if (s.profilePageOpen) return "profile";
  if (s.gatheringPortalOpen) return "gathering";
  if (s.aboutOpen) return "about";
  if (s.tourOpen) return "tour";
  if (s.authOpen) return "signin";
  if (s.walletModalOpen) return "billing";
  return null;
}

function apply(o: string | null) {
  const s = useMirror.getState();
  switch (o) {
    case "profile": return s.openProfilePage();
    case "gathering": return s.openGatheringPortal();
    case "about": return s.openAbout();
    case "tour": return s.openTour();
    case "signin": return s.openAuth("signin");
    case "billing": return s.openWalletModal();
    default:
      if (s.gatheringPortalOpen) s.closeGatheringPortal();
      if (s.profilePageOpen) s.closeProfilePage();
      if (s.aboutOpen) s.closeAbout();
      if (s.tourOpen) s.closeTour();
      if (s.authOpen) s.closeAuth();
      if (s.walletModalOpen) s.closeWalletModal();
  }
}

const roomParam = () => new URLSearchParams(window.location.search).get("room");
const known = (r: string | null): Overlay | null => (OVERLAYS as readonly string[]).includes(r ?? "") ? (r as Overlay) : null;

export function UrlRooms() {
  const profile = useMirror((s) => s.profilePageOpen);
  const gathering = useMirror((s) => s.gatheringPortalOpen);
  const about = useMirror((s) => s.aboutOpen);
  const tour = useMirror((s) => s.tourOpen);
  const auth = useMirror((s) => s.authOpen);
  const wallet = useMirror((s) => s.walletModalOpen);
  const current = useRef<Overlay | null>(null);
  const first = useRef(true);

  /* the first breath: the address is read once */
  useEffect(() => {
    const o = known(roomParam());
    current.current = o;
    if (o) apply(o);
  }, []);

  /* a change of overlay writes its address */
  useEffect(() => {
    if (first.current) { first.current = false; if (known(roomParam())) return; }
    const o = overlayFromState(useMirror.getState());
    if (o === current.current) return;
    current.current = o;
    try {
      window.history.pushState({ o }, "", o ? `${window.location.pathname}?room=${o}` : window.location.pathname);
      if (o) document.title = `${TITLES[o]} · ReflectMe`;
    } catch { /* an address that cannot be written never blocks the door */ }
  }, [profile, gathering, about, tour, auth, wallet]);

  /* Back and Forward */
  useEffect(() => {
    const onPop = () => { const o = known(roomParam()); current.current = o; apply(o); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return null;
}

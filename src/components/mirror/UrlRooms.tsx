"use client";

import { useEffect, useRef } from "react";
import { useMirror, type ToolTabKey } from "@/lib/mirror-store";
import { useFragments } from "@/lib/mirror/fragment-store";
import { FRAGMENTS, FRAGMENT_BY_ID } from "@/lib/mirror/fragments";
import { wornKit } from "@/lib/mirror/crystal-ready";

/* ------------------------------------------------------------------ */
/*  THE REAL ADDRESS LAYER — "a real address for every room".          */
/*                                                                     */
/*  The house is one living application, so every room's address is a  */
/*  query of the one URL (?room=music, ?room=books, ?room=codex…):     */
/*  deep links open the room directly, a refresh keeps it, browser     */
/*  Back / Forward walk the visit's own history, and the document's    */
/*  title wears the room's name. Private content stays out of the      */
/*  URL — only the room's kind travels, never a work's words.          */
/*                                                                     */
/*  Route protection stays with the shared access resolver: browsing   */
/*  is open to every visitor; only purchase and publish ask for a      */
/*  passage (the doors themselves speak when a keeper is needed).      */
/* ------------------------------------------------------------------ */

const TAB_ROOMS: Record<ToolTabKey, string> = {
  interplanetary: "interplanetary",
  register: "codex",
  dreambook: "books",
  lightcodes: "music",
  akashic: "akashic",
  invent: "invent",
  quantum: "quantum",
  healx: "healx",
  system: "system",
  artx: "atelier",
  video: "studio",
  library: "library",
  mirroros: "mirroros",
  scopes: "scopes",
  spatial: "spatial",
};

const OVERLAY_ROOMS = {
  profile: "profile",
  about: "about",
  tour: "tour",
  signin: "signin",
  billing: "billing",
  /* THE GATHERING'S OWN ADDRESS — the independent portal keeps its
     room name: an old ?room=gathering link now lands at the portal
     itself, exactly where the hall lives now. */
  gathering: "gathering",
} as const;

const ROOM_TITLES: Record<string, string> = {
  workplace: "InDream workspace",
  codex: "Codex Exobiologica",
  interplanetary: "Interplanetary",
  books: "Books",
  music: "Music",
  akashic: "Akashic Records",
  invent: "Invent",
  quantum: "Quantum",
  healx: "Heal X",
  system: "System",
  atelier: "Atelier",
  studio: "Studio",
  library: "Library",
  mirroros: "Mirror OS",
  scopes: "Scopes",
  gathering: "The Gathering",
  profile: "Profile",
  billing: "Credits & plans",
  signin: "Sign in",
  about: "About Us",
  tour: "Welcome tour",
};

type RoomName = string;

function roomFromState(s: ReturnType<typeof useMirror.getState>): RoomName | null {
  if (s.profilePageOpen) return OVERLAY_ROOMS.profile;
  if (s.gatheringPortalOpen) return OVERLAY_ROOMS.gathering;
  if (s.aboutOpen) return OVERLAY_ROOMS.about;
  if (s.tourOpen) return OVERLAY_ROOMS.tour;
  if (s.authOpen) return OVERLAY_ROOMS.signin;
  if (s.walletModalOpen) return OVERLAY_ROOMS.billing;
  if (s.activeToolTab) return TAB_ROOMS[s.activeToolTab];
  return null;
}

function roomTitle(room: RoomName | null): string {
  if (!room) return "ReflectMe — the Mirror Entity";
  return `${ROOM_TITLES[room] ?? room} · ReflectMe`;
}

function urlForRoom(room: RoomName | null): string {
  return room ? `/?room=${room}` : "/";
}

/* THE CRYSTAL FOLLOWS THE ROOM — a room that has its own crystal world is entered THROUGH its
   fragment, whichever door opened it: the mosaic, a refresh, a bookmark, the browser's Back, the
   profile's "continue", a branch's "make a book". Without this a second door would land inside the
   old tab interface. A tab with no crystal yet lays down a worn tab-fragment first; scope fragments
   (the scope worlds) are never touched here. The rested surface (?fragments=0 / ?landing=1) keeps
   the plain rooms. */
function wearRoom(tab: ToolTabKey) {
  const fs = useFragments.getState();
  let rested = false;
  try {
    rested = /[?&](landing=(1|true|yes)|fragments=(0|false|off))(&|$)/.test(window.location.search);
  } catch {
    /* the address cannot be read: the fragments stand */
  }
  if (rested || !fs.enabled) return;
  const cur = fs.active ? FRAGMENT_BY_ID[fs.active] : null;
  /* THE CODEX REGISTER stands inside the Interplanetary crystal — it has no frame of its own, and standing alone it opened as a plain, cut-off page */
  const host: ToolTabKey = tab === "register" ? "interplanetary" : tab;
  /* the piece that IS this room keeps its frame, kitted or not (ParticleX and EvolveMed wear the plain frame): releasing it left the workspace open with no way back to the mosaic */
  if (cur && cur.entrance.kind === "tab" && cur.entrance.key === host) return;
  const piece = FRAGMENTS.find((f) => f.entrance.kind === "tab" && f.entrance.key === host && wornKit(f.id));
  if (piece) fs.enter(piece.id, useMirror.getState().landingScope);
  else if (cur && cur.entrance.kind === "tab") fs.release();
}

/* apply a room to the store — every door open to every visitor; the
   paid doors themselves ask for a passage when purchase or publish
   is the visitor's aim */
function openRoom(room: RoomName | null) {
  const s = useMirror.getState();
  switch (room) {
    case null:
      /* THE WALK HOME — Back below every room folds whatever still
         stands (the hall, the overlays): the visit returns to the
         plain landing, the house's own default face. The address
         already tells the truth — nothing is pushed for it. */
      if (s.gatheringPortalOpen) s.closeGatheringPortal();
      if (s.profilePageOpen) s.closeProfilePage();
      if (s.aboutOpen) s.closeAbout();
      if (s.tourOpen) s.closeTour();
      if (s.authOpen) s.closeAuth();
      if (s.walletModalOpen) s.closeWalletModal();
      return;
    case OVERLAY_ROOMS.profile:
      s.openProfilePage();
      return;
    case OVERLAY_ROOMS.gathering:
      s.openGatheringPortal();
      return;
    case OVERLAY_ROOMS.about:
      s.openAbout();
      return;
    case OVERLAY_ROOMS.tour:
      s.openTour();
      return;
    case OVERLAY_ROOMS.signin:
      s.openAuth("signin");
      return;
    case OVERLAY_ROOMS.billing:
      s.openWalletModal();
      return;
    case "workplace": {
      const tab = s.lastMakerTab ?? "dreambook";
      wearRoom(tab);
      s.openToolTab(tab);
      return;
    }
    default: {
      const tab = (Object.keys(TAB_ROOMS) as ToolTabKey[]).find(
        (k) => TAB_ROOMS[k] === room
      );
      if (tab) {
        wearRoom(tab);
        s.openToolTab(tab);
      }
    }
  }
}

/* the address is read ONCE per page load — a remount of this component (a boundary resetting, a
   key changing) must never re-open the room the visitor has just left by its Back jewel */
let addressRead = false;

export function UrlRooms() {
  const activeToolTab = useMirror((s) => s.activeToolTab);
  const profilePageOpen = useMirror((s) => s.profilePageOpen);
  const gatheringPortalOpen = useMirror((s) => s.gatheringPortalOpen);
  const aboutOpen = useMirror((s) => s.aboutOpen);
  const tourOpen = useMirror((s) => s.tourOpen);
  const authOpen = useMirror((s) => s.authOpen);
  const walletModalOpen = useMirror((s) => s.walletModalOpen);
  /* the room the address bar already carries — pushes are skipped for it */
  const addressRoom = useRef<RoomName | null>(null);

  /* THE FIRST BREATH — the address is read once and its room opened,
     so a bookmarked or refreshed link lands where it names. */
  useEffect(() => {
    const qa = (window as unknown as { __QA_HOOKS__?: { log?: (m: string) => void } }).__QA_HOOKS__;
    if (addressRead) {
      qa?.log?.("UrlRooms remounted; the address is not read again");
      return;
    }
    addressRead = true;
    qa?.log?.("UrlRooms first breath");
    const params = new URLSearchParams(window.location.search);
    const room = params.get("room");
    if (room) {
      addressRoom.current = room;
      openRoom(room);
      /* the title wears the room's name from the very first breath */
      const title = roomTitle(room);
      if (document.title !== title) document.title = title;
    }
  }, []);

  /* every door that opens a room stands in the same crystal: the subscription fires inside the
     store's own set, so the fragment is worn in the same breath (no frame of the old interface) */
  useEffect(() => {
    const cur = useMirror.getState().activeToolTab;
    if (cur) wearRoom(cur);
    return useMirror.subscribe((state, prev) => {
      if (state.activeToolTab && state.activeToolTab !== prev.activeToolTab) wearRoom(state.activeToolTab);
    });
  }, []);

  /* THE HOUSE'S OWN SYNC — a room change writes its address (Back and
     Forward walk the visit's rooms), and the title wears the room's
     name. The room the address already carries never pushes again. */
  useEffect(() => {
    const room = roomFromState(useMirror.getState());
    if (room === addressRoom.current) return;
    addressRoom.current = room;
    try {
      window.history.pushState({ room }, "", urlForRoom(room));
      const title = roomTitle(room);
      if (document.title !== title) document.title = title;
    } catch {
      /* an address that cannot be written never blocks the room */
    }
  }, [activeToolTab, profilePageOpen, gatheringPortalOpen, aboutOpen, tourOpen, authOpen, walletModalOpen]);

  /* THE VISITOR'S OWN STEPS — Back and Forward re-enter the room the
     history carries, without pushing a new address for it. */
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const params = new URLSearchParams(window.location.search);
      const room = params.get("room");
      addressRoom.current = room;
      openRoom(room);
      const title = roomTitle(room);
      if (document.title !== title) document.title = title;
      void e;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return null;
}

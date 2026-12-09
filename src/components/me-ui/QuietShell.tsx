"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useMirror, type ToolTabKey } from "@/lib/mirror-store";
import { useT } from "@/lib/i18n";
import { MeIcon } from "./Icon";
import { MeNavigation, type MeDestination } from "./Navigation";
import { QuietRooms, type QuietRoomKey } from "./QuietRooms";

/* ------------------------------------------------------------------ */
/*  THE QUIET INTELLIGENCE SHELL — Stage D slice.                      */
/*                                                                     */
/*  The founder master kit's presentation chrome, now the app's own    */
/*  face: the five destinations each stand as a REAL crystalline       */
/*  room (QuietRooms) over the living frame, and every door inside     */
/*  them opens an existing surface through the one store truth         */
/*  (openToolTab / openProfilePage / openGatheringPortal). No route    */
/*  is invented, none is removed. The hand-off is honest:              */
/*                                                                     */
/*  • MIRROR — the room stands only while the standing channel is      */
/*    idle; the moment the conversation speaks (a message or a         */
/*    streaming answer), the room stands down and the chat owns the    */
/*    screen with its full composer.                                   */
/*  • EXPLORE / CREATE / GATHER / MY SPACE — each a cover room; the    */
/*    moment a real surface opens (workspace, profile, gathering       */
/*    portal), the room steps aside; closing the surface brings the    */
/*    room back, and "Mirror" always folds everything home.            */
/*  • Desktop (≥900px) wears the kit's 216px ivory rail; narrow skies  */
/*    wear the kit's five-destination bottom bar. The chat's real      */
/*    composer is never covered (kit §5).                              */
/*  • THE FLAG: localStorage `me-ui.quiet` ("1"/"0"); `?ui=quiet` and  */
/*    `?ui=classic` set it and clean the address. With no stored       */
/*    choice, the quiet presentation stands (NEXT_PUBLIC_QUIET_UI      */
/*    "0" restores the classic default). Classic view remains one      */
/*    touch away at the rail's foot, and the whole slice rolls back    */
/*    by removing the rooms render — nothing structural changed.       */
/* ------------------------------------------------------------------ */

const FLAG_KEY = "me-ui.quiet";

function readStoredFlag(): boolean | null {
  try {
    const v = window.localStorage.getItem(FLAG_KEY);
    if (v === "1") return true;
    if (v === "0") return false;
  } catch {
    /* private modes — fall through to the environment default */
  }
  return null;
}

function envDefault(): boolean {
  /* THE QUIET FACE STANDS BY DEFAULT — the founder's directive: the
     presentation evolution is the site's face. `?ui=classic` and the
     rail's own exit keep the classic realm one touch away. */
  return process.env.NEXT_PUBLIC_QUIET_UI !== "0";
}

export function QuietShellHost({ dormant = false }: { dormant?: boolean }) {
  const t = useT();

  /* null = not yet decided (server render and first client paint —
     nothing mounts until the flag has been read on the client). */
  const [on, setOn] = React.useState<boolean | null>(null);

  /* THE DESTINATION'S OWN ROOM — which cover surface stands over the
     frame (null = the Mirror destination). */
  const [room, setRoom] = React.useState<QuietRoomKey | null>(null);

  /* the one store truth — read, never written around */
  const activeToolTab = useMirror((s) => s.activeToolTab);
  const gatheringOpen = useMirror((s) => s.gatheringPortalOpen);
  const profileOpen = useMirror((s) => s.profilePageOpen);

  /* THE CHAT'S OWN LAW — the Mirror room's standing is pure CSS: the
     mirror's own suggestion doors exist only on the quiet floor, so a
     `:has()` rule shows the room only when they stand (see
     quiet-mode.css). A speaking conversation — a turn, a streaming
     answer, the zoomed room — always owns the screen with zero
     JavaScript, no store round-trips, no per-token observers. */

  /* THE FLAG'S OWN DOOR — a URL choice is honored once, stored, and
     cleaned from the address (the house's deep-link law). */
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ui = params.get("ui");
    if (ui === "quiet" || ui === "classic") {
      try {
        window.localStorage.setItem(FLAG_KEY, ui === "quiet" ? "1" : "0");
      } catch {
        /* private mode — the choice rides this visit only */
      }
      params.delete("ui");
      const qs = params.toString();
      window.history.replaceState(
        null,
        "",
        window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash
      );
    }
    const stored = readStoredFlag();
    setOn(stored === null ? envDefault() : stored);
  }, []);

  /* the <html> class is the whole presentation's switch — one class,
     the kit CSS does the rest; removed the moment the mode is off */
  React.useEffect(() => {
    const root = document.documentElement;
    const want = on === true && !dormant;
    root.classList.toggle("me-quiet", want);
    return () => root.classList.remove("me-quiet");
  }, [on, dormant]);

  /* THE KEYBOARD'S LAW — while a field speaks on a narrow sky, the
     bottom destinations step aside so the composer owns the floor. */
  React.useEffect(() => {
    if (on !== true || dormant) return;
    const root = document.documentElement;
    const onFocusIn = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      if (
        el &&
        (el.tagName === "TEXTAREA" ||
          el.tagName === "INPUT" ||
          el.isContentEditable)
      )
        root.classList.add("me-keyboard-open");
    };
    const onFocusOut = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      if (
        el &&
        (el.tagName === "TEXTAREA" ||
          el.tagName === "INPUT" ||
          el.isContentEditable)
      )
        root.classList.remove("me-keyboard-open");
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      root.classList.remove("me-keyboard-open");
    };
  }, [on, dormant]);

  const labels = React.useMemo(
    () => ({
      Mirror: t("Mirror"),
      Explore: t("Explore"),
      Create: t("Create"),
      Gather: t("Gather"),
      "My Space": t("My Space"),
    }),
    [t]
  );

  /* A REAL SURFACE HOLDS THE SCREEN — any open workspace, the profile
     or the gathering portal stands above the rooms; the room returns
     when its door closes. The channel's identity rides along so the
     chat's own law holds across scope turns. */
  const surfaceOpen =
    activeToolTab !== null || profileOpen || gatheringOpen;

  /* which destination wears the current light (honest: rooms speak
     for their destination; real surfaces speak for themselves) */
  const active: MeDestination | null = gatheringOpen
    ? "Gather"
    : profileOpen
      ? "My Space"
      : activeToolTab === "register" ||
          activeToolTab === "akashic" ||
          activeToolTab === "mirroros" ||
          activeToolTab === "spatial" ||
          activeToolTab === "library" ||
          activeToolTab === "scopes"
        ? "Explore"
        : activeToolTab !== null
          ? "Create"
          : room !== null
            ? room === "MySpace"
              ? "My Space"
              : room
            : "Mirror";

  const navigate = (d: MeDestination) => {
    const s = useMirror.getState();
    if (d === "Mirror") {
      setRoom(null);
      s.closeWorkspace();
      s.closeProfilePage();
      s.closeGatheringPortal();
      return;
    }
    if (d === "Gather") {
      setRoom("Gather");
      s.closeProfilePage();
      s.closeGatheringPortal();
      s.closeWorkspace();
      return;
    }
    if (d === "My Space") {
      setRoom("MySpace");
      s.closeProfilePage();
      s.closeGatheringPortal();
      s.closeWorkspace();
      return;
    }
    if (d === "Explore" || d === "Create") {
      setRoom(d);
      s.closeProfilePage();
      s.closeGatheringPortal();
      s.closeWorkspace();
    }
  };

  const openRoom = (r: QuietRoomKey) => setRoom(r);

  const turnOff = () => {
    try {
      window.localStorage.setItem(FLAG_KEY, "0");
    } catch {
      /* private mode */
    }
    setOn(false);
  };

  if (on !== true || dormant) return null;

  /* THE ROOM THAT STANDS — the destination's own cover; any real
     surface (workspace, profile, the hall) folds it away entirely, and
     the Mirror room's own quiet-floor law lives in CSS (:has). */
  const standingRoom: QuietRoomKey | null = surfaceOpen ? null : room;

  return createPortal(
    <>
      {/* THE DESKTOP RAIL — the kit's 216px ivory rail (kit §4) */}
      <aside className="me-ui me-quiet-rail" aria-label="Quiet Intelligence">
        <div className="me-brand">
          <img
            src="/reflectme/artwork/brand-mark.svg"
            alt=""
            width={30}
            height={30}
          />
          <span>ReflectMe</span>
        </div>
        <MeNavigation
          active={active ?? "Mirror"}
          onNavigate={navigate}
          labels={labels}
        />
        <div className="me-quiet-rail-foot">
          <button
            type="button"
            className="me-quiet-exit"
            onClick={turnOff}
            title={t("Classic view")}
          >
            <MeIcon name="back" size={16} />
            <span>{t("Classic view")}</span>
          </button>
        </div>
      </aside>

      {/* THE NARROW SKY'S FIVE — the kit's own bottom bar positions
          itself (components.css); it hides itself while a field speaks */}
      <MeNavigation
        compact
        active={active ?? "Mirror"}
        onNavigate={navigate}
        labels={labels}
      />

      {/* THE QUIET ROOMS — the destination's own crystalline surface,
          standing only while no real surface holds the screen */}
      <QuietRooms room={standingRoom} onOpenRoom={openRoom} />
    </>,
    document.body
  );
}

/* the workspace shelf keys the rooms know — kept exported so future
   lanes map new doors through the same honest registry */
export type { ToolTabKey };

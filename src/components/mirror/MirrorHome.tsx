"use client";

/* THE NEW HOUSE (founder, 2026-12-13) — reflectme.space is the central Mirror and nothing else of the old house: the crystal hall, the
   Orb and its scopes. Beside it stand only what a visitor's account needs: the profile, the passage (sign-in), the purse and the
   wallet's guard, and the downloads of what the engines make. No landing, no mosaic, no old rooms, no Gathering, no About.
   The old house is kept whole on the branch agent/claude/archive-old-house. */

import { useEffect, useState, type ReactNode } from "react";
import { installSignInGate } from "@/lib/orb/sign-in-gate";
import dynamic from "next/dynamic";
import { FileText } from "lucide-react";
import { useMirror } from "@/lib/mirror-store";
import { bootUiLanguage, useDocumentLang, useT } from "@/lib/i18n";
import { bootSound, glassClick, setSoundEnabled, soundEnabled } from "@/lib/mirror/glass-audio";
import { ControlsShard } from "./landing/CrystalChrome";
import { BridgeXButton } from "./bridgex/BridgeX";
import { HouseNotice } from "./HouseNotice";
import { HallPicture } from "./world/HallPicture";
import { WalletGuard } from "./WalletGuard";
import { AuthModal } from "./PassageModal";
import { PurseReturn } from "./purse/PurseReturn";

/* the hall is painted with the first bytes of the page, while the Mirror's own code is still on its way (founder, 2026-12-28: faster on
   phones); the same picture and words stand in the same place when the living hall takes over */
function HallFirst() {
  const t = useT();
  return (
    <div className="rc-room mq dark rc-hall" data-testid="hall-first" aria-hidden="true">
      <HallPicture />
      <p className="hall-first-words">{t("Welcome to the chamber.")}</p>
    </div>
  );
}
const ReflectChamber = dynamic(() => import("./world/ReflectChamber"), { ssr: false, loading: HallFirst });
const ProfilePage = dynamic(() => import("./ProfilePage").then((m) => ({ default: m.default })), { ssr: false });
const DownloadWorksTray = dynamic(() => import("./DownloadWorksTray").then((m) => ({ default: m.default })), { ssr: false });

/** a room is mounted the first time its door opens, and stays mounted after */
function OnFirstOpening({ open, children }: { open: boolean; children: ReactNode }) {
  const [seen, setSeen] = useState(open);
  if (open && !seen) setSeen(true);
  return seen || open ? <>{children}</> : null;
}

const GOOGLE_NOTES: Record<string, [string, string]> = {
  state: ["The Google passage lost its key mid-crossing.", "Nothing was harmed — try the Google door once more."],
  unconfigured: ["The Google passage rests unkeyed — the email passage serves.", "Place GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the vault, then it opens."],
  token: ["Google did not hand over the passage token.", "Rest a breath, then try the Google door again."],
  profile: ["Google kept the profile closed.", "Grant the email permission, or pass by the email door."],
  unverified: ["Google could not vouch for that email.", "Verify the address with Google first, or pass by the email door."],
  error: ["The Google passage stumbled.", "Rest a breath, then try again — the email door always serves."],
};

/* what the Whop door's return reasons mean, in the visitor's words */
const WHOP_NOTES: Record<string, [string, string]> = {
  closed: ["Whop sign-in is not open yet", "Use Google or email for now."],
  cancelled: ["Whop sign-in was cancelled", "Nothing changed."],
  state: ["The Whop sign-in expired", "Please try again."],
  token: ["Whop could not confirm who you are", "Please try again."],
  unavailable: ["Whop is not reachable right now", "Please try again in a moment."],
  email_exists: ["An account with this email already exists", "Sign in with Google or your email first, then link Whop in Profile → Account."],
  linked_elsewhere: ["This Whop account is linked to another ReflectMe account", "Sign in to that account, or unlink it there first."],
  founder: ["This account cannot use Whop sign-in", "Sign in with Google."],
  session_changed: ["Your session changed during the Whop sign-in", "Please try linking again."],
  not_signed_in: ["Sign in first", "Then link Whop in Profile → Account."],
  sign_in_first: ["Sign in first", "Then link Whop in Profile → Account."],
  error: ["The Whop sign-in did not finish", "Please try again."],
};

export default function MirrorHome() {
  const t = useT();
  useDocumentLang();
  const profileOpen = useMirror((s) => s.profilePageOpen);
  const refreshMe = useMirror((s) => s.refreshMe);
  const [sound, setSound] = useState(true);

  /* the visitor's language, preferences and account; the Mirror's own voice for the home */
  /* guests who reach for a members' feature meet the sign-in room, not a quiet failure (founder, 2026-12-14) */
  useEffect(() => installSignInGate(), []);
  useEffect(() => {
    bootUiLanguage();
    useMirror.getState().bootPreferences();
    void refreshMe();
    const m = useMirror.getState();
    if (m.landingScope !== "mirror") m.setLandingScope("mirror");
    setSound(bootSound());
    /* the Google callback sends the visitor home with a reason: speak it gently and clean the address */
    const params = new URLSearchParams(window.location.search);
    const reason = params.get("google");
    if (reason) {
      window.history.replaceState(null, "", window.location.pathname);
      const [title, body] = GOOGLE_NOTES[reason] ?? GOOGLE_NOTES.error;
      void import("sonner").then(({ toast }) => toast.error(t(title), { description: t(body) }));
    }
    /* the Whop door's return: a reason (sign-in) or a checkout to confirm — success is shown only when the server has seen Whop's word */
    const w = params.get("whop");
    if (w) {
      const corr = params.get("c");
      params.delete("whop");
      params.delete("c");
      const rest = params.toString();
      window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : "") + window.location.hash);
      void import("sonner").then(async ({ toast }) => {
        if (w === "return" && corr && /^rmc_[a-f0-9]{24}$/.test(corr)) {
          const id = toast.loading(t("Confirming your membership with Whop…"));
          for (let i = 0; i < 20; i++) {
            const r = await fetch(`/api/payments/whop/status?c=${corr}`, { cache: "no-store" }).catch(() => null);
            const j = r && r.ok ? ((await r.json().catch(() => null)) as { state?: string } | null) : null;
            if (j?.state === "active" || j?.state === "activating") {
              toast.success(t("Your membership is active."), { id, description: j.state === "activating" ? t("Your credits arrive in a moment.") : undefined });
              void refreshMe(true);
              return;
            }
            if (j?.state === "action_required") { toast.error(t("Whop needs you to confirm the payment."), { id }); return; }
            await new Promise((res) => setTimeout(res, 3000));
          }
          toast.message(t("Still confirming with Whop."), { id, description: t("Nothing is lost — your membership appears here as soon as Whop confirms it.") });
          return;
        }
        if (w === "linked") { toast.success(t("Whop is now linked to your account.")); return; }
        const [title, body] = WHOP_NOTES[w] ?? WHOP_NOTES.error;
        toast.error(t(title), { description: t(body) });
      });
    }
  }, [refreshMe, t]);

  /* the session is re-verified when the tab returns (at most twice a minute) */
  useEffect(() => {
    let last = 0;
    const reverify = () => {
      const now = Date.now();
      if (now - last < 30_000 || useMirror.getState().meStatus === "loading") return;
      last = now;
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

  /* the frame fits the visible screen, so the phone's keyboard never buries the writing stone (with a sanity clamp for in-app browsers) */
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

  const toggleSound = () => {
    const next = !soundEnabled();
    setSoundEnabled(next);
    setSound(next);
    if (next) glassClick(3);
  };

  /* the only doors left from the old house: the two pages the law and the payment partners require */
  const doors = (
    <>
      <a href="/privacy" className="rm-pill sh-item" data-testid="home-privacy">
        <FileText className="h-4 w-4" aria-hidden="true" />
        <span>{t("Privacy")}</span>
      </a>
      <a href="/terms" className="rm-pill sh-item" data-testid="home-terms">
        <FileText className="h-4 w-4" aria-hidden="true" />
        <span>{t("Terms")}</span>
      </a>
    </>
  );

  return (
    <div className="mirror-home relative h-[var(--app-h,var(--vh-safe))] overflow-hidden" data-testid="mirror-home">
      <WalletGuard />
      <HouseNotice />
      <ReflectChamber onBack={() => {}} controls={
          <>
            {/* BRIDGEX (founder, 2026-12-16): M.E's API and MCP, just before the settings jewel */}
            <BridgeXButton />
            <ControlsShard sound={sound} onSound={toggleSound} extra={doors} />
          </>
        } />
      <OnFirstOpening open={profileOpen}>
        <ProfilePage />
      </OnFirstOpening>
      <PurseReturn />
      <AuthModal />
      <DownloadWorksTray />
    </div>
  );
}

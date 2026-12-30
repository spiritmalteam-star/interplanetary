"use client";

/* THE SIGN-IN GATE (founder, 2026-12-14): when a guest reaches for something that needs an account — the talking orb, a scope
   only members enter, a day's free questions used up — the sign-in / registration room opens with one line saying why,
   instead of a quiet failure.
   · requireSignIn(reason) — ask before starting (the talking orb uses it).
   · installSignInGate()  — once at the root: any /api answer that says "sign_in_required" (401) or "guest_allowance_spent" (429)
     opens the room, whatever surface asked. */

import { isAsk, markStep, stepAfter } from "@/lib/journey";
import { useMirror } from "@/lib/mirror-store";
import { useProfileNav } from "@/lib/mirror/profile-nav";
import { useOrbDoors } from "@/lib/orb/orb-doors";
import { useHouse } from "@/lib/house-store";
import { currentUiLanguage } from "@/lib/i18n";
import { translate } from "@/lib/i18n/core";

const tr = (key: string, params?: Record<string, string>) => translate(currentUiLanguage(), key, params);

/* THE NEXT STEP (founder, 2026-12-14): when a gate sends a visitor to sign in or register, the house remembers what they were
   reaching for (this tab, 30 minutes — it survives the Google round trip and the email code). Once they are signed in they come
   back to the same place and the next step follows by itself: the scope opens, or the plans / credit top-ups open when their plan
   does not reach it yet. The same note survives a PayPal round trip, so after paying they land where they were going. */
export type NextStep =
  | { kind: "branches" }
  | { kind: "scope"; scope: string }
  | { kind: "voice" }
  | { kind: "plans" }
  | { kind: "topup" }
  | { kind: "bridgex" };

/** BridgeX (the M.E API and MCP) opens through this event, so a sign-in from its door returns straight into it */
export const OPEN_BRIDGEX_EVENT = "rm:open-bridgex";

const NEXT_KEY = "rm.next-step.v1";

/** stage: "signin" — waiting for the visitor to sign in; "purchase" — waiting for a plan or credits (never asks twice) */
export function rememberNextStep(step: NextStep, stage: "signin" | "purchase" = "signin"): void {
  try {
    window.sessionStorage.setItem(NEXT_KEY, JSON.stringify({ step, stage, at: Date.now(), path: window.location.pathname }));
  } catch {
    /* private mode: the step is simply not remembered */
  }
}

export function takeNextStep(): { step: NextStep; stage: "signin" | "purchase" } | null {
  try {
    const raw = window.sessionStorage.getItem(NEXT_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(NEXT_KEY);
    const v = JSON.parse(raw) as { step?: NextStep; stage?: string; at?: number };
    if (!v.step || !v.at || Date.now() - v.at > 30 * 60_000) return null;
    return { step: v.step, stage: v.stage === "purchase" ? "purchase" : "signin" };
  } catch {
    return null;
  }
}

export function peekNextStep(): boolean {
  try {
    return !!window.sessionStorage.getItem(NEXT_KEY);
  } catch {
    return false;
  }
}

export function isGuest(): boolean {
  const { me, meStatus } = useMirror.getState();
  if (meStatus !== "ready") return false; // still learning who this is: let the server decide
  return !me || me.provider === "anon" || me.email.startsWith("anon:");
}

/** the same, but when the house is still learning who this is it asks first (a fresh glance) — never lets an unknown visitor
    through (founder, 2026-12-14: guests could wake the talking orb while the glance was still on its way) */
export async function ensureSignedIn(reason: string, next?: NextStep): Promise<boolean> {
  const m = useMirror.getState();
  if (m.meStatus !== "ready" || !m.me) await m.refreshMe(true);
  const after = useMirror.getState();
  const guest = !after.me || after.me.provider === "anon" || after.me.email.startsWith("anon:");
  if (!guest) return true;
  if (next) rememberNextStep(next);
  after.openAuth("signin", reason);
  return false;
}

/** true when the visitor may go on; otherwise the sign-in room opens with the reason and false comes back */
export function requireSignIn(reason: string, next?: NextStep, side: "signin" | "register" = "signin"): boolean {
  if (!isGuest()) return true;
  if (next) rememberNextStep(next);
  useMirror.getState().openAuth(side, reason);
  return false;
}

/** the membership shop, opened at its plans, with one line saying what the plan unlocks */
export function openMembership(reason: string, next?: NextStep, at: "membership" | "topup" = "membership"): void {
  if (next) rememberNextStep(next, "purchase");
  void import("sonner").then(({ toast }) => toast(tr(reason)));
  useProfileNav.getState().ask("credits", at);
  useMirror.getState().openProfilePage();
}

/* THE BRANCHES ARE A MEMBERS' FEATURE (founder, 2026-12-14): a guest meets the sign-in room, a free account the plans */
export const BRANCHES_SIGN_IN = "Sign in to grow branches from any answer.";
export const BRANCHES_PLAN = "Branches open with a membership plan.";

/** may this visitor open the branches now (otherwise the right door opens and false comes back) */
export function mayGrowBranches(): boolean {
  if (!requireSignIn(BRANCHES_SIGN_IN, { kind: "branches" })) return false;
  if (useMirror.getState().me?.admin) return true;
  const open = useOrbDoors.getState().branches;
  if (open === false) {
    openMembership(BRANCHES_PLAN, { kind: "branches" });
    return false;
  }
  return true; // not yet known: the server decides, and its answer opens the plans
}

/** a locked scope was touched: a guest signs in first, a member whose plan does not reach it meets the plans — and either way
    the scope opens by itself once the door is theirs */
export function openLockedScope(scope: string, name: string): void {
  void name;
  if (!requireSignIn("Sign in to open this Mirror.", { kind: "scope", scope })) return;
  openMembership("This Mirror opens with a membership plan.", { kind: "scope", scope });
}

/** the next step, once the visitor is signed in (and again after a purchase): back where they were going */
export async function resumeNextStep(go: { openScope: (scope: string) => void; openBranches: () => void }): Promise<void> {
  if (isGuest() || !peekNextStep()) return;
  const taken = takeNextStep();
  if (!taken) return;
  const { step, stage } = taken;
  await useOrbDoors.getState().load(true);
  const doors = useOrbDoors.getState();
  const admin = !!useMirror.getState().me?.admin;
  const { toast } = await import("sonner");
  /* after the plans were already shown (stage "purchase"), a door that is still closed is left alone — never a loop */
  switch (step.kind) {
    case "scope":
      if (admin || doors.isOpen(step.scope)) go.openScope(step.scope);
      else if (stage === "signin") openMembership("This Mirror opens with a membership plan.", step);
      return;
    case "branches":
      if (admin || doors.branches) go.openBranches();
      else if (stage === "signin") openMembership(BRANCHES_PLAN, step);
      return;
    case "voice":
      toast(tr("You're signed in — touch the orb to talk."));
      return;
    case "plans":
      if (stage === "signin") openMembership("Choose a plan to continue.");
      return;
    case "topup":
      if (stage === "signin") openMembership("Add credits to keep going — your plan stays the same.", undefined, "topup");
      return;
    case "bridgex":
      window.dispatchEvent(new Event(OPEN_BRIDGEX_EVENT));
      return;
  }
}

const REASONS: Record<string, string> = {
  sign_in_required: "Sign in or create a free account to use this.",
  guest_allowance_spent: "Today's free questions are used. Sign in or create a free account to continue.",
};

let installed = false;
let lastOpen = 0;

export function installSignInGate(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const original = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const asked = isAsk(input instanceof Request ? input.url : String(input), window.location.origin, init?.method ?? (input instanceof Request ? input.method : undefined));
    /* a second try sent behind the open sign-in room changes nothing: the visitor is still standing at that door */
    const atDoor = () => useMirror.getState().authOpen;
    if (asked && !atDoor()) markStep("waiting");
    let res: Response;
    try {
      res = await original(input, init);
    } catch (e) {
      if (asked && !atDoor()) markStep("refused");
      throw e;
    }
    if (asked) {
      const step = stepAfter(res.status);
      if (step && (step === "answered" || !atDoor())) markStep(step);
    }
    if (res.status >= 500) {
      /* something could not be made or answered: ask what the house can do now. The visitor is told by the screen they are
         standing in, never by a toast over the whole house (founder, 2026-12-29). */
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (/\/api\//.test(url) && !/\/api\/(house|visit|auth|admin)/.test(url)) {
        void useHouse.getState().load(true);
      }
      return res;
    }
    if (res.ok && useHouse.getState().spent && String(input instanceof Request ? input.url : input).includes("/api/transmission")) useHouse.setState({ spent: "" });
    if (res.status !== 401 && res.status !== 402 && res.status !== 403 && res.status !== 429) return res;
    try {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const path = new URL(url, window.location.href);
      if (path.origin !== window.location.origin || !path.pathname.startsWith("/api/") || path.pathname.startsWith("/api/auth/")) return res;
      if (!(res.headers.get("content-type") ?? "").includes("json")) return res;
      const data = (await res.clone().json().catch(() => null)) as { code?: string; error?: string } | null;
      const code = data?.code ?? data?.error;
      /* out of credits: the top-ups open (the plan stays the same) — guests sign in first */
      if (res.status === 402 && (code === "insufficient_credits" || code === "INSUFFICIENT_CREDITS") && Date.now() - lastOpen > 4000) {
        lastOpen = Date.now();
        if (requireSignIn("Sign in to add credits.", { kind: "topup" }))
          openMembership("Your credits are used up. Add credits to keep going — your plan stays the same.", undefined, "topup");
        return res;
      }
      /* THE FREE TRIES ARE USED, or this opens with a plan (founder, 2026-12-30): a guest makes an account first, then the plans open */
      if ((code === "trial_spent" || code === "needs_plan") && typeof data?.error === "string") {
        if (code === "trial_spent" && path.pathname === "/api/transmission") useHouse.setState({ spent: data.error });
        if (Date.now() - lastOpen > 4000) {
          lastOpen = Date.now();
          if (requireSignIn(data.error, { kind: "plans" }, "register")) openMembership(data.error);
        }
        return res;
      }
      if (code === "membership_required" && Date.now() - lastOpen > 4000) {
        lastOpen = Date.now();
        openMembership(typeof data?.error === "string" && data.error ? data.error : BRANCHES_PLAN, path.pathname.startsWith("/api/orb/") ? { kind: "branches" } : undefined);
        return res;
      }
      const reason = code ? REASONS[code] : undefined;
      if (reason && !useMirror.getState().authOpen && Date.now() - lastOpen > 4000) {
        lastOpen = Date.now();
        /* a guest whose free answer is used is most likely new here: "Create account" stands open first (founder, 2026-12-28) */
        useMirror.getState().openAuth(code === "guest_allowance_spent" ? "register" : "signin", reason);
      }
    } catch {
      /* the answer goes back untouched */
    }
    return res;
  };
}

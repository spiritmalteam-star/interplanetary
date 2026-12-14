"use client";

/* THE SIGN-IN GATE (founder, 2026-12-14): when a guest reaches for something that needs an account — the talking orb, a scope
   only members enter, a day's free questions used up — the sign-in / registration room opens with one line saying why,
   instead of a quiet failure.
   · requireSignIn(reason) — ask before starting (the talking orb uses it).
   · installSignInGate()  — once at the root: any /api answer that says "sign_in_required" (401) or "guest_allowance_spent" (429)
     opens the room, whatever surface asked. */

import { useMirror } from "@/lib/mirror-store";

export function isGuest(): boolean {
  const { me, meStatus } = useMirror.getState();
  if (meStatus !== "ready") return false; // still learning who this is: let the server decide
  return !me || me.provider === "anon" || me.email.startsWith("anon:");
}

/** true when the visitor may go on; otherwise the sign-in room opens with the reason and false comes back */
export function requireSignIn(reason: string): boolean {
  if (!isGuest()) return true;
  useMirror.getState().openAuth("signin", reason);
  return false;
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
    const res = await original(input, init);
    if (res.status !== 401 && res.status !== 429) return res;
    try {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const path = new URL(url, window.location.href);
      if (path.origin !== window.location.origin || !path.pathname.startsWith("/api/") || path.pathname.startsWith("/api/auth/")) return res;
      if (!(res.headers.get("content-type") ?? "").includes("json")) return res;
      const data = (await res.clone().json().catch(() => null)) as { code?: string; error?: string } | null;
      const code = data?.code ?? data?.error;
      const reason = code ? REASONS[code] : undefined;
      if (reason && !useMirror.getState().authOpen && Date.now() - lastOpen > 4000) {
        lastOpen = Date.now();
        useMirror.getState().openAuth("signin", reason);
      }
    } catch {
      /* the answer goes back untouched */
    }
    return res;
  };
}

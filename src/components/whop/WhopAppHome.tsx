"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createSdk, type WhopIframeSdk } from "@whop/iframe";
import { LivingMirrorSphere } from "@/components/mirror/world/LivingMirrorSphere";
import type { SphereRead } from "@/components/mirror/world/useMirrorLive";
import { useT } from "@/lib/i18n";

/* THE MIRROR'S DOOR INSIDE WHOP — ReflectMe as a Whop app. Mobile first, the living crystal orb, a few honest rooms:
   Open the Mirror (Whop's own openExternalUrl → reflectme.space, signing in only if needed), My membership, My credits,
   Explore memberships (Whop's own in-app purchase; access only after Whop's verified webhook), the categories, and the
   account connection. Every fact comes from OUR server for the viewer Whop's signed token names. */

export interface AppStatusView {
  linked: boolean;
  membership: null | { membershipId: string; label: string; planKey: string; status: string; active: boolean; cancelAtPeriodEnd: boolean; periodEnd: string | null; priceMinor: number | null; currency: string; creditsPerPeriod: number | null; periodDays: number; claimed: boolean };
  credits: null | { available: number; fromMembership: number | null };
  tier: string;
  categories: { key: string; name: string; line: string; accent: string; open: boolean; needs: string | null }[];
  plans: { key: string; label: string; priceMinor: number; currency: string; creditsPerPeriod: number; periodDays: number }[];
  doors: { signIn: boolean; checkout: boolean };
  environment: string;
  sandboxHold: boolean;
}

const MIRROR_ENTRANCE = "https://www.reflectme.space/api/auth/whop/enter";
const TIER_NAME: Record<string, string> = { free: "Free", basic: "Explorer", member: "Expansion", member_plus: "Infinite Explorer" };
const money = (minor: number, cur: string) => {
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency: cur }).format(minor / 100); } catch { return `${(minor / 100).toFixed(2)} ${cur}`; }
};
const when = (iso: string | null) => { if (!iso) return ""; try { return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }); } catch { return ""; } };

/* the orb breathes quietly on its own (no microphone, no call here) */
const idleRead = (): SphereRead => {
  const t = performance.now();
  const b = 0.1 + 0.05 * Math.sin(t / 900) + 0.03 * Math.sin(t / 310);
  return { low: b, mid: b * 0.6, high: b * 0.3, mode: "idle" };
};

type Tab = "membership" | "credits" | "explore";

export function WhopAppHome({ initial, appId, mode = "experience" }: { initial: AppStatusView | null; appId: string; mode?: "experience" | "discover" }) {
  const t = useT();
  const sdkRef = useRef<WhopIframeSdk | null>(null);
  const [status, setStatus] = useState<AppStatusView | null>(initial);
  const [tab, setTab] = useState<Tab>("membership");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);

  useEffect(() => {
    try {
      sdkRef.current = createSdk({ appId });
    } catch {
      sdkRef.current = null; // opened outside Whop: plain links still work
    }
    return () => {
      try { (sdkRef.current as unknown as { _cleanupTransport?: () => void } | null)?._cleanupTransport?.(); } catch { /* nothing to clean */ }
    };
  }, [appId]);

  const reload = useCallback(async () => {
    if (mode !== "experience") return null;
    const r = await fetch("/api/whop-app/me", { cache: "no-store" }).catch(() => null);
    const j = r && r.ok ? ((await r.json()) as AppStatusView) : null;
    if (j) setStatus(j);
    return j;
  }, [mode]);

  const openMirror = async () => {
    try {
      if (sdkRef.current) { await sdkRef.current.openExternalUrl({ url: MIRROR_ENTRANCE }); return; }
    } catch { /* fall through to a plain new tab */ }
    window.open(MIRROR_ENTRANCE, "_blank", "noopener,noreferrer");
  };

  const manage = async (action: "cancel" | "restore" | "portal") => {
    if (!status?.membership) return;
    setBusy(true); setNote(null);
    try {
      const r = await fetch("/api/whop-app/manage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, membershipId: status.membership.membershipId }) });
      const j = (await r.json().catch(() => ({}))) as { url?: string; error?: string; accessUntil?: string | null };
      if (r.ok && action === "portal" && j.url) {
        if (sdkRef.current) await sdkRef.current.openExternalUrl({ url: j.url }).catch(() => window.open(j.url, "_blank", "noopener,noreferrer"));
        else window.open(j.url, "_blank", "noopener,noreferrer");
        return;
      }
      if (r.ok) {
        setConfirmCancel(false);
        setNote({ ok: true, text: action === "cancel" ? (j.accessUntil ? t("Your membership will not renew. Access stays until {d}.", { d: when(j.accessUntil) }) : t("Your membership will not renew.")) : t("Your membership will renew again.") });
        await reload();
      } else setNote({ ok: false, text: j.error ? t(j.error) : t("The change could not be confirmed.") });
    } finally { setBusy(false); }
  };

  const join = async (key: string) => {
    setBusy(true); setNote(null);
    try {
      const r = await fetch("/api/whop-app/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan: key, consent }) });
      const j = (await r.json().catch(() => ({}))) as { planId?: string; checkoutId?: string; error?: string };
      if (!r.ok || !j.planId || !j.checkoutId) { setNote({ ok: false, text: j.error ? t(j.error) : t("Whop could not be opened.") }); return; }
      if (!sdkRef.current) { setNote({ ok: false, text: t("Open ReflectMe inside Whop to join.") }); return; }
      const res = await sdkRef.current.inAppPurchase({ planId: j.planId, id: j.checkoutId });
      if (res.status !== "ok") { setNote({ ok: false, text: t("The payment was not completed. Nothing was charged.") }); return; }
      /* paid on Whop — the membership appears only when Whop's verified webhook lands */
      setNote({ ok: true, text: t("Confirming your membership with Whop…") });
      setPick(null);
      for (let i = 0; i < 20; i++) {
        const s = await reload();
        if (s?.membership?.active) { setNote({ ok: true, text: t("Your membership is active.") }); setTab("membership"); return; }
        await new Promise((x) => setTimeout(x, 3000));
      }
      setNote({ ok: true, text: t("Nothing is lost — your membership appears here as soon as Whop confirms it.") });
    } catch {
      setNote({ ok: false, text: t("Whop could not be opened.") });
    } finally { setBusy(false); }
  };

  const m = status?.membership ?? null;

  return (
    <main className="wa" data-testid="whop-app">
      <header className="wa-top">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="ReflectMe" className="wa-logo" width={30} height={30} />
        <span className="wa-brand">ReflectMe</span>
      </header>

      <section className="wa-hero" aria-labelledby="wa-title">
        <div className="wa-orb" aria-hidden="true">
          <LivingMirrorSphere read={idleRead} className="wa-sphere" dark />
        </div>
        <h1 id="wa-title" className="wa-title">ReflectMe</h1>
        <p className="wa-sub">{t("The Mirror of Coherence Intelligence")}</p>
        <p className="wa-ask">{t("What do you wish to remember, dear one?")}</p>
        <button type="button" className="wa-primary" onClick={() => void openMirror()} data-testid="whop-open-mirror">{t("Open the Mirror")}</button>
        {status && !status.linked && (
          <p className="wa-fine">{status.doors.signIn ? t("The Mirror opens on reflectme.space. Continue with Whop there once and this account is connected.") : t("The Mirror opens on reflectme.space.")}</p>
        )}
      </section>

      {mode === "experience" && status && (
        <>
          <nav className="wa-tabs" role="tablist" aria-label={t("Your ReflectMe")}>
            {([["membership", t("My membership")], ["credits", t("My credits")], ["explore", t("Explore memberships")]] as [Tab, string][]).map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} className="wa-tab" data-on={tab === k ? "true" : undefined} onClick={() => setTab(k)} data-testid={`whop-tab-${k}`}>{label}</button>
            ))}
          </nav>

          <section className="wa-card" role="tabpanel" aria-live="polite">
            {tab === "membership" && (
              m ? (
                <div data-testid="whop-app-membership">
                  <p className="wa-k">{t("Plan")}</p>
                  <p className="wa-v">{t(m.label)}{m.priceMinor !== null ? ` · ${money(m.priceMinor, m.currency)} / ${t("{n} days", { n: m.periodDays })}` : ""}</p>
                  <p className="wa-k">{t("Status")}</p>
                  <p className="wa-v">{m.active ? (m.cancelAtPeriodEnd ? t("Active · will not renew") : t("Active")) : m.status === "past_due" ? t("Payment failed — Whop will retry") : t("Ended")}</p>
                  {m.periodEnd && <><p className="wa-k">{m.cancelAtPeriodEnd || !m.active ? t("Access until") : t("Renews")}</p><p className="wa-v">{when(m.periodEnd)}</p></>}
                  {m.creditsPerPeriod ? <p className="wa-fine">{t("{n} credits each period", { n: m.creditsPerPeriod.toLocaleString("en-US") })} · {t("Paid with Whop")}</p> : null}
                  {!m.claimed && <p className="wa-fine">{t("Continue with Whop on reflectme.space to receive this membership's credits.")}</p>}
                  {m.active && (
                    <div className="wa-row">
                      {m.cancelAtPeriodEnd ? (
                        <button type="button" className="wa-pill" disabled={busy} onClick={() => void manage("restore")}>{t("Keep renewing")}</button>
                      ) : confirmCancel ? (
                        <>
                          <button type="button" className="wa-pill" disabled={busy} onClick={() => void manage("cancel")} data-testid="whop-app-cancel-confirm">{t("Yes, stop renewal")}</button>
                          <button type="button" className="wa-pill" onClick={() => setConfirmCancel(false)}>{t("Keep my membership")}</button>
                        </>
                      ) : (
                        <button type="button" className="wa-pill" onClick={() => setConfirmCancel(true)} data-testid="whop-app-cancel">{t("Cancel membership")}</button>
                      )}
                      <button type="button" className="wa-pill" disabled={busy} onClick={() => void manage("portal")}>{t("Open in Whop")}</button>
                    </div>
                  )}
                </div>
              ) : (
                <p className="wa-v">{t("No membership yet. The Mirror is open to you for free; memberships add credits and more categories.")}</p>
              )
            )}

            {tab === "credits" && (
              <div data-testid="whop-app-credits">
                {status.credits ? (
                  <>
                    <p className="wa-big">{status.credits.available.toLocaleString("en-US")}</p>
                    <p className="wa-fine">{t("credits available now")}{status.credits.fromMembership !== null ? ` · ${t("{n} from your membership", { n: status.credits.fromMembership.toLocaleString("en-US") })}` : ""}</p>
                    <p className="wa-fine">{t("Membership credits last while your membership is active and end when it ends.")}</p>
                  </>
                ) : (
                  <p className="wa-v">{t("Connect your account to see your credits: open the Mirror and continue with Whop.")}</p>
                )}
                <p className="wa-k">{t("Account")}</p>
                <p className="wa-v">{status.linked ? t("Whop is connected to your ReflectMe account.") : t("Not connected yet.")}</p>
              </div>
            )}

            {tab === "explore" && (
              <div data-testid="whop-app-explore">
                {!status.doors.checkout && <p className="wa-fine">{t("Memberships open here very soon. Until then, the Mirror is free to enter.")}</p>}
                <ul className="wa-plans">
                  {status.plans.map((p) => (
                    <li key={p.key} className="wa-plan">
                      <div className="wa-plan-h"><strong>{t(p.label)}</strong><span>{money(p.priceMinor, p.currency)} / {t("{n} days", { n: p.periodDays })}</span></div>
                      <p className="wa-fine">{t("{n} credits each period", { n: p.creditsPerPeriod.toLocaleString("en-US") })} · {t("renews until you cancel")}</p>
                      {status.doors.checkout && !m?.active && (pick === p.key ? (
                        <div className="wa-col">
                          <label className="wa-consent">
                            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                            <span>{t("I agree to pay {price} every {days} days until I cancel, and to receive {n} credits each period.", { price: money(p.priceMinor, p.currency), days: p.periodDays, n: p.creditsPerPeriod.toLocaleString("en-US") })} {t("Any tax is shown by Whop before you pay.")}</span>
                          </label>
                          <button type="button" className="wa-primary wa-primary--sm" disabled={!consent || busy} onClick={() => void join(p.key)} data-testid={`whop-app-join-${p.key}`}>{busy ? t("Opening Whop…") : t("Join with Whop")}</button>
                        </div>
                      ) : (
                        <button type="button" className="wa-pill" onClick={() => { setPick(p.key); setConsent(false); }}>{t("Choose")}</button>
                      ))}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {note && <p className={note.ok ? "wa-note" : "wa-note wa-note--err"} role={note.ok ? "status" : "alert"}>{note.text}</p>}
          </section>
        </>
      )}

      {status && (
        <section className="wa-cats" aria-label={t("Categories")}>
          <h2 className="wa-h2">{t("Categories")}</h2>
          <ul>
            {status.categories.map((c) => (
              <li key={c.key} className="wa-cat" data-open={c.open ? "true" : undefined}>
                <span className="wa-dot" style={{ background: c.accent }} aria-hidden="true" />
                <span className="wa-cat-n">{t(c.name)}</span>
                <span className="wa-cat-l">{t(c.line)}</span>
                {!c.open && c.needs && <span className="wa-cat-lock">{t("with {plan}", { plan: t(TIER_NAME[c.needs] ?? c.needs) })}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {status?.environment === "sandbox" && <p className="wa-fine wa-test">{t("Test mode: no real money moves.")}</p>}
      <footer className="wa-foot">ReflectMe · reflectme.space</footer>
    </main>
  );
}

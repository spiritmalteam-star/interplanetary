"use client";

import { useCallback, useEffect, useState } from "react";
import { useT } from "@/lib/i18n";

/* MANAGE MEMBERSHIP (WHOP) — the member's Whop membership as OUR records hold it (filled only by Whop's verified webhooks):
   plan, provider, status, next billing or paid-through date, and the payment history. Cancel and restore go through Whop's own
   supported update; access stays until the paid-through date. No retention screens, no hidden steps. Shows nothing when there is nothing. */

interface Mem { membershipId: string; label: string; priceMinor: number | null; currency: string; creditsPerPeriod: number | null; periodDays: number; status: string; cancelAtPeriodEnd: boolean; periodEnd: string | null }
interface Pay { paymentId: string; amountMinor: number; currency: string; refundedMinor: number; creditsGranted: number; verdict: string; substatus: string | null; paidAt: string }

const money = (minor: number, cur: string) => {
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency: cur }).format(minor / 100); } catch { return `${(minor / 100).toFixed(2)} ${cur}`; }
};
const when = (iso: string | null) => { if (!iso) return ""; try { return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }); } catch { return ""; } };

const STATUS: Record<string, string> = { active: "Active", trialing: "Trial", past_due: "Payment failed — Whop will retry", canceled: "Ended", expired: "Ended", completed: "Ended", unresolved: "Being checked" };
const VERDICT: Record<string, string> = { credited: "Paid · credits added", awaiting_claim: "Paid · waiting for sign-in with Whop", review: "Being checked · nothing is lost", not_paid: "Not completed · nothing charged" };

export function WhopMembershipPanel() {
  const t = useT();
  const [data, setData] = useState<{ memberships: Mem[]; payments: Pay[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const [tick, setTick] = useState(0);
  const load = useCallback(async () => setTick((n) => n + 1), []);
  useEffect(() => {
    let live = true;
    fetch("/api/payments/whop/manage", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (live && j) setData(j); }).catch(() => {});
    return () => { live = false; };
  }, [tick]);

  if (!data || (data.memberships.length === 0 && data.payments.length === 0)) return null;

  const act = async (membershipId: string, action: "cancel" | "restore" | "portal") => {
    setBusy(true); setNote(null);
    try {
      const r = await fetch("/api/payments/whop/manage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, membershipId }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string; url?: string; accessUntil?: string | null };
      if (r.ok && action === "portal" && j.url) { window.open(j.url, "_blank", "noopener,noreferrer"); return; }
      if (r.ok) {
        setNote({ ok: true, text: action === "cancel" ? (j.accessUntil ? t("Your membership will not renew. Access stays until {d}.", { d: when(j.accessUntil) }) : t("Your membership will not renew.")) : t("Your membership will renew again.") });
        setConfirm(null);
        await load();
      } else setNote({ ok: false, text: j.error ? t(j.error) : t("The change could not be confirmed.") });
    } finally { setBusy(false); }
  };

  return (
    <section className="mt-6 border-t hairline pt-4" data-testid="whop-membership-panel" aria-label={t("Manage membership")}>
      <h3 className="text-[17px] font-semibold text-[var(--mg-ink)]">{t("Manage membership")}</h3>
      <ul className="mt-3 space-y-2">
        {data.memberships.map((m) => {
          const live = m.status === "active" || m.status === "trialing" || m.status === "past_due";
          return (
            <li key={m.membershipId} className="rounded-2xl border hairline bg-[var(--glass-bg-soft)] p-3.5" data-testid="whop-membership">
              <p className="text-[15px] font-medium text-[var(--mg-ink)]">{t(m.label)}{m.priceMinor !== null ? ` · ${money(m.priceMinor, m.currency)} / ${t("{n} days", { n: m.periodDays })}` : ""}</p>
              <p className="text-[13.5px] text-[var(--mg-ink-faint)]">{t("Paid with Whop")} · {t(STATUS[m.status] ?? m.status)}{m.creditsPerPeriod ? ` · ${t("{n} credits each period", { n: m.creditsPerPeriod.toLocaleString("en-US") })}` : ""}</p>
              {live && m.periodEnd && <p className="text-[13.5px] text-[var(--mg-ink-faint)]">{m.cancelAtPeriodEnd ? t("Will not renew · access until {d}", { d: when(m.periodEnd) }) : t("Next billing {d}", { d: when(m.periodEnd) })}</p>}
              {live && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {m.cancelAtPeriodEnd ? (
                    <button type="button" disabled={busy} onClick={() => void act(m.membershipId, "restore")} className="rm-pill" data-testid="whop-restore">{t("Keep renewing")}</button>
                  ) : confirm === m.membershipId ? (
                    <>
                      <button type="button" disabled={busy} onClick={() => void act(m.membershipId, "cancel")} className="rm-pill" data-testid="whop-cancel-confirm">{t("Yes, stop renewal")}</button>
                      <button type="button" onClick={() => setConfirm(null)} className="rm-pill">{t("Keep my membership")}</button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setConfirm(m.membershipId)} className="rm-pill" data-testid="whop-cancel">{t("Cancel membership")}</button>
                  )}
                  <button type="button" disabled={busy} onClick={() => void act(m.membershipId, "portal")} className="rm-pill" data-testid="whop-portal">{t("Open in Whop")}</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {note && <p className={`mt-2 text-[13px] ${note.ok ? "text-[var(--mg-ink)]" : "text-[#f2b8a1]"}`} role={note.ok ? "status" : "alert"}>{note.text}</p>}
      {data.payments.length > 0 && (
        <ul className="mt-3 space-y-1.5" data-testid="whop-payments" aria-label={t("Whop payments")}>
          {data.payments.map((p) => (
            <li key={p.paymentId} className="flex flex-wrap items-baseline justify-between gap-2 text-[13.5px]">
              <span>{when(p.paidAt)} · {money(p.amountMinor, p.currency)}{p.refundedMinor > 0 ? ` · ${t("refunded {a}", { a: money(p.refundedMinor, p.currency) })}` : ""}</span>
              <span className="text-[var(--mg-ink-faint)]">{t(VERDICT[p.verdict] ?? p.verdict)}{p.creditsGranted ? ` · +${p.creditsGranted.toLocaleString("en-US")}` : ""}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* CONNECTED ACCOUNTS — the ways into this one account. Whop is linked by signing in to Whop while signed in here (both identities proven);
   unlinking needs another way in and a recent sign-in, and never touches a membership or a payment record. */
export function ConnectedAccounts() {
  const t = useT();
  const [c, setC] = useState<{ google: boolean; password: boolean; email: string | null; whop: { username: string | null } | null; whopLinkable: boolean } | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const load = useCallback(async () => setTick((n) => n + 1), []);
  useEffect(() => {
    let live = true;
    fetch("/api/account/connections", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (live && j) setC(j); }).catch(() => {});
    return () => { live = false; };
  }, [tick]);
  if (!c) return null;
  if (!c.whop && !c.whopLinkable) return null;
  const link = () => {
    const back = window.location.pathname + window.location.search + window.location.hash;
    window.location.href = `/api/auth/whop?intent=link&next=${encodeURIComponent(back)}`;
  };
  const unlink = async () => {
    setBusy(true); setNote(null);
    try {
      const r = await fetch("/api/account/connections", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "unlink", provider: "whop" }) });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (r.ok) { setNote({ ok: true, text: t("Whop was unlinked. Your membership and payments stay as they are.") }); await load(); }
      else setNote({ ok: false, text: j.error ? t(j.error) : t("Something went wrong. Please try again.") });
    } finally { setBusy(false); }
  };
  return (
    <section className="ph-card" data-testid="connected-accounts" aria-label={t("Connected accounts")}>
      <h3 className="text-[15px] font-semibold">{t("Connected accounts")}</h3>
      <ul className="mt-2 space-y-1.5 text-[14px]">
        <li>Google · {c.google ? t("Connected") : t("Not connected")}</li>
        <li>{t("Email and password")} · {c.password ? t("Connected") : t("Not connected")}</li>
        <li className="flex flex-wrap items-center gap-2">
          <span>Whop · {c.whop ? `${t("Connected")}${c.whop.username ? ` (@${c.whop.username})` : ""}` : t("Not connected")}</span>
          {c.whop ? (
            <button type="button" disabled={busy} onClick={() => void unlink()} className="rm-pill" data-testid="whop-unlink">{t("Unlink")}</button>
          ) : (
            <button type="button" onClick={link} className="rm-pill" data-testid="whop-link">{t("Link Whop")}</button>
          )}
        </li>
      </ul>
      {note && <p className={`mt-2 text-[13px] ${note.ok ? "" : "text-[#f2b8a1]"}`} role={note.ok ? "status" : "alert"}>{note.text}</p>}
    </section>
  );
}

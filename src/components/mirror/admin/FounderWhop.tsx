"use client";

import { useCallback, useEffect, useState } from "react";

/* THE FOUNDER'S WHOP DESK — what is set (names, never values), the doors, webhook health, members by tier, money per currency,
   credits issued and taken back, items to review, PayPal + Whop side by side, and the emergency switches (they only CLOSE doors).
   Keys are entered in Vercel only; this panel never sees a secret or a token. */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Info = any;

const money = (m: Record<string, number> | undefined) => (m && Object.keys(m).length ? Object.entries(m).map(([c, v]) => `${(v / 100).toFixed(2)} ${c}`).join(" · ") : "—");

/* the per-member finances (GET /api/admin/founder/whop/report) */
function WhopReport() {
  const [r, setR] = useState<Info | null>(null);
  const [days, setDays] = useState(30);
  useEffect(() => {
    let live = true;
    fetch(`/api/admin/founder/whop/report?days=${days}`, { cache: "no-store" }).then((x) => (x.ok ? x.json() : null)).then((j) => { if (live) setR(j); }).catch(() => {});
    return () => { live = false; };
  }, [days]);
  if (!r) return null;
  const T = r.totals;
  return (
    <div className="text-xs space-y-1" data-testid="whop-report">
      <p className="font-medium">
        Finances ({r.environment}) ·{" "}
        <select className="bg-transparent border border-white/20 rounded" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Period">
          {[7, 30, 90, 365].map((d) => <option key={d} value={d}>{d} days</option>)}
        </select>
      </p>
      <p>Revenue {money(T.revenueMinor)} · fees {money(T.feeMinor)} · refunds {money(T.refundedMinor)} · net {money(T.netMinor)} · MRR {money(T.mrrMinor)}</p>
      <p>Credits granted {T.creditsGranted} · taken back {T.creditsRecovered} · consumed {T.creditsConsumed} · AI cost ${T.aiCostUsd}{T.aiCostHasEstimates ? " (includes estimates)" : ""} · margin {T.marginEur === null ? "set REPORT_EUR_PER_USD" : `€${T.marginEur}`}</p>
      <p>Retention: {r.retention.active}/{r.retention.everPaid} active ({r.retention.retainedPct ?? "—"}%) · renewed at least once {r.retention.renewedPct ?? "—"}% · ending {r.retention.scheduledToEnd} · ended {r.retention.ended}</p>
      <p>Conversion: checkouts {r.conversion.checkoutsCompleted}/{r.conversion.checkoutsCreated} ({r.conversion.checkoutCompletionPct ?? "—"}%) · linked Whop accounts {r.conversion.linkedWhopAccounts}, paying {r.conversion.payingLinkedAccounts} ({r.conversion.linkedToPayingPct ?? "—"}%)</p>
      {r.members.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead><tr><th>Member</th><th>Plan</th><th>Status</th><th>Paid</th><th>Revenue</th><th>Fees</th><th>Refunds</th><th>Credits used</th><th>AI $</th><th>Margin €</th></tr></thead>
            <tbody>
              {r.members.slice(0, 100).map((m: any) => (
                <tr key={m.membershipId}>
                  <td title={m.membershipId}>{m.userId ? m.userId.slice(-6) : "unclaimed"}</td>
                  <td>{m.planKey}</td><td>{m.status}</td><td>{m.paidPeriods}</td>
                  <td>{(m.revenueMinor / 100).toFixed(2)} {m.currency}</td><td>{(m.feeMinor / 100).toFixed(2)}</td><td>{(m.refundedMinor / 100).toFixed(2)}</td>
                  <td>{m.creditsConsumed ?? "—"}</td><td>{m.aiCostUsd ?? "—"}{m.aiCostEstimated ? "*" : ""}</td><td>{m.marginEur ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ul className="opacity-70">{r.notes.map((n: string) => <li key={n}>{n}</li>)}</ul>
    </div>
  );
}

export function FounderWhop() {
  const [info, setInfo] = useState<Info | null>(null);
  const [msg, setMsg] = useState("");
  const [id, setId] = useState("");
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const load = useCallback(async () => setTick((n) => n + 1), []);
  useEffect(() => {
    let live = true;
    fetch("/api/admin/founder/whop", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (live && j) setInfo(j); }).catch(() => {});
    return () => { live = false; };
  }, [tick]);
  if (!info) return null;
  const post = async (body: Record<string, unknown>) => {
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/admin/founder/whop", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      setMsg(r.ok ? `Done${d.out ? `: ${typeof d.out === "string" ? d.out : JSON.stringify(d.out).slice(0, 160)}` : "."}` : `Not done: ${d.error ?? "error"}`);
      await load();
    } finally { setBusy(false); }
  };
  const s = info.status;
  return (
    <section className="rounded-2xl border border-white/10 p-4 space-y-3" data-testid="founder-whop">
      <h3 className="text-sm font-medium">
        Whop · {s.environment} · sign-in {info.doors.auth ? "OPEN" : "closed"} · memberships {info.doors.memberships ? "recognized" : "off"} · checkout {info.doors.checkout ? "OPEN" : "closed"} · webhook {s.webhookReady ? "ready" : "not ready"}
      </h3>
      <ul className="text-xs grid grid-cols-2 gap-1">
        {Object.entries(s.credentials).map(([k, v]) => <li key={k}>{k}: {String(v)}</li>)}
        <li>Business: {s.accountId ?? "—"}</li>
        <li>Product: {s.productId ?? "—"}</li>
      </ul>
      <p className="text-xs opacity-80">
        Callback URL (Whop OAuth app): <code>{s.redirectUri ?? "set WHOP_OAUTH_REDIRECT_URI"}</code>. Webhook URL: <code>{info.urls.webhook}</code>. Still missing: {s.missing.length ? s.missing.join(", ") : "nothing"}.
      </p>
      {s.checkoutBlockedBy.length > 0 && <p className="text-xs">Checkout waits for (in activation order): {s.checkoutBlockedBy.join(" · ")}</p>}
      <ul className="text-xs">
        {s.plans.map((p: any) => <li key={p.key}>{p.label} v{p.version}: €{(p.priceMinor / 100).toFixed(2)} / {p.periodDays} days · {p.creditsPerPeriod} credits · {p.planId ?? "no plan id"}</li>)}
        <li className="opacity-80">Legacy plans (never grant access, review before launch): {s.legacyPlanIds.join(", ")}</li>
      </ul>
      <div className="text-xs flex flex-wrap gap-3">
        <button className="underline" disabled={busy} onClick={() => void post({ action: "switches", authOff: !info.switches.authOff, checkoutOff: !!info.switches.checkoutOff })} data-testid="whop-switch-auth">{info.switches.authOff ? "Allow Whop sign-in (env decides)" : "Emergency: close Whop sign-in"}</button>
        <button className="underline" disabled={busy} onClick={() => void post({ action: "switches", authOff: !!info.switches.authOff, checkoutOff: !info.switches.checkoutOff })} data-testid="whop-switch-checkout">{info.switches.checkoutOff ? "Allow Whop checkout (env decides)" : "Emergency: close Whop checkout"}</button>
      </div>
      {!info.tablesInstalled ? (
        <p className="text-xs">The Whop tables are not installed yet (they arrive with the next deploy's database guard).</p>
      ) : (
        <>
          <p className="text-xs">
            Webhook: last {info.webhook.last ? `${info.webhook.last.type} at ${new Date(info.webhook.last.createdAt).toLocaleString()}` : "none yet"} · 30 days {JSON.stringify(info.webhook.byStatus)}
          </p>
          <p className="text-xs">
            Members by plan: {JSON.stringify(info.members.byTier)} · scheduled cancellations {info.members.scheduledCancellations} · past due {info.members.pastDue} · ended {info.members.ended} · unclaimed {info.members.unclaimed}
          </p>
          <p className="text-xs">
            Gross {money(info.money.gross)} · Whop fees {money(info.money.fees)} · refunded {money(info.money.refunded)} · renewals {info.money.renewals} · failed {info.money.failedPayments} · disputes {info.money.disputes} · in review {info.money.inReview} · awaiting claim {info.money.awaitingClaim}
          </p>
          <p className="text-xs">Credits issued {info.credits.issued} · taken back {info.credits.recovered}. {info.note}</p>
          <p className="text-xs">PayPal + Whop (one purchase ledger, no double counting): {JSON.stringify(info.combined)}</p>
          <WhopReport />
          {info.webhook.failed.length > 0 && (
            <ul className="text-xs space-y-1">
              {info.webhook.failed.map((e: any) => (
                <li key={e.webhookId}>
                  {e.type} · {e.note ?? ""} · tries {e.attempts}{" "}
                  <button className="underline" disabled={busy} onClick={() => void post({ action: "retry", webhookId: e.webhookId })}>Retry</button>
                </li>
              ))}
            </ul>
          )}
          {info.reviews.length > 0 && (
            <ul className="text-xs space-y-1" data-testid="whop-reviews">
              {info.reviews.map((r: any) => (
                <li key={r.id}>
                  [{r.kind}] {r.ref}: {r.note} <button className="underline" disabled={busy} onClick={() => void post({ action: "resolve", reviewId: r.id })}>Seen</button>
                </li>
              ))}
            </ul>
          )}
          <div className="text-xs flex gap-2 items-center">
            <input className="bg-transparent border border-white/20 rounded px-2 py-1" placeholder="mem_… or pay_…" value={id} onChange={(e) => setId(e.target.value.trim())} aria-label="Whop id to reconcile" />
            <button className="underline" disabled={busy || !/^(mem|pay)_/.test(id)} onClick={() => void post({ action: "reconcile", id })}>Reconcile with Whop</button>
          </div>
        </>
      )}
      {msg && <p className="text-xs" role="status">{msg}</p>}
    </section>
  );
}

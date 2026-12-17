"use client";

import { useCallback, useEffect, useState } from "react";

/* THE FOUNDER'S PAYMENTS MONITOR — the go-live checklist (every switch agreeing, the webhook pointed right with every
   event), what needs attention (pending, mismatched, disputed, stuck), the last 30 days by status, sandbox credits still in
   this database, and the audit trail. Reads GET /api/admin/founder/payments; never shows a secret. */

interface Monitor {
  world: string;
  readyForLive: boolean;
  checks: { ok: boolean; label: string; detail?: string }[];
  webhook: { url: string | null; expectedUrl: string; missingEvents: string[]; error?: string; lastEvent: { eventType: string; status: string; createdAt: string } | null; failedEvents7d: number | null };
  purchases30d: { status: string; currency: string; count: number; amountMinor: number; credits: number }[];
  attention: { id: string; status: string; amountMinor: number; currency: string; credits: number; createdAt: string; why: string; world: string }[];
  sandboxCreditsInThisDatabase: { purchases: number; credits: number; people: number };
  audit: { type: string; ledgerId: string | null; at: string; detail: Record<string, unknown> | null }[];
}

const money = (m: number, c: string) => `${(m / 100).toFixed(2)} ${c}`;
const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 60 ? `${m} min ago` : m < 2880 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};

export function FounderPaymentsMonitor() {
  const [d, setD] = useState<Monitor | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/founder/payments", { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      setD(await r.json());
      setErr("");
    } catch (e) {
      setErr(`The monitor could not be read (${e instanceof Error ? e.message : "error"}).`);
    }
  }, []);
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  const sweep = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/admin/founder/payments", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "sweep" }) });
      const j = (await r.json()) as { checked?: number; credited?: number };
      setMsg(`Checked ${j.checked ?? 0} open payments with PayPal; ${j.credited ?? 0} credited.`);
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (err) return <p className="text-xs text-red-300">{err}</p>;
  if (!d) return <p className="text-xs opacity-70">Reading payments…</p>;
  return (
    <section className="rounded-2xl border border-white/10 p-4 space-y-3 text-xs" data-testid="founder-payments-monitor">
      <h3 className="text-sm font-medium">
        Payments monitor · {d.world === "live" ? "LIVE money" : "sandbox (test money)"} · {d.readyForLive ? "ready for live" : d.world === "live" ? "NOT ready — see the checklist" : "live not switched on"}
      </h3>
      <ul className="space-y-0.5" data-testid="payments-checks">
        {d.checks.map((c) => (
          <li key={c.label}>
            <span className={c.ok ? "text-emerald-300" : "text-amber-300"}>{c.ok ? "✓" : "✗"}</span> {c.label}
            {c.detail ? <span className="opacity-70"> — {c.detail}</span> : null}
          </li>
        ))}
      </ul>
      <p className="opacity-80">
        Webhook address expected: <code>{d.webhook.expectedUrl}</code>
        {d.webhook.error ? ` · PayPal: ${d.webhook.error}` : ""}
        {d.webhook.lastEvent ? ` · last event ${d.webhook.lastEvent.eventType} (${d.webhook.lastEvent.status}) ${ago(d.webhook.lastEvent.createdAt)}` : " · no event received yet"}
        {d.webhook.failedEvents7d ? ` · ${d.webhook.failedEvents7d} failed in 7 days` : ""}
      </p>
      {d.webhook.missingEvents.length > 0 && <p className="text-amber-300">Press “Connect PayPal” above to subscribe the webhook to: {d.webhook.missingEvents.join(", ")}.</p>}

      <div>
        <b>Needs attention ({d.attention.length})</b>
        {d.attention.length === 0 ? (
          <p className="opacity-70">Nothing waiting.</p>
        ) : (
          <ul className="space-y-1">
            {d.attention.map((a) => (
              <li key={a.id}>
                {money(a.amountMinor, a.currency)} · {a.credits} credits · <b>{a.status}</b> · {ago(a.createdAt)} · {a.world} — {a.why} <span className="opacity-60">({a.id})</span>
              </li>
            ))}
          </ul>
        )}
        <button className="underline mt-1" disabled={busy} onClick={() => void sweep()} data-testid="payments-sweep">
          {busy ? "Checking with PayPal…" : "Check every open payment with PayPal now"}
        </button>
        {msg && <p>{msg}</p>}
      </div>

      <div>
        <b>Last 30 days</b>
        {d.purchases30d.length === 0 ? (
          <p className="opacity-70">No PayPal purchases.</p>
        ) : (
          <ul>
            {d.purchases30d.map((p) => (
              <li key={`${p.status}-${p.currency}`}>
                {p.status}: {p.count} · {money(p.amountMinor, p.currency)} · {p.credits} credits
              </li>
            ))}
          </ul>
        )}
      </div>

      {d.sandboxCreditsInThisDatabase.purchases > 0 && (
        <p className="text-amber-300">
          {d.sandboxCreditsInThisDatabase.purchases} sandbox (test-money) purchases gave {d.sandboxCreditsInThisDatabase.credits} credits to {d.sandboxCreditsInThisDatabase.people} people in this
          database. Decide before going live whether those credits stay.
        </p>
      )}

      <div>
        <b>Audit trail</b>
        <ul className="max-h-48 overflow-y-auto">
          {d.audit.map((a, i) => (
            <li key={i}>
              {ago(a.at)} · {a.type.replace(/^payment\./, "")} · {a.ledgerId}
              {a.detail?.by ? ` · via ${String(a.detail.by)}` : ""}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";

/* THE FOUNDER'S PAYPAL DESK — what is set (never its value), one read-only connection check, the proposed plans, and the refund queue.
   Credentials are entered in Vercel only; this panel never sees or stores a secret. */

interface Status { mode: string; paymentsEnabled: boolean; membershipsEnabled: boolean; liveApproved: boolean; credentials: Record<string, string>; missing: string[]; ready: boolean; purchasesOpen: boolean; membershipsOpen: boolean }
interface Plan { key: string; label: string; priceMinor: number; currency: string; creditsPerPeriod: number; note: string }
interface Info { status: Status; tablesInstalled: boolean; plans: Plan[]; connection: { ok: boolean; error?: string } | null; webhookUrl: string }
interface RefundRow { id: string; amountMinor: number; currency: string; status: string; reason: string | null; createdAt: string }
interface EventRow { eventId: string; eventType: string; status: string; createdAt: string }

const money = (m: number, c: string) => `${(m / 100).toFixed(2)} ${c}`;

export function FounderPaypal() {
  const [info, setInfo] = useState<Info | null>(null);
  const [refunds, setRefunds] = useState<RefundRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async (test = false) => {
    const r = await fetch(`/api/admin/founder/paypal${test ? "?test=1" : ""}`, { cache: "no-store" });
    if (r.ok) setInfo(await r.json());
    const q = await fetch("/api/admin/founder/paypal/refunds", { cache: "no-store" });
    if (q.ok) { const d = await q.json(); setRefunds(d.refunds ?? []); setEvents(d.events ?? []); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const decide = async (id: string, decision: "approve" | "reject") => {
    setBusy(id); setMsg("");
    const r = await fetch("/api/admin/founder/paypal/refunds", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, decision }) });
    const d = await r.json().catch(() => ({}));
    setMsg(d.ok ? `Refund ${d.status}.` : `Not done: ${d.reason ?? "error"}.`);
    setBusy(""); void load();
  };

  if (!info) return null;
  const s = info.status;
  return (
    <section className="rounded-2xl border border-white/10 p-4 space-y-3" data-testid="founder-paypal">
      <h3 className="text-sm font-medium">PayPal — {s.ready ? "configured" : "not configured"} · {s.mode} · purchases {s.purchasesOpen ? "OPEN" : "closed"} · memberships {s.membershipsOpen ? "OPEN" : "closed"}</h3>
      <ul className="text-xs grid grid-cols-2 gap-1">
        {Object.entries(s.credentials).map(([k, v]) => <li key={k}>{k}: <b>{v}</b></li>)}
        <li>Database tables: <b>{info.tablesInstalled ? "installed" : "missing"}</b></li>
        <li>Live approval flag: <b>{s.liveApproved ? "on" : "off"}</b></li>
      </ul>
      <p className="text-xs opacity-80">Enter credentials and switches in Vercel (Settings → Environment Variables). Webhook URL for PayPal: <code>{info.webhookUrl}</code>. Still missing: {s.missing.length ? s.missing.join(", ") : "nothing"}.</p>
      <button className="text-xs underline" onClick={() => void load(true)}>Test credentials (read-only, no charge)</button>
      {info.connection && <p className="text-xs">{info.connection.ok ? "PayPal accepted the credentials." : `Not accepted: ${info.connection.error ?? "unknown"}`}</p>}
      <div className="text-xs">
        <b>Proposed plans (not sellable until you approve them)</b>
        <ul>{info.plans.map((p) => <li key={p.key}>{p.label}: {money(p.priceMinor, p.currency)} / month · {p.creditsPerPeriod} credits</li>)}</ul>
      </div>
      <div className="text-xs space-y-1">
        <b>Refund requests</b>
        {refunds.length === 0 && <p className="opacity-70">None.</p>}
        {refunds.map((r) => (
          <div key={r.id} className="flex items-center gap-2">
            <span>{money(r.amountMinor, r.currency)} · {r.status}{r.reason ? ` · “${r.reason}”` : ""}</span>
            {(r.status === "requested" || r.status === "pending_provider") && (
              <>
                <button disabled={busy === r.id} className="underline" onClick={() => void decide(r.id, "approve")}>Approve</button>
                {r.status === "requested" && <button disabled={busy === r.id} className="underline" onClick={() => void decide(r.id, "reject")}>Reject</button>}
              </>
            )}
          </div>
        ))}
        {msg && <p>{msg}</p>}
      </div>
      <div className="text-xs">
        <b>Recent PayPal events</b>
        <ul>{events.slice(0, 8).map((e) => <li key={e.eventId}>{e.eventType} · {e.status}</li>)}</ul>
      </div>
    </section>
  );
}

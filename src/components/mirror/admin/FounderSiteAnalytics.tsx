"use client";

import { useEffect, useState } from "react";

/* WEBSITE ANALYTICS — the founder's button: how many people visit, from where, which pages, which devices.
   Aggregates from Vercel Web Analytics only (cookieless, no visitor identified). */
/* eslint-disable @typescript-eslint/no-explicit-any */

const countryName = (code: string) => {
  try { return new Intl.DisplayNames(undefined, { type: "region" }).of(code) ?? code; } catch { return code; }
};

function Bars({ title, rows, label = (s: string) => s }: { title: string; rows: { label: string; visitors: number; pageviews: number }[]; label?: (s: string) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.visitors));
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium">{title}</p>
      {rows.length === 0 ? <p className="text-xs opacity-70">No visits yet.</p> : (
        <ul className="space-y-1">
          {rows.map((r) => (
            <li key={r.label} className="text-xs">
              <div className="flex justify-between gap-2"><span className="truncate">{label(r.label)}</span><span className="tabular-nums opacity-80">{r.visitors} · {r.pageviews} views</span></div>
              <div className="h-1.5 rounded bg-white/10"><div className="h-1.5 rounded bg-[#b9a3f2]" style={{ width: `${(r.visitors / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function FounderSiteAnalytics() {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState(7);
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!open) return;
    let live = true;
    fetch(`/api/admin/founder/analytics?days=${days}`, { cache: "no-store" })
      .then(async (r) => { const j = await r.json().catch(() => ({})); if (!live) return; if (r.ok) { setD(j); setErr(""); } else setErr(j.error ?? "Not available."); })
      .catch(() => { if (live) setErr("Not available."); });
    return () => { live = false; };
  }, [open, days]);
  return (
    <section className="rounded-2xl border border-white/10 p-4 space-y-3" data-testid="founder-site-analytics">
      <button type="button" className="rm-pill" onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid="founder-analytics-button">
        {open ? "Hide website analytics" : "Website analytics"}
      </button>
      {open && (
        <>
          <div className="flex gap-2 text-xs" role="group" aria-label="Period">
            {[1, 7, 30, 90].map((n) => (
              <button key={n} type="button" className="underline-offset-2" aria-pressed={days === n} style={{ textDecoration: days === n ? "underline" : "none" }} onClick={() => setDays(n)}>{n === 1 ? "24 hours" : `${n} days`}</button>
            ))}
          </div>
          {err && <p className="text-xs text-[#f2b8a1]" role="alert">{err}</p>}
          {d && !d.configured && (
            <p className="text-xs">
              Almost ready: add a Vercel access token as <code>VERCEL_ACCESS_TOKEN</code> in Vercel → interplanetary → Settings → Environment Variables (Production, Sensitive). Create it in Vercel → Account Settings → Tokens, scoped to your team, with an expiry. Never paste it in chat.
            </p>
          )}
          {d?.configured && (
            <>
              <p className="text-sm"><strong>{d.totals.visitors}</strong> visitors · <strong>{d.totals.pageviews}</strong> page views</p>
              <Bars title="By day" rows={d.byDay} />
              <Bars title="Countries" rows={d.countries} label={(c) => (/^[A-Z]{2}$/.test(c) ? `${countryName(c)} (${c})` : c)} />
              <Bars title="Where visitors came from" rows={d.referrers} />
              <Bars title="Pages" rows={d.pages} />
              <Bars title="Devices" rows={d.devices} />
              <p className="text-xs opacity-70">Counted by Vercel Web Analytics without cookies; no visitor is identified.</p>
            </>
          )}
        </>
      )}
    </section>
  );
}

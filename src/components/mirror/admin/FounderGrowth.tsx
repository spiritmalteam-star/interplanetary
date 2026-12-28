"use client";

import { useCallback, useEffect, useState } from "react";
import { FounderSiteAnalytics } from "./FounderSiteAnalytics";

/* VISITORS & SIGN-UPS (founder, 2026-12-26) — how many arrive, how many register, from where, and how busy the house is.
   Statistics only (2026-12-28): no names and no emails. Refreshed every minute while the page is open. */

interface Place { code: string; n: number }
interface Growth {
  generatedAt: string;
  countingSince: string | null;
  totalRegistered: number;
  days: { day: string; visitors: number; views: number; signups: number }[];
  countries: Place[];
  signupCountries: Place[];
  signupCountriesSince: string | null;
  ways: { way: string; n: number }[];
  load: { requests: number; failed: number; active: number; busiest: { hour: string; requests: number } | null } | null;
  latest: { way: string; confirmed: boolean; createdAt: string; requests: number; lastUsed: string | null }[];
}

const country = (code: string) => {
  if (code === "??") return "Unknown";
  try { return new Intl.DisplayNames(undefined, { type: "region" }).of(code) ?? code; } catch { return code; }
};
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const WAYS: Record<string, string> = { google: "Google", email: "Email", whop: "Whop" };
const way = (w: string) => WAYS[w] ?? w;

function Places({ title, rows, empty }: { title: string; rows: Place[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div>
      <h4 className="mb-1 text-[13px] font-medium">{title}</h4>
      {rows.length === 0 ? <p className="text-[12px] text-muted-foreground">{empty}</p> : (
        <ul className="space-y-1.5">
          {rows.map((r) => (
            <li key={r.code} className="text-[12px]">
              <div className="flex justify-between gap-2"><span>{country(r.code)}</span><span className="tabular-nums">{r.n}</span></div>
              <div className="mt-0.5 h-1.5 rounded bg-foreground/10"><div className="h-1.5 rounded bg-[#8f74e0]" style={{ width: `${(r.n / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function FounderGrowth() {
  const [days, setDays] = useState(7);
  const [d, setD] = useState<Growth | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/admin/founder/growth?days=${days}`, { cache: "no-store" });
      const j = (await r.json().catch(() => ({}))) as Growth & { error?: string };
      if (r.ok) { setD(j); setErr(""); } else setErr(j.error ?? "Not available.");
    } catch { setErr("Not available."); }
  }, [days]);
  useEffect(() => {
    void load();
    const id = window.setInterval(() => { if (!document.hidden) void load(); }, 60_000);
    return () => window.clearInterval(id);
  }, [load]);

  const today = d?.days.at(-1);
  const sum = (k: "visitors" | "signups") => d?.days.reduce((a, x) => a + x[k], 0) ?? 0;
  const max = Math.max(1, ...(d?.days.map((x) => Math.max(x.visitors, x.signups)) ?? []));
  const cards: [string, number][] = d ? [
    ["Visitors today", today?.visitors ?? 0], ["Sign-ups today", today?.signups ?? 0],
    [`Sign-ups, ${days} days`, sum("signups")], ["All registered accounts", d.totalRegistered],
  ] : [];

  return (
    <section className="space-y-4" data-testid="founder-growth">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[15px] font-semibold">Visitors and sign-ups</h3>
        <div className="flex gap-1" role="group" aria-label="Period">
          {[7, 30, 90].map((n) => (
            <button key={n} type="button" onClick={() => setDays(n)} aria-pressed={days === n} className={`rounded-full border px-3 py-1 text-[12px] ${days === n ? "border-foreground/40 bg-foreground/10" : "border-border/50"}`}>{n} days</button>
          ))}
        </div>
      </div>
      {err && <p role="alert" className="text-[13px]">{err}</p>}
      {!d && !err && <p className="text-[13px]">Reading the numbers…</p>}
      {d && (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {cards.map(([label, n]) => (
              <div key={label} className="rounded-xl border border-border/50 bg-card/40 p-3">
                <p className="text-[12px] text-muted-foreground">{label}</p>
                <p className="text-[20px] font-semibold tabular-nums">{n.toLocaleString()}</p>
              </div>
            ))}
          </div>
          <div>
            <h4 className="mb-1 text-[13px] font-medium">Day by day</h4>
            <ul className="max-h-80 space-y-1.5 overflow-y-auto">
              {[...d.days].reverse().map((x) => (
                <li key={x.day} className="text-[12px]">
                  <div className="flex justify-between gap-2 tabular-nums"><span>{x.day}</span><span>{x.visitors} visitors · {x.signups} sign-ups</span></div>
                  <div className="mt-0.5 h-1.5 rounded bg-foreground/10"><div className="h-1.5 rounded bg-[#8f74e0]" style={{ width: `${(x.visitors / max) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Places title="Visitors by country" rows={d.countries} empty="No visits counted yet." />
            <Places title="Sign-ups by country" rows={d.signupCountries} empty="Counting starts with the next sign-up." />
          </div>
          {d.signupCountriesSince && <p className="text-[12px] text-muted-foreground">Sign-up countries are counted since {d.signupCountriesSince}; earlier accounts have no country.</p>}
          {d.ways.length > 0 && <p className="text-[12px]">How they signed up: {d.ways.map((w) => `${way(w.way)} ${w.n}`).join(" · ")}</p>}
          <div data-testid="founder-load">
            <h4 className="mb-1 text-[13px] font-medium">How busy the house is, {days} days</h4>
            {!d.load ? <p className="text-[12px]">Not available.</p> : (
              <ul className="space-y-0.5 text-[12px] tabular-nums">
                <li>{d.load.requests.toLocaleString()} requests from {d.load.active.toLocaleString()} accounts, guests included</li>
                <li>{d.load.failed.toLocaleString()} did not get an answer{d.load.requests > 0 ? ` (${((d.load.failed / d.load.requests) * 100).toFixed(1)}%)` : ""}</li>
                {d.load.busiest && <li>Busiest hour: {when(d.load.busiest.hour)}, {d.load.busiest.requests.toLocaleString()} requests</li>}
              </ul>
            )}
          </div>
          <div>
            <h4 className="mb-1 text-[13px] font-medium">Newest sign-ups</h4>
            {d.latest.length === 0 ? <p className="text-[12px]">No sign-ups yet.</p> : (
              <ul className="max-h-96 divide-y divide-border/40 overflow-y-auto">
                {d.latest.map((u, i) => (
                  <li key={`${u.createdAt}-${i}`} className="flex justify-between gap-3 py-2 text-[12.5px]">
                    <span className="tabular-nums">{when(u.createdAt)}</span>
                    <span className="text-muted-foreground">{way(u.way)}{u.confirmed ? "" : " · email not confirmed"}</span>
                    <span className="shrink-0 tabular-nums">{u.requests} requests</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="text-[12px] text-muted-foreground">
            {d.countingSince ? `Visitors are counted since ${d.countingSince}; earlier days show 0.` : "Visitor counting starts with the next visit."} A visitor is counted once a day, without cookies. Your own visits as founder are left out. Updated {when(d.generatedAt)}.
          </p>
        </>
      )}
      <FounderSiteAnalytics />
    </section>
  );
}

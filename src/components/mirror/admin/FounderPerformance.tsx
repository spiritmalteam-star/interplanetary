"use client";

import { useEffect, useState } from "react";

/* REAL-DEVICE PERFORMANCE — from anonymous beacons (numbers only). A "freeze
   signature" is a session whose heartbeat stopped while the tab was visible. */
interface Cls {
  deviceClass: string; sessionsEnded: number; abnormalForeground: number; abnormalBackground: number; sampleSize: number;
  longTaskWorstMs: { p50: number | null; p95: number | null }; eventLoopLagMaxMs: { p95: number | null };
  memoryMb: { p50: number | null; p95: number | null }; lcpMs: { p75: number | null }; inpMs: { p75: number | null };
  jsErrors: number; streams: { started: number; interrupted: number };
}
interface Sig { at: string; deviceClass: string; route: string | null; sessionMs: number | null; memoryMb: number | null; longTaskWorstMs: number | null; lagMaxMs: number | null }
interface Data { status: "measured" | "unavailable"; note: string; recordingSince: string | null; rangeDays: number; byClass: Cls[]; freezeSignatures: Sig[] }
const f = (v: number | null, unit = "") => (v === null ? "n/a" : `${v.toLocaleString()}${unit}`);

export function FounderPerformance() {
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let live = true;
    fetch("/api/admin/founder/performance?days=7", { cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Data>; })
      .then((j) => live && setD(j)).catch(() => live && setErr(true));
    return () => { live = false; };
  }, []);
  if (err) return <p className="p-3 text-[12px] text-muted-foreground">Performance data is unavailable right now.</p>;
  if (!d) return <p className="p-3 text-[12px] text-muted-foreground">Reading real-device sessions…</p>;
  return (
    <section className="space-y-2" data-testid="founder-performance">
      <h3 className="text-[13px] font-semibold">Real-device performance · last {d.rangeDays} d</h3>
      <p className="text-[10.5px] text-muted-foreground">{d.note}{d.recordingSince ? ` Recording since ${new Date(d.recordingSince).toLocaleDateString()}.` : ""} Numbers only; no conversation content is ever sent.</p>
      {d.byClass.map((c) => (
        <div key={c.deviceClass} className="rounded-xl border border-border/50 bg-card/40 p-3 text-[11px] tabular-nums">
          <p className="font-medium">{c.deviceClass} · {c.sessionsEnded} ended · <span className={c.abnormalForeground ? "text-red-500" : ""}>{c.abnormalForeground} freeze-signature</span> · {c.abnormalBackground} background-ended</p>
          <p className="text-muted-foreground">longest task p50 {f(c.longTaskWorstMs.p50, " ms")} / p95 {f(c.longTaskWorstMs.p95, " ms")} · loop lag p95 {f(c.eventLoopLagMaxMs.p95, " ms")} · heap p50 {f(c.memoryMb.p50, " MB")} / p95 {f(c.memoryMb.p95, " MB")}</p>
          <p className="text-muted-foreground">LCP p75 {f(c.lcpMs.p75, " ms")} · INP p75 {f(c.inpMs.p75, " ms")} · JS errors {c.jsErrors} · streams {c.streams.started} ({c.streams.interrupted} interrupted)</p>
        </div>
      ))}
      {d.freezeSignatures.length > 0 && (
        <div className="space-y-1">
          <p className="text-[11.5px] font-medium">Latest freeze signatures</p>
          {d.freezeSignatures.map((s, i) => (
            <p key={i} className="rounded-lg border border-border/40 px-2.5 py-1.5 text-[10.5px] text-muted-foreground">{new Date(s.at).toLocaleString()} · {s.deviceClass} · /{s.route ?? "?"} · session {f(s.sessionMs === null ? null : Math.round(s.sessionMs / 1000), " s")} · heap {f(s.memoryMb, " MB")} · worst task {f(s.longTaskWorstMs, " ms")} · lag {f(s.lagMaxMs, " ms")}</p>
          ))}
        </div>
      )}
    </section>
  );
}

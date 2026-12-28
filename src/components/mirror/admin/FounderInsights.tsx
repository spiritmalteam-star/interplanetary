"use client";

import { useEffect, useState } from "react";
import type { Feature, Finding, Leave, Members, Screen } from "@/lib/server/insights-core";

/* WHAT TO IMPROVE (founder, 2026-12-28) — the findings first, the numbers they rest on below. Totals only. */

interface Data { generatedAt: string; min: number; leavingSince: string | null; leaves: Leave[]; screens: Screen[]; features: Feature[]; members: Members; findings: Finding[] }

const STEPS: Record<string, string> = {
  looked: "Looked, tried nothing", door: "Reached the sign-in room and stopped", joined: "Signed in, then left",
  waiting: "Left while waiting for an answer", answered: "Left after getting an answer", refused: "Left after something failed",
};
const FEATURES: Record<string, string> = {
  transmission: "Main Mirror", mirror_scope: "Scope Mirrors", mirror_os: "Mirror tools", tts: "Voice", dream_book: "Book", illustrate: "Illustrations",
  visualize: "Images", orb_cables: "Orb suggestions", orb_branches: "Branches", light_codes: "Light codes", codex_chat: "Codex chat",
  particlex: "ParticleX", artx: "ArtX", evolve_med: "Evolve Med", akashic: "Akashic", suggestion_bud: "Suggested questions",
};
const s = (ms: number | null) => (ms === null ? "n/a" : `${(ms / 1000).toFixed(1)} s`);
const name = (f: string) => FEATURES[f] ?? f;

export function FounderInsights() {
  const [days, setDays] = useState(30);
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let live = true;
    fetch(`/api/admin/founder/insights?days=${days}`, { cache: "no-store" })
      .then(async (r) => { const j = await r.json().catch(() => ({})); if (!live) return; if (r.ok) { setD(j as Data); setErr(""); } else setErr((j as { error?: string }).error ?? "Not available."); })
      .catch(() => { if (live) setErr("Not available."); });
    return () => { live = false; };
  }, [days]);
  const left = d?.leaves.reduce((a, l) => a + l.n, 0) ?? 0;
  return (
    <section className="space-y-5" data-testid="founder-insights">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[15px] font-semibold">What to improve</h3>
        <div className="flex gap-1" role="group" aria-label="Period">
          {[7, 30].map((n) => (
            <button key={n} type="button" onClick={() => setDays(n)} aria-pressed={days === n} className={`rounded-full border px-3 py-1 text-[12px] ${days === n ? "border-foreground/40 bg-foreground/10" : "border-border/50"}`}>{n} days</button>
          ))}
        </div>
      </div>
      {err && <p role="alert" className="text-[13px]">{err}</p>}
      {!d && !err && <p className="text-[13px]">Reading the numbers…</p>}
      {d && (
        <>
          {d.findings.length === 0 ? <p className="text-[13px]">Nothing stands out yet.</p> : (
            <ul className="space-y-2">
              {d.findings.map((f) => (
                <li key={f.text} className="rounded-xl border border-border/50 bg-card/40 p-3 text-[13px]">
                  <p className="font-medium">{f.level === "fix" ? "Fix" : "Watch"} · {f.area}: {f.text.replace(/^([a-z_]+):/, (_, k: string) => `${name(k)}:`)}</p>
                  <p className="text-muted-foreground">{f.todo}</p>
                </li>
              ))}
            </ul>
          )}
          <div>
            <h4 className="mb-1 text-[13px] font-medium">The last thing people did before leaving</h4>
            {left === 0 ? <p className="text-[12px] text-muted-foreground">Counting starts with the next visit.</p> : (
              <ul className="space-y-1.5">
                {d.leaves.map((l) => (
                  <li key={l.step} className="text-[12px]">
                    <div className="flex justify-between gap-2"><span>{STEPS[l.step] ?? l.step}</span><span className="tabular-nums">{l.n} · {Math.round((l.n / left) * 100)}%</span></div>
                    <div className="mt-0.5 h-1.5 rounded bg-foreground/10"><div className="h-1.5 rounded bg-[#8f74e0]" style={{ width: `${(l.n / left) * 100}%` }} /></div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h4 className="mb-1 text-[13px] font-medium">New accounts</h4>
            <p className="text-[12px] tabular-nums">{d.members.joined} joined · {d.members.confirmed} confirmed · {d.members.asked} used the Mirror · {d.members.returned} came back on another day</p>
          </div>
          <div>
            <h4 className="mb-1 text-[13px] font-medium">Speed on real devices</h4>
            <ul className="space-y-1 text-[12px] tabular-nums">
              {d.screens.map((x) => (
                <li key={x.device}>{x.device === "mobile" ? "Phones" : "Computers"}: {x.sessions} sessions · appears in {s(x.lcp)} · tap answers in {x.inp === null ? "n/a" : `${Math.round(x.inp)} ms`} · {x.short} left within 10 s · {x.stopped} stopped suddenly</li>
              ))}
            </ul>
          </div>
          <div className="overflow-x-auto">
            <h4 className="mb-1 text-[13px] font-medium">Features</h4>
            <table className="w-full text-left text-[12px] tabular-nums">
              <thead><tr className="text-muted-foreground"><th className="pr-3 font-normal">Feature</th><th className="pr-3 font-normal">Used</th><th className="pr-3 font-normal">Failed</th><th className="pr-3 font-normal">Usual</th><th className="font-normal">Slowest 5%</th></tr></thead>
              <tbody>{d.features.map((f) => <tr key={f.name}><td className="pr-3">{name(f.name)}</td><td className="pr-3">{f.n}</td><td className="pr-3">{f.failed}</td><td className="pr-3">{s(f.p50)}</td><td>{s(f.p95)}</td></tr>)}</tbody>
            </table>
          </div>
          <p className="text-[12px] text-muted-foreground">
            Advice appears only from {d.min} cases up. Speed and features include your own use and tests; leaving does not include you when signed in as founder.{d.leavingSince ? ` Leaving is counted since ${d.leavingSince}.` : ""} A phone that closes the page in the background is counted at its next visit, or not at all.
          </p>
        </>
      )}
    </section>
  );
}

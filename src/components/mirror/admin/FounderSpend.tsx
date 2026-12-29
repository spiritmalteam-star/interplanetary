"use client";

/* WHAT WE PAY — the founder's daily spending limit and the providers' ledger. Reported, estimated, unknown and billed amounts stay apart. */

import { useCallback, useEffect, useState } from "react";

type Kind = "text" | "image" | "music" | "asr" | "tts" | "live";
type Mode = "off" | "watch" | "enforce";
interface Sum { key: string; calls: number; reported: number; estimate: number; assumed: number; running: number; total: number }
interface Data {
  policy: { mode: Mode; kinds: Record<Kind, number | null>; external: number | null };
  dailyUsd: number;
  today: { day: string; committed: number; held: number; external: number; refused: number; kinds: Record<Kind, number> };
  by: Record<"provider" | "model" | "category" | "kind" | "channel", Sum[]>;
  people: { people: number; average: number; most: number };
  bills: { id: string; provider: string; from: string; to: string; bill: number; counted: number }[];
}

const KINDS: [Kind, string][] = [["text", "Text"], ["image", "Images"], ["music", "Music"], ["tts", "Reading aloud"], ["live", "Live voice"], ["asr", "Speech to text"]];
const MODES: [Mode, string, string][] = [
  ["off", "Off", "Nothing is recorded or stopped."],
  ["watch", "Watch", "Every call is recorded. Nothing is stopped."],
  ["enforce", "Enforce", "Calls that would pass the limit are stopped. Free models still answer."],
];
const usd = (micro: number) => { const v = micro / 1e6; return v === 0 ? "$0" : v < 0.01 ? `$${v.toFixed(4)}` : `$${v.toFixed(2)}`; };
const title = (s: string) => (s === "asr" ? "speech to text" : s === "tts" ? "reading aloud" : s.replace(/_/g, " "));

function Table({ name, rows }: { name: string; rows: Sum[] }) {
  if (!rows.length) return null;
  return (
    <div className="fp-table fp-table--wide" role="table" aria-label={name}>
      <div className="fp-row fp-row--head" role="row"><span>{name}</span><span>Calls</span><span>Provider&apos;s count</span><span>Our estimate</span><span>Total</span></div>
      {rows.map((r) => (
        <div key={r.key} className="fp-row" role="row">
          <span>{title(r.key)}</span>
          <span>{r.calls}</span>
          <span>{usd(r.reported)}</span>
          <span>{usd(r.estimate)}{r.assumed > 0 && <small> + {usd(r.assumed)} unknown</small>}</span>
          <span>{usd(r.total)}{r.running > 0 && <small> ({usd(r.running)} held)</small>}</span>
        </div>
      ))}
    </div>
  );
}

export function FounderSpend() {
  const [data, setData] = useState<Data | null>(null);
  const [days, setDays] = useState(1);
  const [draft, setDraft] = useState<{ mode: Mode; daily: string; kinds: Record<Kind, string>; external: string } | null>(null);
  const [note, setNote] = useState("");
  const [bill, setBill] = useState({ provider: "gemini", from: "", to: "", usd: "" });

  const load = useCallback(async (n: number) => {
    const r = await fetch(`/api/admin/founder/spend?days=${n}`, { cache: "no-store" }).catch(() => null);
    if (!r?.ok) return setNote("The spending could not be read just now.");
    const d = (await r.json()) as Data;
    setData(d);
    const s = (v: number | null) => (v === null ? "" : String(v));
    setDraft((cur) => cur ?? { mode: d.policy.mode, daily: String(d.dailyUsd), external: s(d.policy.external), kinds: Object.fromEntries(KINDS.map(([k]) => [k, s(d.policy.kinds[k])])) as Record<Kind, string> });
  }, []);
  useEffect(() => { const t = setTimeout(() => void load(days), 0); return () => clearTimeout(t); }, [days, load]);

  const save = async () => {
    if (!draft) return;
    const num = (v: string) => (v.trim() === "" || !Number.isFinite(Number(v)) ? null : Number(v));
    const daily = num(draft.daily);
    if (daily === null) return setNote("Write the daily limit in dollars.");
    const r = await fetch("/api/admin/founder/spend", {
      method: "PUT", headers: { "content-type": "application/json" },
      body: JSON.stringify({ dailyUsd: daily, policy: { mode: draft.mode, external: num(draft.external), kinds: Object.fromEntries(KINDS.map(([k]) => [k, num(draft.kinds[k])])) } }),
    }).catch(() => null);
    setNote(r?.ok ? "Saved. It holds everywhere within 15 seconds." : "Not saved. Try again.");
    if (r?.ok) void load(days);
  };
  const addBill = async () => {
    const r = await fetch("/api/admin/founder/spend", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...bill, usd: bill.usd.trim() === "" ? null : Number(bill.usd) }) }).catch(() => null);
    setNote(r?.ok ? "Bill saved." : "A provider, two dates and the amount are needed.");
    if (r?.ok) { setBill({ ...bill, usd: "" }); void load(days); }
  };

  if (!data || !draft) return <section className="ph-card"><h2 className="ph-card__title">What we pay</h2><p className="ph-muted">{note || "Reading…"}</p></section>;
  const limit = data.dailyUsd * 1e6;
  return (
    <section className="ph-card" data-testid="founder-spend">
      <h2 className="ph-card__title">What we pay</h2>
      <div className="ph-grid">
        <div className="ph-stat" data-accent><span className="ph-stat__label">Today, of {usd(limit)}</span><span className="ph-stat__value">{usd(data.today.committed)}</span></div>
        <div className="ph-stat"><span className="ph-stat__label">Held for calls still running</span><span className="ph-stat__value">{usd(data.today.held)}</span></div>
        <div className="ph-stat"><span className="ph-stat__label">Calls stopped today</span><span className="ph-stat__value">{data.today.refused}</span></div>
        <div className="ph-stat"><span className="ph-stat__label">Average a person</span><span className="ph-stat__value">{usd(data.people.average)}</span></div>
      </div>

      <div className="ph-seg" role="radiogroup" aria-label="Spending limit">
        {MODES.map(([m, label]) => <button key={m} type="button" role="radio" aria-checked={draft.mode === m} aria-selected={draft.mode === m} className="ph-seg__btn" onClick={() => setDraft({ ...draft, mode: m })} data-testid={`spend-${m}`}>{label}</button>)}
      </div>
      <p className="ph-muted">{MODES.find(([m]) => m === draft.mode)?.[2]} It counts your own use too.</p>
      <div className="fp-table" role="group" aria-label="Limits in dollars a day">
        <label className="fp-row"><span><strong>Everything</strong><small>dollars a day</small></span><input inputMode="decimal" value={draft.daily} onChange={(e) => setDraft({ ...draft, daily: e.target.value })} data-testid="spend-daily" /></label>
        {KINDS.map(([k, label]) => <label key={k} className="fp-row"><span>{label}<small>empty = only the total</small></span><input inputMode="decimal" value={draft.kinds[k]} onChange={(e) => setDraft({ ...draft, kinds: { ...draft.kinds, [k]: e.target.value } })} /></label>)}
        <label className="fp-row"><span>API and MCP<small>empty = only the total</small></span><input inputMode="decimal" value={draft.external} onChange={(e) => setDraft({ ...draft, external: e.target.value })} /></label>
      </div>
      <button type="button" className="ph-mini" onClick={() => void save()} data-testid="spend-save">Save the limits</button>
      {note && <p className="ph-note" role="status">{note}</p>}

      <div className="ph-seg" role="tablist" aria-label="Window">
        {[1, 7, 30].map((n) => <button key={n} type="button" role="tab" aria-selected={days === n} className="ph-seg__btn" onClick={() => setDays(n)}>{n === 1 ? "Today" : `${n} days`}</button>)}
      </div>
      {data.by.provider.length === 0 && <p className="ph-muted">Nothing recorded in these days. Recording starts with Watch or Enforce.</p>}
      <Table name="Provider" rows={data.by.provider} />
      <Table name="Category" rows={data.by.category} />
      <Table name="Kind" rows={data.by.kind} />
      <Table name="Model" rows={data.by.model} />
      <Table name="Where" rows={data.by.channel} />
      <p className="ps-fine">All amounts are the providers&apos; list prices. &quot;Unknown&quot; means nobody can say how the call ended, so its whole hold is counted.</p>

      <h3 className="ph-card__title">Bills (the only confirmed cost)</h3>
      <div className="fp-row">
        <select value={bill.provider} onChange={(e) => setBill({ ...bill, provider: e.target.value })} aria-label="Provider"><option value="gemini">Google</option><option value="zai">Z.ai</option><option value="openai">OpenAI</option><option value="modal">Modal</option></select>
        <input type="date" value={bill.from} onChange={(e) => setBill({ ...bill, from: e.target.value })} aria-label="First day" />
        <input type="date" value={bill.to} onChange={(e) => setBill({ ...bill, to: e.target.value })} aria-label="Last day" />
        <input inputMode="decimal" placeholder="$" value={bill.usd} onChange={(e) => setBill({ ...bill, usd: e.target.value })} aria-label="Amount in dollars" />
        <button type="button" className="ph-mini" onClick={() => void addBill()}>Add</button>
      </div>
      {data.bills.map((b) => <p key={b.id} className="ph-muted">{b.provider}, {b.from} to {b.to}: billed {usd(b.bill)}, counted here {usd(b.counted)}</p>)}
    </section>
  );
}

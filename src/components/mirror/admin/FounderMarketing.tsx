"use client";

/* FOUNDER → MARKETING (founder, 2026-12-17) — the private growth workspace.
   The emergency pause and the autonomy level · the three platform connections and what each still needs · what the campaigns
   brought (visits, sign-ups, buyers, revenue — measured on reflectme.space only) · the 30-day calendar with every script to
   read, edit, approve or send back · campaign links · the €0 resource registry · the activity log. */

import { useCallback, useEffect, useMemo, useState } from "react";
import { campaignLink, type ContentItem, type ItemStatus, type Platform as ItemPlatform, type Resource } from "@/lib/marketing/starter";

type Conn = { status: "not_connected" | "connected" | "error"; account?: string; note?: string };
interface Data {
  items: ContentItem[];
  settings: { paused: boolean; level: 1 | 2 | 3; connections: Record<"tiktok" | "instagram" | "youtube", Conn> };
  log: { at: string; who: string; what: string }[];
  results: { rows: { campaign: string; source: string; visits: number; accounts: number; buyers: number; revenueMinor: number; currency: string }[]; since: string };
  resources: Resource[];
  series: readonly { key: string; name: string; about: string }[];
  mix: Record<string, number>;
}

const STATUS_COLOR: Record<ItemStatus, string> = {
  idea: "bg-white/10 text-white/70",
  draft: "bg-sky-400/20 text-sky-200",
  approved: "bg-emerald-400/25 text-emerald-200",
  rejected: "bg-rose-400/20 text-rose-200",
  produced: "bg-violet-400/25 text-violet-200",
  scheduled: "bg-amber-400/25 text-amber-100",
  published: "bg-emerald-500/40 text-white",
};
const LEVELS: { n: 1 | 2 | 3; name: string; about: string }[] = [
  { n: 1, name: "Prepare", about: "Ideas and scripts are prepared for your review. Nothing is published." },
  { n: 2, name: "Publish approved", about: "Only items you approve are published, once a platform is connected." },
  { n: 3, name: "Routine", about: "Routine items are produced and published within these rules. Sensitive things still wait for you." },
];
const STEPS: Record<"tiktok" | "instagram" | "youtube", string[]> = {
  tiktok: [
    "Create a free app at developers.tiktok.com with the Content Posting API.",
    "Until TikTok audits the app, posts can only be private (visible to you). Apply for the audit after a first test.",
    "Until then: post by hand from the TikTok app using the approved script and video.",
  ],
  instagram: [
    "Switch the ReflectMe Instagram to a professional (Creator or Business) account.",
    "Create a free Meta developer app with Instagram API (Instagram Login). For your own account no app review is needed.",
    "Until connected: post Reels by hand from the Instagram app.",
  ],
  youtube: [
    "Create a free Google Cloud project and enable the YouTube Data API.",
    "Uploads from an unverified project stay private until YouTube's audit; apply with the audit form.",
    "Until then: upload Shorts by hand in YouTube Studio (they can be scheduled there for free).",
  ],
};

const money = (minor: number, cur: string) => {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: cur || "EUR" }).format(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(2)} ${cur}`;
  }
};

export function FounderMarketing() {
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | ItemStatus>("all");
  const [lang, setLang] = useState<"all" | "en" | "sq">("all");
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [idea, setIdea] = useState({ title: "", day: 1, lang: "en" as "en" | "sq" });

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/admin/founder/marketing?days=${days}`, { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      setD((await r.json()) as Data);
      setErr("");
    } catch {
      setErr("The marketing workspace could not be read just now.");
    }
  }, [days]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads from the server; state is set after the fetch resolves
    void load();
  }, [load]);

  const post = async (body: unknown) => {
    setBusy(true);
    try {
      const r = await fetch("/api/admin/founder/marketing", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) setErr("That change was not saved.");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const byDay = useMemo(() => {
    const m = new Map<number, ContentItem[]>();
    for (const it of d?.items ?? []) {
      if (filter !== "all" && it.status !== filter) continue;
      if (lang !== "all" && it.lang !== lang) continue;
      m.set(it.day, [...(m.get(it.day) ?? []), it]);
    }
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [d, filter, lang]);

  if (err && !d) return <p className="p-3 text-[13px] text-rose-200">{err}</p>;
  if (!d) return <p className="p-3 text-[13px] text-white/60">Reading the marketing workspace…</p>;

  const counts = d.items.reduce<Record<string, number>>((a, x) => ((a[x.status] = (a[x.status] ?? 0) + 1), a), {});
  const item = d.items.find((x) => x.id === open) ?? null;
  const totals = d.results.rows.reduce((a, r) => ({ v: a.v + r.visits, a: a.a + r.accounts, b: a.b + r.buyers, m: a.m + r.revenueMinor }), { v: 0, a: 0, b: 0, m: 0 });

  return (
    <div className="space-y-5 text-[13.5px] text-white/90" data-testid="founder-marketing">
      {/* ---------- control: pause + autonomy ---------- */}
      <section className="rounded-2xl border border-white/10 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-semibold">Growth engine</h3>
            <p className="text-white/65">
              {d.settings.paused ? "PAUSED — nothing is prepared or published." : `Running at level ${d.settings.level}: ${LEVELS[d.settings.level - 1].name}.`} Extra budget: €0.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void post({ action: "settings", settings: { paused: !d.settings.paused } })}
            className={`h-11 rounded-full px-5 font-semibold ${d.settings.paused ? "bg-emerald-500/80 text-white" : "bg-rose-600/85 text-white"}`}
            data-testid="mkt-pause"
          >
            {d.settings.paused ? "Resume" : "Emergency pause"}
          </button>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Autonomy level">
          {LEVELS.map((l) => (
            <button
              key={l.n}
              type="button"
              role="radio"
              aria-checked={d.settings.level === l.n}
              disabled={busy}
              onClick={() => void post({ action: "settings", settings: { level: l.n } })}
              className={`rounded-xl border p-3 text-left ${d.settings.level === l.n ? "border-violet-300 bg-violet-400/15" : "border-white/10"}`}
            >
              <b>Level {l.n} · {l.name}</b>
              <span className="mt-1 block text-[12px] text-white/65">{l.about}</span>
            </button>
          ))}
        </div>
      </section>

      {/* ---------- connections ---------- */}
      <section className="rounded-2xl border border-white/10 p-4">
        <h3 className="text-[15px] font-semibold">Platforms</h3>
        <p className="text-[12px] text-white/60">Only you can connect accounts (secure sign-in on each platform — never a password here). Until then, approved items are posted by hand.</p>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {(["tiktok", "instagram", "youtube"] as const).map((p) => {
            const c = d.settings.connections[p];
            return (
              <div key={p} className="rounded-xl border border-white/10 p-3" data-testid={`mkt-conn-${p}`}>
                <div className="flex items-center justify-between">
                  <b className="capitalize">{p === "youtube" ? "YouTube" : p === "tiktok" ? "TikTok" : "Instagram"}</b>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] ${c.status === "connected" ? "bg-emerald-400/25 text-emerald-100" : "bg-white/10 text-white/70"}`}>
                    {c.status === "connected" ? `Connected${c.account ? ` · ${c.account}` : ""}` : "Not connected"}
                  </span>
                </div>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-[12px] text-white/70">
                  {STEPS[p].map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </div>
            );
          })}
        </div>
      </section>

      {/* ---------- results ---------- */}
      <section className="rounded-2xl border border-white/10 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[15px] font-semibold">What the campaigns brought</h3>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-9 rounded-lg border border-white/15 bg-black/30 px-2" aria-label="Period">
            {[7, 30, 90].map((n) => (
              <option key={n} value={n}>Last {n} days</option>
            ))}
          </select>
        </div>
        <p className="text-[12px] text-white/60">Measured on reflectme.space from campaign links (no cookies, no personal data). Views, likes and watch time come from each platform once connected.</p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[["Visits", String(totals.v)], ["Sign-ups", String(totals.a)], ["Buyers", String(totals.b)], ["Revenue", money(totals.m, d.results.rows[0]?.currency ?? "EUR")]].map(([k, v]) => (
            <div key={k} className="rounded-xl border border-white/10 p-2.5">
              <div className="text-[11px] uppercase tracking-wider text-white/55">{k}</div>
              <div className="text-[18px] font-semibold tabular-nums">{v}</div>
            </div>
          ))}
        </div>
        {d.results.rows.length > 0 ? (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-[12.5px]">
              <thead className="text-white/55">
                <tr><th className="py-1">Campaign</th><th>Source</th><th className="text-right">Visits</th><th className="text-right">Sign-ups</th><th className="text-right">Buyers</th><th className="text-right">Revenue</th></tr>
              </thead>
              <tbody>
                {d.results.rows.map((r) => (
                  <tr key={r.campaign} className="border-t border-white/5">
                    <td className="py-1">{r.campaign}</td><td>{r.source}</td><td className="text-right tabular-nums">{r.visits}</td><td className="text-right tabular-nums">{r.accounts}</td><td className="text-right tabular-nums">{r.buyers}</td><td className="text-right tabular-nums">{money(r.revenueMinor, r.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-2 text-[12.5px] text-white/60">No campaign visits yet — they appear here once the first video with its link is live.</p>
        )}
      </section>

      {/* ---------- calendar & scripts ---------- */}
      <section className="rounded-2xl border border-white/10 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[15px] font-semibold">30-day calendar</h3>
          <div className="flex flex-wrap gap-2">
            <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className="h-9 rounded-lg border border-white/15 bg-black/30 px-2" aria-label="Status">
              <option value="all">All ({d.items.length})</option>
              {(Object.keys(STATUS_COLOR) as ItemStatus[]).map((s) => (
                <option key={s} value={s}>{s} ({counts[s] ?? 0})</option>
              ))}
            </select>
            <select value={lang} onChange={(e) => setLang(e.target.value as typeof lang)} className="h-9 rounded-lg border border-white/15 bg-black/30 px-2" aria-label="Language">
              <option value="all">EN + SQ</option>
              <option value="en">English</option>
              <option value="sq">Shqip</option>
            </select>
          </div>
        </div>
        <p className="text-[12px] text-white/60">Mix to start with: {Object.entries(d.mix).map(([k, v]) => `${v}% ${k}`).join(" · ")}. Open any item to read, change or approve it.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {byDay.map(([day, list]) => (
            <div key={day} className="rounded-xl border border-white/10 p-2.5">
              <div className="mb-1 text-[11px] uppercase tracking-wider text-white/55">Day {day}</div>
              <ul className="space-y-1">
                {list.map((it) => (
                  <li key={it.id}>
                    <button type="button" onClick={() => setOpen(open === it.id ? null : it.id)} className="flex w-full items-start gap-2 rounded-lg p-1.5 text-left hover:bg-white/5" data-testid={`mkt-item-${it.id}`}>
                      <span className={`mt-0.5 shrink-0 rounded-full px-1.5 py-0.5 text-[10px] ${STATUS_COLOR[it.status]}`}>{it.status}</span>
                      <span className="min-w-0">
                        <span className="block truncate">{it.lang === "sq" ? "🇦🇱 " : ""}{it.title}</span>
                        <span className="block truncate text-[11px] text-white/50">{it.series} · {it.fragment} · {it.seconds}s</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {item && <ItemPanel key={item.id} item={item} busy={busy} onSave={(patch) => void post({ action: "item", id: item.id, patch })} onClose={() => setOpen(null)} />}
        <form
          className="mt-3 flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (idea.title.trim()) void post({ action: "idea", ...idea }).then(() => setIdea({ ...idea, title: "" }));
          }}
        >
          <label className="min-w-[200px] flex-1 text-[12px] text-white/65">New idea
            <input value={idea.title} onChange={(e) => setIdea({ ...idea, title: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-black/30 px-2 text-[14px]" placeholder="A question, a demo, a story…" />
          </label>
          <label className="text-[12px] text-white/65">Day
            <input type="number" min={1} max={366} value={idea.day} onChange={(e) => setIdea({ ...idea, day: Number(e.target.value) || 1 })} className="mt-1 h-10 w-20 rounded-lg border border-white/15 bg-black/30 px-2" />
          </label>
          <select value={idea.lang} onChange={(e) => setIdea({ ...idea, lang: e.target.value as "en" | "sq" })} className="h-10 rounded-lg border border-white/15 bg-black/30 px-2" aria-label="Idea language">
            <option value="en">EN</option>
            <option value="sq">SQ</option>
          </select>
          <button type="submit" disabled={busy || !idea.title.trim()} className="h-10 rounded-full border border-white/20 px-4">Add idea</button>
        </form>
      </section>

      {/* ---------- series ---------- */}
      <section className="rounded-2xl border border-white/10 p-4">
        <h3 className="text-[15px] font-semibold">Series</h3>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {d.series.map((s) => (
            <li key={s.key} className="rounded-lg border border-white/10 p-2"><b>{s.name}</b><span className="block text-[12px] text-white/60">{s.about}</span></li>
          ))}
        </ul>
      </section>

      {/* ---------- resources ---------- */}
      <section className="rounded-2xl border border-white/10 p-4">
        <h3 className="text-[15px] font-semibold">Resources · €0 extra</h3>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[12.5px]">
            <thead className="text-white/55"><tr><th className="py-1">Tool</th><th>Used for</th><th>Cost</th><th>Limit</th><th>Status</th></tr></thead>
            <tbody>
              {d.resources.map((r) => (
                <tr key={r.key} className="border-t border-white/5 align-top">
                  <td className="py-1 pr-2"><b>{r.name}</b>{r.note && <span className="block text-[11px] text-white/50">{r.note}</span>}</td>
                  <td className="pr-2">{r.use}</td><td className="pr-2">{r.cost}</td><td className="pr-2">{r.limit}</td>
                  <td>{r.status === "ready" ? "Ready" : r.status === "needs_founder" ? "Needs you" : "Off"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ---------- log ---------- */}
      <section className="rounded-2xl border border-white/10 p-4">
        <h3 className="text-[15px] font-semibold">Activity</h3>
        {d.log.length === 0 ? (
          <p className="text-[12.5px] text-white/60">Nothing yet.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-[12.5px]">
            {d.log.map((l, i) => (
              <li key={i} className="text-white/75"><span className="text-white/45">{new Date(l.at).toLocaleString()}</span> · {l.what}</li>
            ))}
          </ul>
        )}
      </section>
      {err && <p className="text-[12.5px] text-rose-200" role="alert">{err}</p>}
    </div>
  );
}

function ItemPanel({ item, busy, onSave, onClose }: { item: ContentItem; busy: boolean; onSave: (patch: Record<string, unknown>) => void; onClose: () => void }) {
  const [f, setF] = useState({ title: item.title, hook: item.hook, caption: item.caption, cta: item.cta, note: item.note ?? "" });
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (k: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(k);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      /* the text stays visible to copy by hand */
    }
  };
  const area = "mt-1 w-full rounded-lg border border-white/15 bg-black/30 p-2 text-[14px]";
  const fullCaption = `${f.caption}\n\n${item.hashtags.join(" ")}`.trim();
  return (
    <div className="mt-3 rounded-2xl border border-violet-300/40 bg-violet-400/5 p-4" data-testid="mkt-item-panel">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-white/55">Day {item.day} · {item.lang.toUpperCase()} · {item.series} · {item.fragment} · {item.pillar} · {item.seconds}s · {item.platforms.join(", ")}</p>
          <h4 className="text-[16px] font-semibold">{item.title}</h4>
        </div>
        <button type="button" onClick={onClose} className="h-9 rounded-full border border-white/20 px-3">Close</button>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className="space-y-2">
          <label className="block text-[12px] text-white/65">Title<input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={area} /></label>
          <label className="block text-[12px] text-white/65">Hook (first 3 seconds)<textarea rows={2} value={f.hook} onChange={(e) => setF({ ...f, hook: e.target.value })} className={area} /></label>
          <label className="block text-[12px] text-white/65">Caption<textarea rows={3} value={f.caption} onChange={(e) => setF({ ...f, caption: e.target.value })} className={area} /></label>
          <label className="block text-[12px] text-white/65">Invitation<input value={f.cta} onChange={(e) => setF({ ...f, cta: e.target.value })} className={area} /></label>
          <label className="block text-[12px] text-white/65">Note<textarea rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} className={area} /></label>
          {item.hashtags.length > 0 && <p className="text-[12.5px] text-white/70">{item.hashtags.join(" ")}</p>}
        </div>
        <div className="space-y-2">
          {item.scenes.length > 0 ? (
            <ol className="space-y-2">
              {item.scenes.map((s, i) => (
                <li key={i} className="rounded-lg border border-white/10 p-2">
                  <p className="text-[11px] uppercase tracking-wider text-white/50">Scene {i + 1} · {s.sec}s</p>
                  <p><b>See:</b> {s.visual}</p>
                  <p><b>Voice:</b> {s.voice}</p>
                  <p><b>On screen:</b> {s.caption}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-[12.5px] text-white/60">An idea in the plan — the full script is written when it moves to draft.</p>
          )}
          {item.record && <p className="rounded-lg border border-amber-300/30 bg-amber-400/5 p-2 text-[12.5px]"><b>Record on the site:</b> {item.record}</p>}
          <div className="rounded-lg border border-white/10 p-2 text-[12px]">
            <b>Campaign links</b>
            {(["tiktok", "instagram", "youtube_shorts"] as ItemPlatform[]).map((p) => {
              const link = campaignLink(item, p);
              return (
                <div key={p} className="mt-1 flex items-center gap-2">
                  <code className="min-w-0 flex-1 truncate text-white/70">{link}</code>
                  <button type="button" onClick={() => void copy(p, link)} className="shrink-0 rounded-full border border-white/20 px-2 py-0.5">{copied === p ? "Copied" : "Copy"}</button>
                </div>
              );
            })}
            <button type="button" onClick={() => void copy("cap", fullCaption)} className="mt-2 rounded-full border border-white/20 px-2 py-0.5">{copied === "cap" ? "Copied" : "Copy caption + hashtags"}</button>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => onSave({ ...f })} className="h-10 rounded-full border border-white/25 px-4">Save changes</button>
        <button type="button" disabled={busy} onClick={() => onSave({ ...f, status: "approved" })} className="h-10 rounded-full bg-emerald-500/80 px-4 font-semibold text-white" data-testid="mkt-approve">Approve</button>
        <button type="button" disabled={busy} onClick={() => onSave({ ...f, status: "rejected" })} className="h-10 rounded-full bg-rose-500/60 px-4 text-white">Send back</button>
        <button type="button" disabled={busy} onClick={() => onSave({ status: "produced" })} className="h-10 rounded-full border border-white/25 px-4">Video made</button>
        <button type="button" disabled={busy} onClick={() => onSave({ status: "published" })} className="h-10 rounded-full border border-white/25 px-4">Published</button>
      </div>
    </div>
  );
}

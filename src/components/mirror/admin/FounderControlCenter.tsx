"use client";

/* THE FOUNDER CONTROL CENTER — Stage 1 (founder, 2026-12-13). Opened from a small crown in the hall's settings, for the founder
   alone (the server checks every read and write). Every control here acts on the live platform within seconds:
   · free questions per day for guests (Mirror and HealX) and for members (each standard category)
   · voice for members, the external API, and whether outside callers may reach Gemini-powered tools
   What the next stages will use (pricing multipliers, the daily provider budget, MCP) is saved and shown, not pretended. */

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Crown, LoaderCircle, Music2, X } from "lucide-react";

type Config = {
  websiteMultiplier: number;
  mcpMultiplier: number;
  apiMultiplier: number;
  guestDailyAllowancePerEligibleCategory: number;
  memberDailyAllowancePerEligibleCategory: number;
  registeredVoiceEnabled: boolean;
  mcpEnabled: boolean;
  apiEnabled: boolean;
  externalGeminiAllowed: boolean;
  dailyProviderBudget: number;
  guestCategories: string[];
  paidOnlyCategories: string[];
  resetTimeZone: string;
  paymentsPaused: boolean;
  openToMembers: boolean;
  guestFirstAnswers: number;
  freeTaste: boolean;
  tasteDaily: number;
  tasteEach: number;
};

function Switch({ on, onChange, label, hint, testId }: { on: boolean; onChange: (v: boolean) => void; label: string; hint: string; testId: string }) {
  return (
    <label className="fc-row">
      <span>
        <strong>{label}</strong>
        <em>{hint}</em>
      </span>
      <button type="button" role="switch" aria-checked={on} className="fc-switch" data-on={on ? "true" : undefined} onClick={() => onChange(!on)} data-testid={testId}>
        <i />
      </button>
    </label>
  );
}

function Count({ value, onChange, label, hint, testId, max }: { value: number; onChange: (v: number) => void; label: string; hint: string; testId: string; max: number }) {
  return (
    <label className="fc-row">
      <span>
        <strong>{label}</strong>
        <em>{hint}</em>
      </span>
      <input type="number" min={0} max={max} value={value} onChange={(e) => onChange(Math.max(0, Math.min(max, Math.round(Number(e.target.value) || 0))))} data-testid={testId} />
    </label>
  );
}

/* a price multiplier, to one decimal (1 to 20) */
function Times({ value, onChange, label, hint, testId }: { value: number; onChange: (v: number) => void; label: string; hint: string; testId: string }) {
  return (
    <label className="fc-row">
      <span>
        <strong>{label}</strong>
        <em>{hint}</em>
      </span>
      <input
        type="number"
        min={1}
        max={20}
        step={0.1}
        value={value}
        onChange={(e) => onChange(Math.max(1, Math.min(20, Math.round((Number(e.target.value) || 1) * 10) / 10)))}
        data-testid={testId}
      />
    </label>
  );
}

/* THE HOUSE'S TEN SONGS (founder, 2026-12-13): made once, from here; they become the hall's own music for every visitor */
type House = { started: boolean; total: number; ready: number; making: number; failed: number; tracks: { id: string; title: string; on: boolean; url?: string }[] };
const SONG_MOODS: { mode: string; label: string }[] = [
  { mode: "calming-frequencies", label: "Calm" },
  { mode: "restorative", label: "Healing" },
  { mode: "light-transmission", label: "Starlight" },
  { mode: "freestyle", label: "Free" },
  { mode: "other-stars", label: "Other stars" },
  { mode: "reprogramming", label: "New pattern" },
  { mode: "mirror-transmission", label: "Mirror" },
  { mode: "soundtrack", label: "Soundtrack" },
];

/* THE HALL'S MUSIC (founder, 2026-12-13): the founder writes songs here, hears them, and publishes them into the player under
   Settings → Music in the hall → House. Never charged. Taking a song out only hides it. */
function HouseSongs() {
  const [house, setHouse] = useState<House | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [words, setWords] = useState("");
  const [mode, setMode] = useState("calming-frequencies");
  const [count, setCount] = useState(1);
  const [withWords, setWithWords] = useState(false);
  const [lyrics, setLyrics] = useState("");
  const [playing, setPlaying] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const look = async () => {
      try {
        const r = await fetch("/api/admin/house-songs", { cache: "no-store" });
        if (r.ok && alive) setHouse((await r.json()) as House);
      } catch {
        /* the next look tries again */
      }
    };
    void look();
    /* while songs are being made, look every 20 seconds (each look also moves them along) */
    const id = window.setInterval(() => {
      if (document.hidden) return;
      void look();
    }, 20_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);
  const send = async (body: object, fail: string) => {
    setBusy(true);
    setNote("");
    try {
      const r = await fetch("/api/admin/house-songs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const d = (await r.json().catch(() => ({}))) as House & { error?: string };
      if (r.ok) setHouse(d);
      else setNote(d.error ?? fail);
      return r.ok;
    } finally {
      setBusy(false);
    }
  };
  const create = async () => {
    const ok = await send({ action: "create", words, mode, count, instrumental: !withWords, lyrics: withWords ? lyrics : undefined }, "The song could not be started.");
    if (ok) {
      setWords("");
      setLyrics("");
      setNote(count > 1 ? "Your songs are being made. They wait here as drafts until you publish them." : "Your song is being made. It waits here as a draft until you publish it.");
    }
  };
  return (
    <>
      <h3>
        <Music2 className="fc-ico" aria-hidden="true" /> The hall's music
      </h3>
      <p className="fc-fine">Songs here play for everyone under Settings → Music in the hall → House. Never charged. Each is named for its vibe.</p>

      <div className="fc-studio" data-testid="fc-studio">
        <label className="fc-fine" htmlFor="fc-song-words">Make a song</label>
        <textarea id="fc-song-words" className="fc-input" rows={3} maxLength={600} placeholder="What should it feel like? e.g. warm piano at sunrise, slow and hopeful" value={words} onChange={(e) => setWords(e.target.value)} />
        <div className="fc-studio__row">
          <select className="fc-input" value={mode} onChange={(e) => setMode(e.target.value)} aria-label="Mood">
            {SONG_MOODS.map((m) => (
              <option key={m.mode} value={m.mode}>{m.label}</option>
            ))}
          </select>
          <select className="fc-input" value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label="How many">
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>{n === 1 ? "1 song" : `${n} songs`}</option>
            ))}
          </select>
          <label className="fc-fine fc-studio__check">
            <input type="checkbox" checked={withWords} onChange={(e) => setWithWords(e.target.checked)} /> With singing
          </label>
        </div>
        {withWords && <textarea className="fc-input" rows={5} maxLength={3000} placeholder="The words to sing" value={lyrics} onChange={(e) => setLyrics(e.target.value)} aria-label="Words to sing" />}
        <button type="button" className="fc-save" disabled={busy || words.trim().length < 3 || (withWords && !lyrics.trim())} onClick={() => void create()} data-testid="fc-song-create">
          {busy ? "Starting…" : "Create"}
        </button>
      </div>

      {!house ? (
        <p className="fc-fine">Reading…</p>
      ) : (
        <>
          {house.total > 0 && (
            <p className="fc-fine" data-testid="fc-house-progress">
              {house.ready} of {house.total} ready{house.making ? ` · ${house.making} being made` : ""}{house.failed ? ` · ${house.failed} failed` : ""}. Keep this open; each look moves them along.
            </p>
          )}
          {house.tracks.length > 0 && (
            <ul className="fc-songs fc-songs--studio">
              {house.tracks.map((x) => (
                <li key={x.id} data-on={x.on ? "true" : "false"}>
                  {x.url && (
                    <button type="button" className="fc-mini" onClick={() => setPlaying(playing === x.id ? null : x.id)} aria-pressed={playing === x.id}>
                      {playing === x.id ? "Stop" : "Play"}
                    </button>
                  )}
                  <span className="fc-songs__title">{x.title}</span>
                  <button type="button" className="fc-mini" disabled={busy} onClick={() => void send({ action: "publish", id: x.id, on: !x.on }, "That could not be changed.")} data-testid="fc-song-publish">
                    {x.on ? "In the player · take out" : "Draft · publish"}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {playing && house.tracks.find((x) => x.id === playing)?.url && (
            <audio key={playing} src={house.tracks.find((x) => x.id === playing)!.url} autoPlay controls onEnded={() => setPlaying(null)} className="fc-audio" />
          )}
          {!house.making && (
            <button type="button" className="fc-save fc-save--quiet" disabled={busy} onClick={() => void send({ again: house.started }, "The songs could not be started.")} data-testid="fc-house-make">
              {busy ? "Starting…" : house.started ? "Make 10 more house songs" : "Make the 10 house songs"}
            </button>
          )}
        </>
      )}
      {note && <p className={note.startsWith("Your song") ? "fc-fine" : "fc-err"}>{note}</p>}
    </>
  );
}

export function FounderControlCenter({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [cfg, setCfg] = useState<Config | null>(null);
  const [saved, setSaved] = useState<Config | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "saving" | "error">("loading");
  const [checked, setChecked] = useState("");
  useEffect(() => {
    if (!open) return;
    setState("loading");
    void fetch("/api/admin/exchange", { cache: "no-store", credentials: "same-origin" })
      .then(async (r) => {
        const d = (await r.json().catch(() => ({}))) as { config?: Config };
        if (r.ok && d.config) {
          setCfg(d.config);
          setSaved(d.config);
          setState("ready");
        } else setState("error");
      })
      .catch(() => setState("error"));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;
  const set = (p: Partial<Config>) => setCfg((c) => (c ? { ...c, ...p } : c));
  const dirty = !!cfg && !!saved && JSON.stringify(cfg) !== JSON.stringify(saved);
  const recheck = async () => {
    const r = await fetch("/api/admin/founder/recheck", { method: "POST", credentials: "same-origin" }).catch(() => null);
    setChecked(r?.ok ? "Done — creations are open again" : "Not cleared — try again");
  };
  const save = async () => {
    if (!cfg) return;
    setState("saving");
    try {
      const r = await fetch("/api/admin/exchange", { method: "PUT", headers: { "content-type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ config: cfg }) });
      const d = (await r.json().catch(() => ({}))) as { config?: Config };
      if (r.ok && d.config) {
        setCfg(d.config);
        setSaved(d.config);
        setState("ready");
      } else setState("error");
    } catch {
      setState("error");
    }
  };
  return createPortal(
    <div className="fc-layer" onClick={onClose}>
      <section className="fc" role="dialog" aria-label="Founder Control Center" onClick={(e) => e.stopPropagation()} data-testid="founder-cc">
        <header className="fc-head">
          <Crown aria-hidden="true" />
          <h2>Founder Control Center</h2>
          <button type="button" className="fc-x" onClick={onClose} aria-label="Close">
            <X aria-hidden="true" />
          </button>
        </header>
        {state === "loading" && (
          <p className="fc-note">
            <LoaderCircle className="ob-spin" aria-hidden="true" /> Opening…
          </p>
        )}
        {state === "error" && !cfg && <p className="fc-note">The settings could not be opened. Sign in with Google as the founder and try again.</p>}
        {cfg && (
          <>
            <h3>Free tries</h3>
            <Switch label="Open every category with free tries" hint="Everyone may try each Mirror, then a plan continues. No narrator, voice or pictures without a plan. Takes the place of the open house below." on={cfg.freeTaste} onChange={(v) => set({ freeTaste: v, ...(v ? { openToMembers: false } : {}) })} testId="fc-taste" />
            <Count label="Central Mirror and HealX" hint="Free answers per day, in each." value={cfg.tasteDaily} onChange={(v) => set({ tasteDaily: v })} testId="fc-taste-daily" max={100} />
            <Count label="Every other category" hint="Free tries in all, not per day. The Aether's songs have their own." value={cfg.tasteEach} onChange={(v) => set({ tasteEach: v })} testId="fc-taste-each" max={50} />

            <h3>Open house</h3>
            <Switch label="Pause payments" hint="No new purchases or memberships. Signed-in creations are free meanwhile, so turn this off when you recharge." on={cfg.paymentsPaused} onChange={(v) => set({ paymentsPaused: v })} testId="fc-paused" />
            <Switch label="All categories open when signed in" hint="Every plan lock is lifted for accounts. Guests sign in first, after the free answers below." on={cfg.openToMembers} onChange={(v) => set({ openToMembers: v, ...(v ? { freeTaste: false } : {}) })} testId="fc-open-house" />
            <Count label="Free answers before sign-in" hint="From the central Mirror, per guest per day. 0 asks everyone to sign in first." value={cfg.guestFirstAnswers} onChange={(v) => set({ guestFirstAnswers: v })} testId="fc-guest-first" max={20} />
            <button type="button" className="fc-save fc-save--quiet" onClick={() => void recheck()} data-testid="fc-recheck">{checked || "I recharged — try the creations again"}</button>

            <h3>Free questions per day</h3>
            <Count label="Guests" hint={`In each of: ${cfg.guestCategories.join(", ")}. Counted per guest and per network.`} value={cfg.guestDailyAllowancePerEligibleCategory} onChange={(v) => set({ guestDailyAllowancePerEligibleCategory: v })} testId="fc-guest" max={1000} />
            <Count label="Members" hint={`In each standard category. Paid only: ${cfg.paidOnlyCategories.join(", ")}.`} value={cfg.memberDailyAllowancePerEligibleCategory} onChange={(v) => set({ memberDailyAllowancePerEligibleCategory: v })} testId="fc-member" max={10000} />
            <p className="fc-fine">A new day begins at midnight, {cfg.resetTimeZone}. You are never counted.</p>

            <h3>Access</h3>
            <Switch label="Voice for members" hint="Guests can never use the voice." on={cfg.registeredVoiceEnabled} onChange={(v) => set({ registeredVoiceEnabled: v })} testId="fc-voice" />
            <Switch label="External API" hint="BridgeX keys at /api/v1. Off refuses every external call." on={cfg.apiEnabled} onChange={(v) => set({ apiEnabled: v })} testId="fc-api" />
            <Switch label="MCP server" hint="BridgeX keys at /api/mcp (Claude Code, Cursor, VS Code…). Off refuses every MCP call." on={cfg.mcpEnabled} onChange={(v) => set({ mcpEnabled: v })} testId="fc-mcp" />
            <Times label="API price" hint="× the Gemini list rate, by real tokens (1 credit = $0.001)." value={cfg.apiMultiplier} onChange={(v) => set({ apiMultiplier: v })} testId="fc-api-x" />
            <Times label="MCP price" hint="× the Gemini list rate, by real tokens." value={cfg.mcpMultiplier} onChange={(v) => set({ mcpMultiplier: v })} testId="fc-mcp-x" />
            <Switch label="Gemini for outside callers" hint="Keep off until you confirm Google's terms allow it. External answers run on Z.ai meanwhile." on={cfg.externalGeminiAllowed} onChange={(v) => set({ externalGeminiAllowed: v })} testId="fc-gemini" />

            <HouseSongs />

            <h3>Daily spending limit</h3>
            <p className="fc-fine">${cfg.dailyProviderBudget} a day. Set it, and see what was spent, in your profile: Pricing → What we pay.</p>

            <footer className="fc-foot">
              {state === "error" && <span className="fc-err">Not saved — try again.</span>}
              <button type="button" className="fc-save" disabled={!dirty || state === "saving"} onClick={() => void save()} data-testid="fc-save">
                {state === "saving" ? "Saving…" : dirty ? "Save" : "Saved"}
              </button>
            </footer>
          </>
        )}
      </section>
    </div>,
    document.body
  );
}

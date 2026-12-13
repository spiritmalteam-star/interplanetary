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

/* THE HOUSE'S TEN SONGS (founder, 2026-12-13): made once, from here; they become the hall's own music for every visitor */
type House = { started: boolean; total: number; ready: number; making: number; failed: number; tracks: { id: string; title: string }[] };
function HouseSongs() {
  const [house, setHouse] = useState<House | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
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
  const make = async (again: boolean) => {
    setBusy(true);
    setNote("");
    try {
      const r = await fetch("/api/admin/house-songs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ again }) });
      const d = (await r.json().catch(() => ({}))) as House & { error?: string };
      if (r.ok) setHouse(d);
      else setNote(d.error ?? "The songs could not be started.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <h3>
        <Music2 className="fc-ico" aria-hidden="true" /> The hall's own songs
      </h3>
      {!house ? (
        <p className="fc-fine">Reading…</p>
      ) : !house.started ? (
        <>
          <p className="fc-fine">Ten real songs for the hall's music (Settings → Music in the hall → House), made once and never charged to anyone. Each is named for its vibe.</p>
          <button type="button" className="fc-save" disabled={busy} onClick={() => void make(false)} data-testid="fc-house-make">
            {busy ? "Starting…" : "Make the 10 songs"}
          </button>
        </>
      ) : (
        <>
          <p className="fc-fine" data-testid="fc-house-progress">
            {house.ready} of {house.total} ready{house.making ? ` · ${house.making} being made` : ""}{house.failed ? ` · ${house.failed} failed` : ""}. Keep this open; each look moves them along.
          </p>
          {house.tracks.length > 0 && (
            <ol className="fc-songs">
              {house.tracks.map((x) => (
                <li key={x.id}>{x.title}</li>
              ))}
            </ol>
          )}
          {!house.making && (
            <button type="button" className="fc-save" disabled={busy} onClick={() => void make(true)}>
              {busy ? "Starting…" : "Make 10 more"}
            </button>
          )}
        </>
      )}
      {note && <p className="fc-err">{note}</p>}
    </>
  );
}

export function FounderControlCenter({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [cfg, setCfg] = useState<Config | null>(null);
  const [saved, setSaved] = useState<Config | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "saving" | "error">("loading");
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
            <h3>Free questions per day</h3>
            <Count label="Guests" hint={`In each of: ${cfg.guestCategories.join(", ")}. Counted per guest and per network.`} value={cfg.guestDailyAllowancePerEligibleCategory} onChange={(v) => set({ guestDailyAllowancePerEligibleCategory: v })} testId="fc-guest" max={1000} />
            <Count label="Members" hint={`In each standard category. Paid only: ${cfg.paidOnlyCategories.join(", ")}.`} value={cfg.memberDailyAllowancePerEligibleCategory} onChange={(v) => set({ memberDailyAllowancePerEligibleCategory: v })} testId="fc-member" max={10000} />
            <p className="fc-fine">A new day begins at midnight, {cfg.resetTimeZone}. You are never counted.</p>

            <h3>Access</h3>
            <Switch label="Voice for members" hint="Guests can never use the voice." on={cfg.registeredVoiceEnabled} onChange={(v) => set({ registeredVoiceEnabled: v })} testId="fc-voice" />
            <Switch label="External API" hint="Developers' keys at /api/v1. Off refuses every external call." on={cfg.apiEnabled} onChange={(v) => set({ apiEnabled: v })} testId="fc-api" />
            <Switch label="Gemini for outside callers" hint="Keep off until you confirm Google's terms allow it. External answers run on Z.ai meanwhile." on={cfg.externalGeminiAllowed} onChange={(v) => set({ externalGeminiAllowed: v })} testId="fc-gemini" />

            <HouseSongs />

            <h3>Saved for the next stages</h3>
            <p className="fc-fine">
              Pricing multipliers — website {cfg.websiteMultiplier}×, MCP {cfg.mcpMultiplier}×, API {cfg.apiMultiplier}× · daily provider budget ${cfg.dailyProviderBudget} · MCP{" "}
              {cfg.mcpEnabled ? "on" : "off"}. These take effect when the unified ledger (Stage 2) and the MCP server (Stage 5) arrive; until then they change nothing.
            </p>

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

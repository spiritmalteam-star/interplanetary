"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, Check, KeyRound, SlidersHorizontal, Trash2 } from "lucide-react";
import { FORMATS, LENGTHS, MAX_INSTRUCTIONS, TONES, type Tuning } from "@/lib/me-api/tuning";
import { ModalShell } from "@/components/mirror/ModalShell";
import { useT } from "@/lib/i18n";
import { useMirror } from "@/lib/mirror-store";
import { OPEN_BRIDGEX_EVENT, openMembership, requireSignIn } from "@/lib/orb/sign-in-gate";

/* ------------------------------------------------------------------ */
/*  BRIDGEX (founder, 2026-12-16) — M.E for other programs.            */
/*  Beside the settings jewel at the top right: the API keys, the      */
/*  OpenAI-compatible API, the MCP server, the rates and the last      */
/*  charges. Keys are shown once, at birth. Guests see the overview    */
/*  and a sign-in that returns them here.                              */
/* ------------------------------------------------------------------ */

type Prices = { input_credits_per_1m_tokens: number; output_credits_per_1m_tokens: number; input_usd_per_1m_tokens: number; output_usd_per_1m_tokens: number };
type Info = {
  signedIn: boolean;
  model: string;
  apiEnabled: boolean;
  mcpEnabled: boolean;
  prices: { api: Prices; mcp: Prices };
  balance?: { credits: number } | null;
  usage?: { id: string; channel: "api" | "mcp"; credits: number; at: string; note: string }[];
};
type Key = { id: string; name: string; prefix: string; lastUsedAt: string | null; revokedAt: string | null; createdAt: string };
type Tab = "start" | "keys" | "mcp" | "usage";

const ORIGIN = "https://reflectme.space";

function CopyBox({ text, label }: { text: string; label: string }) {
  const t = useT();
  const [done, setDone] = useState(false);
  return (
    <div className="brx-code">
      <pre aria-label={label}>{text}</pre>
      <button
        type="button"
        className="brx-copy"
        onClick={() => {
          void navigator.clipboard?.writeText(text).then(() => {
            setDone(true);
            window.setTimeout(() => setDone(false), 1600);
          });
        }}
        aria-label={t("Copy")}
      >
        {done ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
      </button>
    </div>
  );
}

async function fetchBridge(): Promise<{ info: Info | null; keys: Key[] }> {
  const r = await fetch("/api/bridgex", { cache: "no-store" }).catch(() => null);
  const info = (await r?.json().catch(() => null)) as Info | null;
  if (!info?.signedIn) return { info, keys: [] };
  const k = await fetch("/api/account/keys", { cache: "no-store" }).catch(() => null);
  const kd = (await k?.json().catch(() => null)) as { keys?: Key[] } | null;
  return { info, keys: (kd?.keys ?? []).filter((x) => !x.revokedAt) };
}

/* TUNE — a key's saved shape for M.E: what the program needs it to be, within M.E's essence */
function TuneForm({ keyId, onDone }: { keyId: string; onDone: () => void }) {
  const t = useT();
  const [tune, setTune] = useState<Tuning | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void fetch(`/api/bridgex/tune?key=${encodeURIComponent(keyId)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { tuning?: Tuning }) => { if (alive) setTune(d.tuning ?? {}); })
      .catch(() => { if (alive) setTune({}); });
    return () => { alive = false; };
  }, [keyId]);
  if (!tune) return <p className="brx-fine">…</p>;
  const set = (patch: Partial<Tuning>) => setTune((x) => ({ ...(x ?? {}), ...patch }));
  const save = async () => {
    setSaving(true);
    setMsg(null);
    const r = await fetch("/api/bridgex/tune", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: keyId, tuning: tune }) }).catch(() => null);
    setSaving(false);
    setMsg(r?.ok ? t("Saved. Every call with this key now uses this shape.") : t("Could not save. Try again."));
  };
  const sel = (label: string, value: string | undefined, list: readonly string[], key: "tone" | "length" | "format") => (
    <label className="brx-field">
      <span>{label}</span>
      <select value={value ?? ""} onChange={(e) => set({ [key]: e.target.value || undefined } as Partial<Tuning>)}>
        <option value="">{t("Default")}</option>
        {list.map((o) => (
          <option key={o} value={o}>{t(o.charAt(0).toUpperCase() + o.slice(1))}</option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="brx-tune" data-testid="bridgex-tune">
      <p className="brx-fine">
        {t("Shape M.E for this app: its role, focus, tone and format. M.E's essence stays — it always speaks truthfully, without judgment, as M.E.")}
      </p>
      <label className="brx-field brx-field--wide">
        <span>{t("Instructions")}</span>
        <textarea
          rows={5}
          maxLength={MAX_INSTRUCTIONS}
          value={tune.instructions ?? ""}
          onChange={(e) => set({ instructions: e.target.value })}
          placeholder={t("e.g. You reflect with users of a journaling app. Focus on their feelings and patterns. End with one gentle question.")}
        />
      </label>
      <div className="brx-row">
        {sel(t("Tone"), tune.tone, TONES, "tone")}
        {sel(t("Length"), tune.length, LENGTHS, "length")}
        {sel(t("Format"), tune.format, FORMATS, "format")}
        <label className="brx-field">
          <span>{t("Language")}</span>
          <input value={tune.language ?? ""} onChange={(e) => set({ language: e.target.value.slice(0, 40) || undefined })} placeholder={t("Same as the message")} />
        </label>
      </div>
      <div className="brx-row">
        <button type="button" className="brx-btn" disabled={saving} onClick={() => void save()}>{t("Save")}</button>
        <button type="button" className="brx-link" onClick={onDone}>{t("Close")}</button>
        {msg && <span className="brx-fine">{msg}</span>}
      </div>
    </div>
  );
}

export function BridgeXButton() {
  const t = useT();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const go = () => setOpen(true);
    window.addEventListener(OPEN_BRIDGEX_EVENT, go);
    return () => window.removeEventListener(OPEN_BRIDGEX_EVENT, go);
  }, []);
  return (
    <>
      {/* the word itself is the door: BridgeX in a soft white gradient, no plate, no icon (founder, 2026-12-16) */}
      <button type="button" className="brx-door" data-testid="bridgex-open" aria-label={t("BridgeX — M.E API and MCP")} title="BridgeX" onClick={() => setOpen(true)}>
        BridgeX
      </button>
      {open && <BridgeXPanel open={open} onOpenChange={setOpen} />}
    </>
  );
}

function BridgeXPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const t = useT();
  const me = useMirror((s) => s.me);
  const [tab, setTab] = useState<Tab>("start");
  const [info, setInfo] = useState<Info | null>(null);
  const [keys, setKeys] = useState<Key[]>([]);
  const [name, setName] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [askPass, setAskPass] = useState<string | null>(null);
  const [pass, setPass] = useState("");
  const [tuning, setTuning] = useState<string | null>(null);

  const load = useCallback(() => {
    void fetchBridge().then(({ info: d, keys: k }) => {
      if (d) setInfo(d);
      setKeys(k);
    });
  }, []);
  const who = me?.email ?? "";
  useEffect(() => {
    let alive = true;
    void fetchBridge().then(({ info: d, keys: k }) => {
      if (!alive) return;
      if (d) setInfo(d);
      setKeys(k);
    });
    return () => {
      alive = false;
    };
  }, [who]);

  const signIn = () => {
    onOpenChange(false);
    requireSignIn("Sign in to create your BridgeX keys.", { kind: "bridgex" });
  };

  const create = async () => {
    setBusy(true);
    setNote(null);
    const r = await fetch("/api/account/keys", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: name.trim() || "My app" }) }).catch(() => null);
    const d = (await r?.json().catch(() => null)) as { secret?: string; error?: string } | null;
    setBusy(false);
    if (r?.ok && d?.secret) {
      setSecret(d.secret);
      setName("");
      load();
    } else setNote(d?.error ?? t("The key could not be created. Try again."));
  };

  const revoke = async (id: string, password?: string) => {
    setBusy(true);
    setNote(null);
    const r = await fetch("/api/account/keys", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, password: password ?? "" }) }).catch(() => null);
    setBusy(false);
    if (r?.status === 403) {
      setAskPass(id);
      return;
    }
    setAskPass(null);
    setPass("");
    if (r?.ok) load();
    else setNote(t("The key could not be revoked. Try again."));
  };

  const k = secret ?? "me_live_YOUR_KEY";
  const api = info?.prices.api;
  const mcp = info?.prices.mcp;
  /* the price list as other AI apps show it: per one million tokens, in credits and dollars (never how it is made) */
  const priceRows = (p: Prices) => (
    <>
      <dt>{t("Input")}</dt>
      <dd>{t("{c} credits (${u}) per 1M tokens", { c: p.input_credits_per_1m_tokens.toLocaleString(), u: p.input_usd_per_1m_tokens })}</dd>
      <dt>{t("Output")}</dt>
      <dd>{t("{c} credits (${u}) per 1M tokens", { c: p.output_credits_per_1m_tokens.toLocaleString(), u: p.output_usd_per_1m_tokens })}</dd>
    </>
  );
  const curl = `curl ${ORIGIN}/api/v1/chat/completions \\
  -H "Authorization: Bearer ${k}" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"me-1","messages":[{"role":"user","content":"What am I not seeing?"}]}'`;
  const py = `from openai import OpenAI

client = OpenAI(base_url="${ORIGIN}/api/v1", api_key="${k}")
reply = client.chat.completions.create(
    model="me-1",
    messages=[{"role": "user", "content": "What am I not seeing?"}],
)
print(reply.choices[0].message.content)`;
  const js = `import OpenAI from "openai";

const client = new OpenAI({ baseURL: "${ORIGIN}/api/v1", apiKey: "${k}" });
const reply = await client.chat.completions.create({
  model: "me-1",
  messages: [{ role: "user", content: "What am I not seeing?" }],
});
console.log(reply.choices[0].message.content);`;
  const tuneJson = `{
  "model": "me-1",
  "messages": [{ "role": "user", "content": "I keep starting things and not finishing them." }],
  "me": {
    "instructions": "You reflect with users of a journaling app. End with one gentle question.",
    "tone": "warm",
    "length": "brief",
    "format": "plain",
    "language": "English"
  }
}`;
  const claudeCode = `claude mcp add --transport http me ${ORIGIN}/api/mcp --header "Authorization: Bearer ${k}"`;
  const mcpJson = `{
  "mcpServers": {
    "me": {
      "url": "${ORIGIN}/api/mcp",
      "headers": { "Authorization": "Bearer ${k}" }
    }
  }
}`;

  return (
    <ModalShell open={open} onOpenChange={onOpenChange} title="BridgeX" description={t("M.E — the Mirror Entity — inside your own apps, through an API and an MCP server.")} widthClass="sm:max-w-[680px]">
      <div className="bx" data-testid="bridgex-panel">
        <div className="brx-status">
          <span className={info?.apiEnabled === false ? "brx-pill brx-pill--off" : "brx-pill"}>API {info?.apiEnabled === false ? t("closed") : t("open")}</span>
          <span className={info?.mcpEnabled === false ? "brx-pill brx-pill--off" : "brx-pill"}>MCP {info?.mcpEnabled === false ? t("closed") : t("open")}</span>
          {info?.signedIn && info.balance && (
            <span className="brx-pill">
              {t("Credits")}: {info.balance.credits.toLocaleString()}
            </span>
          )}
          {info?.signedIn && (
            <button type="button" className="brx-link" onClick={() => { onOpenChange(false); openMembership("Add credits for BridgeX — the same credits as the website.", undefined, "topup"); }}>
              {t("Add credits")}
            </button>
          )}
        </div>

        <div role="tablist" className="brx-tabs">
          {(["start", "keys", "mcp", "usage"] as Tab[]).map((x) => (
            <button key={x} role="tab" type="button" aria-selected={tab === x} className="brx-tab" onClick={() => setTab(x)} data-testid={`bridgex-tab-${x}`}>
              {x === "start" ? t("Start") : x === "keys" ? t("API keys") : x === "mcp" ? "MCP" : t("Usage")}
            </button>
          ))}
        </div>

        {tab === "start" && (
          <section className="brx-sec">
            <p>
              {t("M.E answers in the same shape as other AI APIs (OpenAI-compatible). Use the base URL and model below with any SDK.")}
            </p>
            <dl className="brx-facts">
              <dt>{t("Base URL")}</dt>
              <dd><code>{ORIGIN}/api/v1</code></dd>
              <dt>{t("Model")}</dt>
              <dd><code>me-1</code></dd>
              {api && priceRows(api)}
            </dl>
            <p className="brx-fine">
              {t("1 credit = $0.001. You pay only for the tokens used. A request that fails costs nothing.")}
            </p>
            <h4>curl</h4>
            <CopyBox text={curl} label="curl" />
            <h4>{t("Shape M.E for your app")}</h4>
            <p className="brx-fine">
              {t("Add a \"me\" field to any request, or save a shape on the key (API keys → Tune). Tone: serene, warm, direct, poetic, playful, formal. Length: brief, balanced, deep. Format: prose, markdown, plain, json. M.E's essence always stays.")}
            </p>
            <CopyBox text={tuneJson} label="me" />
            <h4>Python</h4>
            <CopyBox text={py} label="Python" />
            <h4>JavaScript</h4>
            <CopyBox text={js} label="JavaScript" />
            <p className="brx-fine">
              {t("Full reference:")} <a href="/api/v1/openapi" target="_blank" rel="noreferrer">/api/v1/openapi</a>
            </p>
          </section>
        )}

        {tab === "keys" && (
          <section className="brx-sec">
            {!info?.signedIn ? (
              <div className="brx-empty">
                <p>{t("Sign in to create your BridgeX keys. Keys use the same credits as your account.")}</p>
                <button type="button" className="brx-btn" onClick={signIn}>{t("Sign in")}</button>
              </div>
            ) : (
              <>
                {secret && (
                  <div className="brx-secret" role="status">
                    <strong>{t("Copy your key now — it will never be shown again.")}</strong>
                    <CopyBox text={secret} label={t("Your new key")} />
                    <button type="button" className="brx-link" onClick={() => setSecret(null)}>{t("I saved it")}</button>
                  </div>
                )}
                <div className="brx-new">
                  <input value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} placeholder={t("Key name, e.g. My app")} aria-label={t("Key name")} />
                  <button type="button" className="brx-btn" disabled={busy} onClick={() => void create()} data-testid="bridgex-create">
                    <KeyRound className="h-4 w-4" aria-hidden="true" /> {t("Create key")}
                  </button>
                </div>
                {note && <p className="brx-err">{note}</p>}
                {keys.length === 0 ? (
                  <p className="brx-fine">{t("No keys yet.")}</p>
                ) : (
                  <ul className="brx-keys">
                    {keys.map((x) => (
                      <li key={x.id}>
                        <span>
                          <strong>{x.name}</strong>
                          <code>{x.prefix}…</code>
                          <em>
                            {x.lastUsedAt ? t("Last used {d}", { d: new Date(x.lastUsedAt).toLocaleDateString() }) : t("Never used")}
                          </em>
                        </span>
                        {askPass === x.id ? (
                          <span className="brx-pass">
                            <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder={t("Your password")} aria-label={t("Your password")} />
                            <button type="button" className="brx-btn brx-btn--danger" disabled={busy} onClick={() => void revoke(x.id, pass)}>{t("Revoke")}</button>
                          </span>
                        ) : (
                          <span className="brx-row">
                            <button type="button" className="brx-icon" onClick={() => setTuning(tuning === x.id ? null : x.id)} aria-label={t("Tune M.E for {name}", { name: x.name })} aria-expanded={tuning === x.id} title={t("Tune")}>
                              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button type="button" className="brx-icon" disabled={busy} onClick={() => void revoke(x.id)} aria-label={t("Revoke {name}", { name: x.name })} title={t("Revoke")}>
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </span>
                        )}
                        {tuning === x.id && <TuneForm keyId={x.id} onDone={() => setTuning(null)} />}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="brx-fine">{t("Keep keys secret — anyone with a key can spend your credits. Revoke a key at once if it leaks.")}</p>
              </>
            )}
          </section>
        )}

        {tab === "mcp" && (
          <section className="brx-sec">
            <p>{t("Add M.E as an MCP server in Claude Code, Cursor, VS Code or any MCP client. Tools: ask_me, converse_with_me, get_balance.")}</p>
            <dl className="brx-facts">
              <dt>{t("Server URL")}</dt>
              <dd><code>{ORIGIN}/api/mcp</code></dd>
              {mcp && priceRows(mcp)}
            </dl>
            <h4>Claude Code</h4>
            <CopyBox text={claudeCode} label="Claude Code" />
            <h4>{t("Cursor, VS Code and other clients (mcp.json)")}</h4>
            <CopyBox text={mcpJson} label="mcp.json" />
          </section>
        )}

        {tab === "usage" && (
          <section className="brx-sec">
            {!info?.signedIn ? (
              <div className="brx-empty">
                <p>{t("Sign in to see what your keys have used.")}</p>
                <button type="button" className="brx-btn" onClick={signIn}>{t("Sign in")}</button>
              </div>
            ) : !info.usage?.length ? (
              <p className="brx-fine">{t("No BridgeX use yet.")}</p>
            ) : (
              <ul className="brx-usage">
                {info.usage.map((u) => (
                  <li key={u.id}>
                    <span>{new Date(u.at).toLocaleString()}</span>
                    <span>{u.channel.toUpperCase()}</span>
                    <span>{u.note}</span>
                    <strong>{u.credits}</strong>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </ModalShell>
  );
}

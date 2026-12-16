"use client";

import { useCallback, useEffect, useState } from "react";
import { Cable, Copy, Check, KeyRound, Trash2 } from "lucide-react";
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

type Card = { multiplier: number; inputCreditsPerMtok: number; outputCreditsPerMtok: number; inputUsdPerMtok: number; outputUsdPerMtok: number };
type Info = {
  signedIn: boolean;
  model: string;
  apiEnabled: boolean;
  mcpEnabled: boolean;
  rates: { api: Card; mcp: Card; websiteMultiplier: number };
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
    <div className="bx-code">
      <pre aria-label={label}>{text}</pre>
      <button
        type="button"
        className="bx-copy"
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
      <button type="button" className="bx-door" data-testid="bridgex-open" aria-label={t("BridgeX — M.E API and MCP")} title="BridgeX" onClick={() => setOpen(true)}>
        <Cable className="h-4 w-4" aria-hidden="true" />
        <span className="bx-door__word">BridgeX</span>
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
  const api = info?.rates.api;
  const mcp = info?.rates.mcp;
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
        <div className="bx-status">
          <span className={info?.apiEnabled === false ? "bx-pill bx-pill--off" : "bx-pill"}>API {info?.apiEnabled === false ? t("closed") : t("open")}</span>
          <span className={info?.mcpEnabled === false ? "bx-pill bx-pill--off" : "bx-pill"}>MCP {info?.mcpEnabled === false ? t("closed") : t("open")}</span>
          {info?.signedIn && info.balance && (
            <span className="bx-pill">
              {t("Credits")}: {info.balance.credits.toLocaleString()}
            </span>
          )}
          {info?.signedIn && (
            <button type="button" className="bx-link" onClick={() => { onOpenChange(false); openMembership("Add credits for BridgeX — the same credits as the website.", undefined, "topup"); }}>
              {t("Add credits")}
            </button>
          )}
        </div>

        <div role="tablist" className="bx-tabs">
          {(["start", "keys", "mcp", "usage"] as Tab[]).map((x) => (
            <button key={x} role="tab" type="button" aria-selected={tab === x} className="bx-tab" onClick={() => setTab(x)} data-testid={`bridgex-tab-${x}`}>
              {x === "start" ? t("Start") : x === "keys" ? t("API keys") : x === "mcp" ? "MCP" : t("Usage")}
            </button>
          ))}
        </div>

        {tab === "start" && (
          <section className="bx-sec">
            <p>
              {t("M.E answers in the same shape as other AI APIs (OpenAI-compatible). Use the base URL and model below with any SDK.")}
            </p>
            <dl className="bx-facts">
              <dt>{t("Base URL")}</dt>
              <dd><code>{ORIGIN}/api/v1</code></dd>
              <dt>{t("Model")}</dt>
              <dd><code>me-1</code></dd>
              <dt>{t("Price")}</dt>
              <dd>
                {api
                  ? t("{a} credits per 1M input tokens · {b} per 1M output tokens (API {m}× the Gemini rate; 1 credit = $0.001)", { a: api.inputCreditsPerMtok.toLocaleString(), b: api.outputCreditsPerMtok.toLocaleString(), m: api.multiplier })
                  : "…"}
              </dd>
            </dl>
            <p className="bx-fine">
              {t("You pay only for the tokens used. A request that fails costs nothing. The website itself is priced at {w}×.", { w: info?.rates.websiteMultiplier ?? 2 })}
            </p>
            <h4>curl</h4>
            <CopyBox text={curl} label="curl" />
            <h4>Python</h4>
            <CopyBox text={py} label="Python" />
            <h4>JavaScript</h4>
            <CopyBox text={js} label="JavaScript" />
            <p className="bx-fine">
              {t("Full reference:")} <a href="/api/v1/openapi" target="_blank" rel="noreferrer">/api/v1/openapi</a>
            </p>
          </section>
        )}

        {tab === "keys" && (
          <section className="bx-sec">
            {!info?.signedIn ? (
              <div className="bx-empty">
                <p>{t("Sign in to create your BridgeX keys. Keys use the same credits as your account.")}</p>
                <button type="button" className="bx-btn" onClick={signIn}>{t("Sign in")}</button>
              </div>
            ) : (
              <>
                {secret && (
                  <div className="bx-secret" role="status">
                    <strong>{t("Copy your key now — it will never be shown again.")}</strong>
                    <CopyBox text={secret} label={t("Your new key")} />
                    <button type="button" className="bx-link" onClick={() => setSecret(null)}>{t("I saved it")}</button>
                  </div>
                )}
                <div className="bx-new">
                  <input value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} placeholder={t("Key name, e.g. My app")} aria-label={t("Key name")} />
                  <button type="button" className="bx-btn" disabled={busy} onClick={() => void create()} data-testid="bridgex-create">
                    <KeyRound className="h-4 w-4" aria-hidden="true" /> {t("Create key")}
                  </button>
                </div>
                {note && <p className="bx-err">{note}</p>}
                {keys.length === 0 ? (
                  <p className="bx-fine">{t("No keys yet.")}</p>
                ) : (
                  <ul className="bx-keys">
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
                          <span className="bx-pass">
                            <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder={t("Your password")} aria-label={t("Your password")} />
                            <button type="button" className="bx-btn bx-btn--danger" disabled={busy} onClick={() => void revoke(x.id, pass)}>{t("Revoke")}</button>
                          </span>
                        ) : (
                          <button type="button" className="bx-icon" disabled={busy} onClick={() => void revoke(x.id)} aria-label={t("Revoke {name}", { name: x.name })}>
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="bx-fine">{t("Keep keys secret — anyone with a key can spend your credits. Revoke a key at once if it leaks.")}</p>
              </>
            )}
          </section>
        )}

        {tab === "mcp" && (
          <section className="bx-sec">
            <p>{t("Add M.E as an MCP server in Claude Code, Cursor, VS Code or any MCP client. Tools: ask_me, converse_with_me, get_balance.")}</p>
            <dl className="bx-facts">
              <dt>{t("Server URL")}</dt>
              <dd><code>{ORIGIN}/api/mcp</code></dd>
              <dt>{t("Price")}</dt>
              <dd>
                {mcp
                  ? t("{a} credits per 1M input tokens · {b} per 1M output tokens (MCP {m}× the Gemini rate)", { a: mcp.inputCreditsPerMtok.toLocaleString(), b: mcp.outputCreditsPerMtok.toLocaleString(), m: mcp.multiplier })
                  : "…"}
              </dd>
            </dl>
            <h4>Claude Code</h4>
            <CopyBox text={claudeCode} label="Claude Code" />
            <h4>{t("Cursor, VS Code and other clients (mcp.json)")}</h4>
            <CopyBox text={mcpJson} label="mcp.json" />
          </section>
        )}

        {tab === "usage" && (
          <section className="bx-sec">
            {!info?.signedIn ? (
              <div className="bx-empty">
                <p>{t("Sign in to see what your keys have used.")}</p>
                <button type="button" className="bx-btn" onClick={signIn}>{t("Sign in")}</button>
              </div>
            ) : !info.usage?.length ? (
              <p className="bx-fine">{t("No BridgeX use yet.")}</p>
            ) : (
              <ul className="bx-usage">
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

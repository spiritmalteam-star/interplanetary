/* ------------------------------------------------------------------ */
/*  M.E. STUDIO — the founder-only connector's signed passes           */
/*  (founder, 2026-12-24). Pure: every function takes its key, so the  */
/*  unit tests run without a server.                                   */
/*                                                                      */
/*  No table holds them: each pass is HMAC-signed, typed, short-lived   */
/*  and carries the user's session version — a "sign out everywhere"    */
/*  (which bumps that version) cuts every Claude connection at once.    */
/*    client  · a registered app's redirect URIs        (no expiry)     */
/*    code    · one authorization, PKCE-bound           (5 minutes)     */
/*    access  · what the connector sends on each call   (1 hour)        */
/*    refresh · renews the access pass                  (30 days)       */
/*    pending · the authorize request, across Google    (10 minutes)    */
/*    consent · the Allow button's own proof            (10 minutes)    */
/* ------------------------------------------------------------------ */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export type PassType = "client" | "code" | "access" | "refresh" | "pending" | "consent";

export const TTL: Record<PassType, number> = {
  client: 0,
  code: 5 * 60_000,
  access: 60 * 60_000,
  refresh: 30 * 24 * 60 * 60_000,
  pending: 10 * 60_000,
  consent: 10 * 60_000,
};

const PREFIX: Record<PassType, string> = { client: "mesc_", code: "mesk_", access: "mes_", refresh: "mesr_", pending: "mesp_", consent: "mesx_" };

/** the only places a Studio authorization may return to (Claude's connector callbacks) */
export const ALLOWED_REDIRECTS = ["https://claude.ai/api/mcp/auth_callback", "https://claude.com/api/mcp/auth_callback"];

export function redirectAllowed(uri: string): boolean {
  return ALLOWED_REDIRECTS.includes(uri);
}

const b64u = (b: Buffer | string) => Buffer.from(b).toString("base64url");

function mac(key: string, type: PassType, body: string): string {
  return b64u(createHmac("sha256", key).update(`${type}.${body}`).digest());
}

export function mint(key: string, type: PassType, data: Record<string, unknown>, now = Date.now()): string {
  const ttl = TTL[type];
  const body = b64u(JSON.stringify(ttl ? { ...data, exp: now + ttl } : data));
  return `${PREFIX[type]}${body}.${mac(key, type, body)}`;
}

export function read<T extends Record<string, unknown>>(key: string, type: PassType, pass: string | null | undefined, now = Date.now()): T | null {
  if (!pass || typeof pass !== "string" || !pass.startsWith(PREFIX[type]) || pass.length > 4096) return null;
  const [body, sig] = pass.slice(PREFIX[type].length).split(".");
  if (!body || !sig) return null;
  const want = Buffer.from(mac(key, type, body));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T & { exp?: number };
    if (TTL[type] && (typeof data.exp !== "number" || now > data.exp)) return null;
    return data;
  } catch {
    return null;
  }
}

/** PKCE S256: base64url(sha256(verifier)) must equal the challenge sent at authorize */
export function pkceOk(verifier: unknown, challenge: unknown): boolean {
  if (typeof verifier !== "string" || typeof challenge !== "string") return false;
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return false;
  const want = Buffer.from(b64u(createHash("sha256").update(verifier).digest()));
  const got = Buffer.from(challenge);
  return want.length === got.length && timingSafeEqual(want, got);
}

/** the authorize request's checked shape, or the reason it is refused */
export function checkAuthorize(
  key: string,
  q: Record<string, string | null | undefined>
): { ok: true; client: string; redirect: string; challenge: string; state: string } | { ok: false; error: string } {
  if (q.response_type !== "code") return { ok: false, error: "unsupported_response_type" };
  const client = read<{ ru?: string[] }>(key, "client", q.client_id);
  if (!client || !Array.isArray(client.ru)) return { ok: false, error: "invalid_client" };
  const redirect = String(q.redirect_uri ?? "");
  if (!redirect || !client.ru.includes(redirect) || !redirectAllowed(redirect)) return { ok: false, error: "invalid_redirect_uri" };
  if (q.code_challenge_method !== "S256" || !q.code_challenge || !/^[A-Za-z0-9_-]{43}$/.test(q.code_challenge)) return { ok: false, error: "invalid_request: PKCE S256 required" };
  return { ok: true, client: String(q.client_id), redirect, challenge: q.code_challenge, state: String(q.state ?? "").slice(0, 512) };
}

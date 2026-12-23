/* ------------------------------------------------------------------ */
/*  CONTINUE WITH WHOP — the pure parts of the OAuth 2.1 / OIDC door.  */
/*  PKCE (S256), state and nonce; a signed, short-lived httpOnly       */
/*  cookie carries them across the redirect (never localStorage); the  */
/*  ID token is checked against Whop's own JWKS (ES256, as the         */
/*  discovery document says), its issuer, audience, expiry and nonce.  */
/*  Whop's tokens are never stored: the door only learns WHO arrived.  */
/*  No app imports here, so the unit tests load it directly.           */
/* ------------------------------------------------------------------ */

import { createHash, createHmac, createPublicKey, randomBytes, timingSafeEqual, verify as cryptoVerify } from "node:crypto";

/** a public JSON Web Key as Whop's JWKS lists it */
export interface Jwk { kty?: string; crv?: string; x?: string; y?: string; kid?: string; alg?: string; use?: string; [k: string]: unknown }

export const WHOP_OAUTH_COOKIE = "mirror_w_oauth";
export const OAUTH_TTL_MS = 10 * 60 * 1000;

const b64url = (buf: Buffer) => buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s: string) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");

/** a PKCE pair: the verifier stays on our side, the challenge travels */
export function pkcePair(): { verifier: string; challenge: string } {
  const verifier = b64url(randomBytes(32));
  return { verifier, challenge: b64url(createHash("sha256").update(verifier).digest()) };
}
export function pkceChallenge(verifier: string): string {
  return b64url(createHash("sha256").update(verifier).digest());
}
export const randomToken = (bytes = 24) => b64url(randomBytes(bytes));

export type WhopIntent = "login" | "link";

export interface OAuthCookie {
  /** state */ s: string;
  /** PKCE verifier */ v: string;
  /** nonce */ n: string;
  /** validated return path */ r: string | null;
  i: WhopIntent;
  /** for a link: the signed-in account that asked (re-checked against the live session at the callback) */
  u: string | null;
  exp: number;
}

export function sealOAuthCookie(c: OAuthCookie, secret: string): string {
  const payload = b64url(Buffer.from(JSON.stringify(c)));
  const sig = b64url(createHmac("sha256", secret).update(`whop-oauth.${payload}`).digest());
  return `${payload}.${sig}`;
}

export function openOAuthCookie(raw: string | undefined | null, secret: string, now = Date.now()): OAuthCookie | null {
  if (!raw || !secret) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const want = Buffer.from(b64url(createHmac("sha256", secret).update(`whop-oauth.${payload}`).digest()));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const c = JSON.parse(fromB64url(payload).toString("utf8")) as OAuthCookie;
    if (typeof c.s !== "string" || typeof c.v !== "string" || typeof c.n !== "string" || typeof c.exp !== "number") return null;
    if (now > c.exp) return null;
    if (c.i !== "login" && c.i !== "link") return null;
    return c;
  } catch {
    return null;
  }
}

/** constant-time comparison of two short strings */
export function sameString(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export interface Discovery {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  userinfo_endpoint: string;
  jwks_uri: string;
  id_token_signing_alg_values_supported?: string[];
}

/** the discovery document must name https endpoints on whop.com (anything else is refused) */
export function discoveryLooksRight(d: Partial<Discovery> | null | undefined): d is Discovery {
  if (!d) return false;
  const ok = (u: unknown) => typeof u === "string" && /^https:\/\/([a-z0-9-]+\.)*whop\.com(\/|$)/.test(u);
  return ok(d.issuer) && ok(d.authorization_endpoint) && ok(d.token_endpoint) && ok(d.userinfo_endpoint) && ok(d.jwks_uri);
}

/** scopes kept to the minimum the door needs: who arrived, and their (verified) email */
export const WHOP_SCOPES = "openid profile email";

export function authorizeUrl(d: Discovery, o: { clientId: string; redirectUri: string; state: string; nonce: string; challenge: string }): string {
  const q = new URLSearchParams({
    response_type: "code",
    client_id: o.clientId,
    redirect_uri: o.redirectUri,
    scope: WHOP_SCOPES,
    state: o.state,
    nonce: o.nonce,
    code_challenge: o.challenge,
    code_challenge_method: "S256",
  });
  return `${d.authorization_endpoint}?${q.toString()}`;
}

/** the token request body (JSON, as Whop's guide shows). The secret rides along only when one is configured (client_secret_post). */
export function tokenRequestBody(o: { code: string; redirectUri: string; clientId: string; verifier: string; clientSecret?: string }) {
  return {
    grant_type: "authorization_code",
    code: o.code,
    redirect_uri: o.redirectUri,
    client_id: o.clientId,
    code_verifier: o.verifier,
    ...(o.clientSecret ? { client_secret: o.clientSecret } : {}),
  };
}

export interface IdClaims { sub: string; iss: string; aud: string | string[]; exp: number; iat?: number; nonce?: string; email?: string; email_verified?: boolean; name?: string; preferred_username?: string }

export type IdTokenVerdict = { ok: true; claims: IdClaims } | { ok: false; reason: "shape" | "alg" | "key" | "signature" | "issuer" | "audience" | "expired" | "nonce" | "subject" };

/** verify an ES256 ID token against a JWKS (keys given), the issuer, our client id, the clock (60 s leeway) and the nonce */
export function verifyIdToken(token: string, o: { jwks: { keys: Jwk[] }; issuer: string; clientId: string; nonce: string; now?: number }): IdTokenVerdict {
  const parts = String(token ?? "").split(".");
  if (parts.length !== 3) return { ok: false, reason: "shape" };
  let header: { alg?: string; kid?: string };
  let claims: IdClaims;
  try {
    header = JSON.parse(fromB64url(parts[0]).toString("utf8"));
    claims = JSON.parse(fromB64url(parts[1]).toString("utf8"));
  } catch {
    return { ok: false, reason: "shape" };
  }
  if (header.alg !== "ES256") return { ok: false, reason: "alg" };
  const candidates = (o.jwks?.keys ?? []).filter((k) => k.kty === "EC" && (!header.kid || k.kid === header.kid) && (!k.alg || k.alg === "ES256"));
  if (candidates.length === 0) return { ok: false, reason: "key" };
  const data = Buffer.from(`${parts[0]}.${parts[1]}`);
  const sig = fromB64url(parts[2]);
  const good = candidates.some((jwk) => {
    try {
      const key = createPublicKey({ key: jwk as never, format: "jwk" });
      return cryptoVerify("sha256", data, { key, dsaEncoding: "ieee-p1363" }, sig);
    } catch {
      return false;
    }
  });
  if (!good) return { ok: false, reason: "signature" };
  if (claims.iss !== o.issuer) return { ok: false, reason: "issuer" };
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!aud.includes(o.clientId)) return { ok: false, reason: "audience" };
  const now = Math.floor((o.now ?? Date.now()) / 1000);
  if (typeof claims.exp !== "number" || claims.exp + 60 < now) return { ok: false, reason: "expired" };
  if (!sameString(claims.nonce, o.nonce)) return { ok: false, reason: "nonce" };
  if (!isWhopUserId(claims.sub)) return { ok: false, reason: "subject" };
  return { ok: true, claims };
}

export const isWhopUserId = (s: unknown): s is string => typeof s === "string" && /^user_[A-Za-z0-9]{4,64}$/.test(s);

/** the account a Whop arrival opens when no other account holds it: a mailbox that is never real, so no letter, no founder match */
export const whopPlaceholderEmail = (sub: string) => `${sub.toLowerCase()}@whop.reflectme.invalid`;
export const isWhopPlaceholderEmail = (email: string | null | undefined) => !!email && email.endsWith("@whop.reflectme.invalid");

/* ------------------------------------------------------------------ */
/*  ONE PERSON, ONE ACCOUNT — who a verified Whop arrival becomes.     */
/*  Never merged by email alone; never the founder.                    */
/* ------------------------------------------------------------------ */

export interface SignInFacts {
  intent: WhopIntent;
  sub: string;
  /** Whop's email (only trusted when email_verified) */
  email: string | null;
  emailVerified: boolean;
  /** the signed-in account at the callback (null when signed out or a guest) */
  session: { id: string; role: string | null; email: string } | null;
  /** the account this Whop id is already bound to */
  boundTo: { userId: string; role: string | null } | null;
  /** an existing account that already carries Whop's (verified) email */
  emailOwner: { id: string; role: string | null } | null;
  /** the account the link cookie was made for */
  cookieUser: string | null;
  founderEmail: string;
}

export type SignInDecision =
  | { kind: "sign_in"; userId: string }
  | { kind: "link"; userId: string }
  | { kind: "create" }
  | { kind: "refuse"; reason: "founder" | "linked_elsewhere" | "email_exists" | "session_changed" | "not_signed_in" };

export function decideWhopSignIn(f: SignInFacts): SignInDecision {
  const founderEmail = f.founderEmail.trim().toLowerCase();
  const email = (f.email ?? "").trim().toLowerCase();
  /* THE FOUNDER'S LOCK: Whop never opens, links to or creates the founder's account, whatever email it carries */
  if (f.boundTo?.role === "ADMIN") return { kind: "refuse", reason: "founder" };
  if (email && email === founderEmail) return { kind: "refuse", reason: "founder" };

  if (f.intent === "link") {
    if (!f.session) return { kind: "refuse", reason: "not_signed_in" };
    if (!f.cookieUser || f.cookieUser !== f.session.id) return { kind: "refuse", reason: "session_changed" };
    if (f.session.role === "ADMIN" || f.session.email.trim().toLowerCase() === founderEmail) return { kind: "refuse", reason: "founder" };
    if (f.boundTo && f.boundTo.userId !== f.session.id) return { kind: "refuse", reason: "linked_elsewhere" };
    return { kind: "link", userId: f.session.id };
  }

  if (f.boundTo) return { kind: "sign_in", userId: f.boundTo.userId };
  /* a new Whop arrival whose verified email already has an account: prove both — sign in there first, then link Whop */
  if (f.emailVerified && f.emailOwner) return { kind: "refuse", reason: "email_exists" };
  return { kind: "create" };
}

/** may this Whop link be removed: another way in must remain, and the sign-in must be recent (ownership re-proven) */
export function mayUnlink(o: { hasPassword: boolean; hasGoogle: boolean; email: string; sessionIssuedAt: number | null; now?: number; freshMs?: number }): { ok: true } | { ok: false; reason: "last_login" | "not_fresh" } {
  const other = (o.hasPassword && !isWhopPlaceholderEmail(o.email)) || o.hasGoogle;
  if (!other) return { ok: false, reason: "last_login" };
  const fresh = o.freshMs ?? 15 * 60 * 1000;
  if (!o.sessionIssuedAt || (o.now ?? Date.now()) - o.sessionIssuedAt > fresh) return { ok: false, reason: "not_fresh" };
  return { ok: true };
}

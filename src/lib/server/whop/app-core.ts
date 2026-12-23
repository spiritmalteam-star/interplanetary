/* ------------------------------------------------------------------ */
/*  THE WHOP APP'S OWN DOOR — who is looking at ReflectMe inside Whop. */
/*                                                                     */
/*  Whop renders an app inside an iframe on whop.com and attaches a    */
/*  short-lived JWT to every same-origin request in the                */
/*  `x-whop-user-token` header. It is checked here exactly as Whop's   */
/*  own published verifier does (@whop/api verifyUserToken): ES256     */
/*  with Whop's public key, issuer "urn:whopcom:exp-proxy", a single   */
/*  audience = our app id, a subject = the Whop user id. The current   */
/*  @whop/sdk does not ship that helper, so it lives here, pure.       */
/*  The token is only an identity for THIS request: it is never        */
/*  stored, never put in a URL and never turned into a session.        */
/* ------------------------------------------------------------------ */

import { createPublicKey, verify as cryptoVerify } from "node:crypto";

export const WHOP_USER_TOKEN_HEADER = "x-whop-user-token";
export const WHOP_USER_TOKEN_ISSUER = "urn:whopcom:exp-proxy";
/** Whop's public key for iframe user tokens, as published in Whop's own verifier (@whop/api). Overridable by WHOP_USER_TOKEN_JWK. */
export const WHOP_USER_TOKEN_JWK = '{"kty":"EC","x":"rz8a8vxvexHC0TLT91g7llOdDOsNuYiGEfic4Qhni-E","y":"zH0QblKYToexd5PEIMGXPVJS9AB5smKrW4S_TbiXrOs","crv":"P-256"}';

const fromB64url = (s: string) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");

export type UserTokenVerdict = { ok: true; whopUserId: string; appId: string } | { ok: false; reason: "missing" | "shape" | "alg" | "key" | "signature" | "issuer" | "audience" | "expired" | "subject" | "app_id_unset" };

export function verifyWhopUserToken(token: string | null | undefined, o: { appId: string; jwk?: string; now?: number }): UserTokenVerdict {
  if (!token) return { ok: false, reason: "missing" };
  /* no app id configured = no way to know the token was minted for US: refuse rather than accept any Whop app's token */
  if (!o.appId) return { ok: false, reason: "app_id_unset" };
  const parts = token.split(".");
  if (parts.length !== 3) return { ok: false, reason: "shape" };
  let header: { alg?: string };
  let claims: { iss?: unknown; aud?: unknown; sub?: unknown; exp?: unknown; nbf?: unknown };
  try {
    header = JSON.parse(fromB64url(parts[0]).toString("utf8"));
    claims = JSON.parse(fromB64url(parts[1]).toString("utf8"));
  } catch {
    return { ok: false, reason: "shape" };
  }
  if (header.alg !== "ES256") return { ok: false, reason: "alg" };
  let key;
  try {
    key = createPublicKey({ key: JSON.parse(o.jwk || WHOP_USER_TOKEN_JWK), format: "jwk" });
  } catch {
    return { ok: false, reason: "key" };
  }
  let good = false;
  try {
    good = cryptoVerify("sha256", Buffer.from(`${parts[0]}.${parts[1]}`), { key, dsaEncoding: "ieee-p1363" }, fromB64url(parts[2]));
  } catch {
    good = false;
  }
  if (!good) return { ok: false, reason: "signature" };
  if (claims.iss !== WHOP_USER_TOKEN_ISSUER) return { ok: false, reason: "issuer" };
  /* Whop's verifier refuses an array audience; so do we */
  if (typeof claims.aud !== "string" || claims.aud !== o.appId) return { ok: false, reason: "audience" };
  const now = Math.floor((o.now ?? Date.now()) / 1000);
  if (typeof claims.exp === "number" && claims.exp + 30 < now) return { ok: false, reason: "expired" };
  if (typeof claims.nbf === "number" && claims.nbf - 30 > now) return { ok: false, reason: "expired" };
  if (typeof claims.sub !== "string" || !/^user_[A-Za-z0-9]{4,64}$/.test(claims.sub)) return { ok: false, reason: "subject" };
  return { ok: true, whopUserId: claims.sub, appId: claims.aud };
}

/** ids Whop puts in the app's paths (validated before any use) */
export const isExperienceId = (s: unknown): s is string => typeof s === "string" && /^exp_[A-Za-z0-9]{4,64}$/.test(s);
export const isCompanyId = (s: unknown): s is string => typeof s === "string" && /^biz_[A-Za-z0-9]{4,64}$/.test(s);

/** where "Open the Mirror" goes: our own entrance, which signs in only when needed (no token, credential or membership in the URL) */
export const MIRROR_ENTRANCE = "https://www.reflectme.space/api/auth/whop/enter";

/** the access level Whop reports for a user on a resource */
export type AccessLevel = "admin" | "customer" | "no_access";
export function accessLevelOf(r: unknown): AccessLevel {
  const o = (r ?? {}) as { has_access?: unknown; access_level?: unknown };
  if (o.has_access !== true) return "no_access";
  return o.access_level === "admin" ? "admin" : o.access_level === "customer" ? "customer" : "no_access";
}

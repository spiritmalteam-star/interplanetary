import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

/* ------------------------------------------------------------------ */
/*  THE PASSAGE-KEEPERS — identity and the cosmic library.             */
/*                                                                     */
/*  THE FREE LAW: everything in the laboratory is free. There are      */
/*  no tiers, no keys, no daily thresholds — every world opens to      */
/*  every visitor.                                                     */
/*                                                                     */
/*  Security & privacy law of the Laboratory (the gentle guide):       */
/*  - passwords are stored ONLY as scrypt hashes (random salt,         */
/*    timing-safe comparison) — never in plain text, never logged;     */
/*  - sessions are signed httpOnly cookies (HMAC-SHA256), same-site;   */
/*  - anonymous visitors are remembered only by a random UUID cookie   */
/*    that carries no personal information at all — yet even their     */
/*    transmissions are kept in their own cosmic library, and when     */
/*    they later sign in, everything they made comes with them;        */
/*  - the cosmic library belongs to its one owner: every entry is      */
/*    written under the visitor's own id and read back only to them;   */
/*  - error messages never leak whether an email exists.               */
/*  The system grows gently and serves the people who trust it.        */
/* ------------------------------------------------------------------ */

export const SESSION_COOKIE = "mirror_session";
export const ANON_COOKIE = "mirror_anon";
const SESSION_DAYS = 30;

export type Tier = "crystalline" | "light";

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  /** The Google passage's own face, when one was carried in. */
  image?: string | null;
  tier: Tier;
  /** The database-bound role: "user" — or "ADMIN", the verified keeper.
   *  Never trusted from a request's own claim; only from the user row. */
  role?: string;
  /** How this passage was carved: "email" (password), "google" (the
   *  verified provider) or "anon" (the quiet cookie). */
  provider?: string;
  /** How THIS session was opened ("google" when the Google passage signed it).
   *  The founder's console opens only for a session opened through Google. */
  via?: "google" | "email" | "whop" | null;
  /** When this session was opened (ms) — present on sessions carved after the Whop door arrived; used to re-prove ownership. */
  issuedAt?: number | null;
  /** True when the mailbox was proven: Google vouches its own emails;
   *  email passages prove theirs by the verification letter. */
  emailVerified?: boolean;
  /** True when this identity is the anonymous cookie's quiet keeper. */
  anon?: boolean;
}

/* THE VERIFICATION GATE — an email-and-password passage that has not
   yet proven its mailbox stands at the door of the account features
   and the paid tools: the letter was sent, the click has not come.
   The gate speaks ONLY when a messenger is configured (without one
   there is no letter to answer — the account simply works, honestly);
   anonymous cookies and Google's own verified identities never wait. */
export function emailGateRequired(user: SessionUser): boolean {
  if (!process.env.RESEND_API_KEY) return false;
  if (user.anon || user.email.startsWith("anon:")) return false;
  if (user.emailVerified) return false;
  return user.provider === "email";
}

/* ---------------------------- the secret --------------------------- */

/*  Security law: the signing secret must NEVER be a public constant —
    this file lives in a public repository, and a known secret would
    let anyone forge a session cookie. In production the secret comes
    from AUTH_SECRET (set it in the Vercel vault). If it is missing,
    a random secret is minted per cold start: sessions simply rest
    (visitors sign in again) instead of the gates standing open.      */

const coldStartSecret = randomBytes(32).toString("hex");
let warnedAboutSecret = false;

function secret(): string {
  const fromEnv = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  if (process.env.NODE_ENV === "production" && !warnedAboutSecret) {
    warnedAboutSecret = true;
    console.warn(
      "[access] AUTH_SECRET is not set in production — minting a cold-start " +
        "secret. Sessions reset when instances sleep. Set AUTH_SECRET in the " +
        "environment vault for stable passages."
    );
  }
  return process.env.NODE_ENV === "production"
    ? coldStartSecret
    : "mirror-entity-laboratory-passage-secret";
}

/* THE STEADY SECRET'S OWN HAND — when the environment vault is silent
   (a deployment built before AUTH_SECRET was placed, or an instance
   whose cold boot missed the instrumentation carve), the shared row in
   PlatformConfig is read and injected into process.env so every sync
   reader (sign() included) wears the SAME secret as every other
   instance. Without this, a login could sign a passage with one
   instance's random secret and /api/auth/me on another instance could
   not read it back — the very "signed in, then asked again" complaint.
   Idempotent and cheap: it returns at once once the env speaks. */
let steadySecretDraw: Promise<void> | null = null;
export async function ensureSteadySecret(): Promise<void> {
  const existing = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "";
  if (existing.length >= 16) return; // the vault already speaks
  /* one draw at a time, and every caller waits for it: a second request
     arriving mid-draw must not go on to sign with the cold-start key */
  steadySecretDraw ??= drawSteadySecret().finally(() => {
    steadySecretDraw = null;
  });
  return steadySecretDraw;
}

async function drawSteadySecret(): Promise<void> {
  try {
    const { randomBytes } = await import("crypto");
    const KEY = "auth_secret";
    const row = await db.platformConfig.findUnique({ where: { key: KEY } });
    const fromVault =
      row && typeof row.value === "object" && row.value !== null && "secret" in row.value
        ? String((row.value as { secret: unknown }).secret)
        : "";
    let secret = fromVault;
    if (!secret || secret.length < 16) {
      /* no row yet — carve one. First carve wins on a cold-boot race:
         the upsert never rotates an existing value. */
      secret = randomBytes(32).toString("hex");
      await db.platformConfig.upsert({
        where: { key: KEY },
        update: {},
        create: { key: KEY, value: { secret }, updatedBy: "access:request" },
      });
    }
    if (secret.length >= 16) {
      process.env.AUTH_SECRET = secret;
      console.info(
        "[access] the steady secret was drawn from the shared vault — passages sign and read with one key across every instance."
      );
    }
  } catch (err) {
    /* THE RETRY LAW — a resting vault on one request must not lock this
       instance out of the shared key forever: the gate reopens so the
       very next request draws again. Before this law, a single database
       hiccup at cold boot pinned the instance to its cold-start secret,
       and every cookie signed by the vault failed here — the visitor
       signed in and was asked again (the persistence complaint). */
    console.warn(
      "[access] the shared secret was not reachable this request (the next request will draw again):",
      err instanceof Error ? err.message : err
    );
  }
}

/* --------------------------- passwords ----------------------------- */

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `s2:${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored) return false;
  const [scheme, salt, hash] = stored.split(":");
  if (scheme !== "s2" || !salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}

/* ---------------------------- sessions ----------------------------- */

function b64url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function sign(payload: string): string {
  return b64url(createHmac("sha256", secret()).update(payload).digest());
}

/** a key of its own for short-lived signed cookies (the Whop OAuth handoff), derived from the session secret — never the secret itself */
export function derivedCookieKey(purpose: string): string {
  return b64url(createHmac("sha256", secret()).update(`derived:${purpose}`).digest());
}

/** The signed passage carries its owner, the session version it was
 *  carved under and its own expiry — the cookie's life and the token's
 *  life are one and the same (30 days). */
export function createSessionToken(userId: string, version = 0, via?: SessionVia, issuedAt: number = Date.now()): string {
  const exp = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  /* t: when the session was opened (kept across renewals) — the house can ask for a recent sign-in before a sensitive change */
  const payload = b64url(JSON.stringify(via ? { uid: userId, v: version, exp, m: via, t: issuedAt } : { uid: userId, v: version, exp, t: issuedAt }));
  return `${payload}.${sign(payload)}`;
}

interface SessionTokenMeta {
  uid: string;
  v: number;
  exp: number;
  /** how the session was opened (signed inside the token, so it cannot be claimed) */
  m?: SessionVia;
  /** when the session was opened (absent on older tokens) */
  t?: number;
}

/** how a session was opened: Google, the password door, or Whop. Only "google" can ever be the founder's. */
export type SessionVia = "google" | "email" | "whop";

/* the token's own shape and the public meta are one shape */
export type SessionMeta = SessionTokenMeta;

function readSessionToken(token: string | undefined): SessionTokenMeta | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  /* timing-safe compare — a forged signature learns nothing from how long
     the door takes to say no */
  const expected = Buffer.from(sign(payload));
  const received = Buffer.from(sig);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return null;
  }
  try {
    const json = JSON.parse(
      Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8")
    ) as { uid?: string; v?: number; exp?: number; m?: unknown; t?: unknown };
    if (!json.uid || !json.exp || Date.now() > json.exp) return null;
    const m = json.m === "google" || json.m === "email" || json.m === "whop" ? json.m : undefined;
    const t = typeof json.t === "number" && Number.isFinite(json.t) ? json.t : undefined;
    return { uid: json.uid, v: typeof json.v === "number" ? json.v : 0, exp: json.exp, ...(m ? { m } : {}), ...(t ? { t } : {}) };
  } catch {
    return null;
  }
}

/* --------------------------- the keeper ---------------------------- */

/** The platform's one verified keeper — the deposit, the console's own
 *  hands, and a purse no paid door ever draws. The identity is bound in
 *  the DATABASE (User.role === "ADMIN"), never granted because a request
 *  merely carries the email. The env var only seeds the binding at boot. */
export function isKeeperFree(user: {
  email: string;
  role?: string | null;
}): boolean {
  if (user.email.startsWith("anon:")) return false;
  if (user.role === "ADMIN") return true;
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return Boolean(adminEmail) && user.email.toLowerCase() === adminEmail;
}

/** Boot-time binding: the ADMIN_EMAIL env var carves the role onto the
 *  matching user row, once, in the database. After that the row alone
 *  speaks — changing the env later neither grants nor revokes silently. */
export async function ensureAdminBinding(): Promise<void> {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!adminEmail) return;
  try {
    const user = await db.user.findUnique({ where: { email: adminEmail } });
    /* only a row whose Google identity was already bound (the founder's lock) — never by the email alone */
    if (user && user.role !== "ADMIN" && (user as { googleSub?: string | null }).googleSub) {
      await db.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
      console.info("[access] the keeper's role was bound in the database.");
    }
  } catch {
    /* the binding rests until the database wakes — the env fallback in
       isKeeperFree keeps the keeper served in the meantime */
  }
}

/* --------------------------- the way back -------------------------- */

/** The validated way back — only a same-origin path survives.
    Shared by the verify letter's links (register, resend, confirm). */
export function safeVerifyNext(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw) return null;
  let path = raw;
  try {
    path = decodeURIComponent(raw);
  } catch {
    /* an unreadable ride falls back to the raw words */
  }
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return null;
  if (/[a-z][a-z0-9+.-]*:/i.test(path)) return null; // scheme-like
  if (path.length > 512) return null;
  return path;
}

/* --------------------------- cookies ------------------------------- */

/** Whether cookies may wear the Secure flag: only when the request
 *  actually arrived over HTTPS (x-forwarded-proto), or the pinned APP_URL
 *  says the house stands behind TLS. A production build behind a plain
 *  HTTP proxy keeps working instead of silently dropping every session. */
export function requestIsSecure(req?: {
  headers: { get(name: string): string | null };
}): boolean {
  const proto = req?.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  if (process.env.APP_URL?.startsWith("https://")) return true;
  return process.env.NODE_ENV === "production";
}

export function setSessionCookie(
  res: NextResponse,
  userId: string,
  version = 0,
  req?: NextRequest,
  via?: SessionVia,
  issuedAt?: number
): void {
  res.cookies.set(SESSION_COOKIE, createSessionToken(userId, version, via, issuedAt), {
    httpOnly: true,
    sameSite: "lax",
    secure: requestIsSecure(req),
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

/* THE RENEWAL — a passage that is still being used should not grow old:
   when less than half its life remains, the greeting quietly lays a
   fresh 30-day stone (same version, same owner) so an active visitor is
   never asked to sign in mid-journey. The cookie's expiry and the
   token's expiry are carved together, as always. */
export function renewSessionCookie(
  res: NextResponse,
  meta: SessionMeta,
  req?: NextRequest
): void {
  const HALF_LIFE = (SESSION_DAYS * 24 * 60 * 60 * 1000) / 2;
  if (meta.exp - Date.now() > HALF_LIFE) return; // still young — nothing to do
  /* the renewal keeps the moment the session was opened (an older token without one stays without one) */
  setSessionCookie(res, meta.uid, meta.v, req, meta.m, meta.t ?? 0);
}

/* THE CONFUSING GHOSTS — an earlier deployment may have left a session
   cookie wearing a different dress: an insecure variant, or a
   parent-domain variant (Domain=reflectme.space). Browsers keep such
   variants side by side and send BOTH; the older one can arrive first
   and shadow the fresh signed passage. The expiry lines travel as raw
   Set-Cookie headers (the cookie jar keeps one entry per name, so
   four jar writes would have collapsed into one).

   TWO COMPANIONS, TWO LAWS:
   - clearForeignSessionCookies — the parent-domain variants alone.
     Safe beside a fresh login: their identity (Domain=reflectme.space)
     differs from the new host-only cookie, so the expiry never touches
     it. Laid down whenever a NEW passage is carved.
   - clearSessionCookie — every variant (host-only insecure and secure,
     parent-domain insecure and secure), for the sign-out, where no new
     cookie must survive. The host-only variants share the new cookie's
     identity, which is exactly why they are never used at login time —
     there, the fresh set itself overwrites them. */
function expiredSessionCookieLine(secure: boolean, domain?: string): string {
  const parts = [
    `${SESSION_COOKIE}=`,
    "Path=/",
    "Max-Age=0",
    "HttpOnly",
    "SameSite=Lax",
    ...(secure ? ["Secure"] : []),
    ...(domain ? [`Domain=${domain}`] : []),
  ];
  return parts.join("; ");
}

export function clearForeignSessionCookies(res: NextResponse): void {
  res.headers.append("set-cookie", expiredSessionCookieLine(false, "reflectme.space"));
  res.headers.append("set-cookie", expiredSessionCookieLine(true, "reflectme.space"));
}

export function clearSessionCookie(res: NextResponse): void {
  /* the jar first — every jar write re-serializes the response's
     set-cookie headers, so the raw variant-expiry lines below must
     always be appended AFTER the last jar write to survive */
  res.cookies.set("mirror_g_state", "", { httpOnly: true, path: "/", maxAge: 0 });
  res.cookies.set("mirror_g_next", "", { httpOnly: true, path: "/", maxAge: 0 });
  res.headers.append("set-cookie", expiredSessionCookieLine(false));
  res.headers.append("set-cookie", expiredSessionCookieLine(true));
  clearForeignSessionCookies(res);
}

/** Signature-and-expiry check only — no database. Returns the token's
 *  whole meta (owner, session version, expiry) so routes can tell a
 *  version-stale passage apart from a resting vault. */
export function readSessionMeta(req: NextRequest): SessionMeta | null {
  return readSessionToken(req.cookies.get(SESSION_COOKIE)?.value);
}

/* THE SECOND READING — a cookie that stands in the jar but fails the
   signature may have been carved under the SHARED vault secret by
   another instance, while this cold instance still speaks its own
   cold-start key. Before any route may say "signed out", the shared
   key is drawn once and the cookie is read again. A forged cookie
   fails both readings — nothing is weakened; a valid passage simply
   survives the cold-boot race instead of evaporating into a login
   button. */
export async function readSessionMetaWithRescue(
  req: NextRequest
): Promise<SessionMeta | null> {
  const meta = readSessionMeta(req);
  if (meta) return meta;
  const cookiePresent = Boolean(req.cookies.get(SESSION_COOKIE)?.value);
  const envSecret =
    process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "";
  if (!cookiePresent || envSecret.length >= 16) return null;
  await ensureSteadySecret();
  return readSessionMeta(req);
}

export async function getSessionUser(req: NextRequest): Promise<SessionUser | null> {
  /* the second reading first — a cookie the cold instance cannot vouch
     for gets one chance with the shared vault key before any
     "signed out" verdict falls */
  const meta = await readSessionMetaWithRescue(req);
  if (!meta) return null;
  try {
    const user = await db.user.findUnique({ where: { id: meta.uid } });
    if (!user) return null;
    /* THE SIGN-OUT LAW — a passage carved before the row's current
       session version no longer opens the door. Logout bumps the row's
       version in the durable shared database, so a sign-out is a true
       invalidation: every device, every tab, every copy of the cookie. */
    if (meta.v !== (user.sessionVersion ?? 0)) return null;
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      image: user.image ?? null,
      tier: user.tier === "light" ? "light" : "crystalline",
      role: user.role,
      provider: user.provider,
      via: meta.m ?? null,
      issuedAt: meta.t ?? null,
      emailVerified:
        Boolean(user.emailVerifiedAt) || user.provider === "google",
    };
  } catch (err) {
    /* the cloud without a database — a signed-in cookie is received
       but cannot be looked up; the visitor passes as anonymous */
    console.error(
      "[access] session lookup failed (database unreachable):",
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

/** Signature-and-expiry check only — no database. Lets a route tell
 *  "this browser holds a signed passage" apart from "signed out", so a
 *  resting vault never masquerades as a logged-out visitor. */
export function readSessionUid(req: NextRequest): string | null {
  return readSessionToken(req.cookies.get(SESSION_COOKIE)?.value)?.uid ?? null;
}

/* --------------------------- anonymous id -------------------------- */

/** Reads the anonymous id (a bare random UUID — no personal data). */
export function readAnonId(req: NextRequest): string | null {
  const raw = req.cookies.get(ANON_COOKIE)?.value;
  return raw && /^[\w-]{8,64}$/.test(raw) ? raw : null;
}

/** The email-shaped key under which an anonymous visitor's library rests. */
export function anonEmail(anonId: string): string {
  return `anon:${anonId}`;
}

/* --------------------------- the visitor --------------------------- */

export interface Visitor {
  /** The signed-in account — or the anonymous cookie's quiet keeper. */
  user: SessionUser;
  anonId: string;
  /** True when the anon cookie was minted on THIS request and must be
      attached to the response (see withAnonCookie). */
  freshAnon: boolean;
  /** Whether cookies may wear Secure on this request's own arrival. */
  secure: boolean;
}

/** Ids minted when the database rests (cloud without DATABASE_URL).
    Library writes recognise them and rest quietly instead of knocking. */
export const STATELESS_PREFIX = "stateless:";

/**
 * The free threshold. Every visitor passes — anonymous or signed in —
 * and every visitor carries an identity their cosmic library can rest on.
 * Anonymous visitors are given a User row keyed to their random cookie;
 * nothing personal is ever stored for them.
 *
 * When the database itself is unreachable (a cloud deployment without
 * DATABASE_URL), the visitor still passes — stateless. The mirror
 * answers; the library simply rests until a database arrives.
 */
export async function resolveVisitor(req: NextRequest): Promise<Visitor> {
  const secure = requestIsSecure(req);
  const signedIn = await getSessionUser(req);
  if (signedIn) {
    const anonId = readAnonId(req) ?? "";
    return { user: signedIn, anonId, freshAnon: false, secure };
  }

  const existing = readAnonId(req);
  const anonId = existing ?? randomUUID();
  try {
    const user = await db.user.upsert({
      where: { email: anonEmail(anonId) },
      create: { email: anonEmail(anonId), name: null, passwordHash: null, provider: "anon" },
      update: {},
    });
    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        tier: "crystalline",
        role: user.role,
        provider: "anon",
        emailVerified: false,
        anon: true,
      },
      anonId,
      freshAnon: !existing,
      secure,
    };
  } catch (err) {
    console.error(
      "[access] database unreachable — passing the visitor stateless:",
      err instanceof Error ? err.message : err
    );
    return {
      user: {
        id: `${STATELESS_PREFIX}${anonId}`,
        email: anonEmail(anonId),
        name: null,
        tier: "crystalline",
        provider: "anon",
        emailVerified: false,
        anon: true,
      },
      anonId,
      freshAnon: !existing,
      secure,
    };
  }
}

/** Attaches the freshly minted anon cookie to a response, if one is due. */
export function withAnonCookie<T extends Response>(res: T, visitor: Visitor): T {
  if (visitor.freshAnon) {
    (res as unknown as NextResponse).cookies.set(ANON_COOKIE, visitor.anonId, {
      httpOnly: true,
      sameSite: "lax",
      secure: visitor.secure,
      path: "/",
      maxAge: 365 * 24 * 60 * 60,
    });
  }
  return res;
}

/**
 * When a visitor signs in (or registers), everything their anonymous
 * cookie kept — every transmission, every book — comes with them.
 */
export async function mergeAnonLibrary(anonId: string | null | undefined, userId: string): Promise<void> {
  if (!anonId) return;
  try {
    const anonUser = await db.user.findUnique({ where: { email: anonEmail(anonId) } });
    if (!anonUser || anonUser.id === userId) return;
    await db.libraryEntry.updateMany({
      where: { userId: anonUser.id },
      data: { userId },
    });
    await db.user.delete({ where: { id: anonUser.id } }).catch(() => undefined);
  } catch (err) {
    console.error("[access] anon merge failed:", err);
  }
}

/* --------------------------- the library --------------------------- */

export type LibrarySector =
  | "observatory" // the main scopes — interplanetary & healing
  | "manifest" // the Mirror OS
  | "invent" // the Forge
  | "dreambook" // the Dream Book volumes
  | "quantum" // ParticleX — the quantum world
  | "evolvemed" // the evolutionary medical nexus
  | "artx"; // the atelier — Art X

/** Lays a transmission in its sector. Returns the entry's id. */
export async function saveLibrary(
  userId: string | null | undefined,
  sector: LibrarySector,
  title: string,
  excerpt: string,
  content: unknown,
  maxLen = 60000
): Promise<string | null> {
  if (!userId || userId.startsWith(STATELESS_PREFIX)) return null;
  try {
    const entry = await db.libraryEntry.create({
      data: {
        userId,
        sector,
        title: title.slice(0, 140) || "A transmission",
        excerpt: excerpt.slice(0, 280),
        content: JSON.stringify(content).slice(0, maxLen),
      },
    });
    return entry.id;
  } catch (err) {
    console.error("[access] library save failed:", err);
    return null;
  }
}

/** Keeps a saved transmission current — a book that grows, a thread that continues. */
export async function updateLibrary(
  userId: string | null | undefined,
  entryId: string | null | undefined,
  title: string,
  excerpt: string,
  content: unknown,
  maxLen = 60000
): Promise<void> {
  if (!userId || !entryId || userId.startsWith(STATELESS_PREFIX)) return;
  try {
    await db.libraryEntry.update({
      where: { id: entryId },
      data: {
        title: title.slice(0, 140) || "A transmission",
        excerpt: excerpt.slice(0, 280),
        content: JSON.stringify(content).slice(0, maxLen),
      },
    });
  } catch (err) {
    console.error("[access] library update failed:", err);
  }
}

/**
 * THE ONE VOLUME LAW — every past volume of a sector leaves the
 * database the moment a new one is asked for: the keeper's profile
 * library holds the LIVING volume alone, never an accumulation of
 * old drafts. Returns how many entries were erased.
 */
export async function deleteLibraryKind(
  userId: string | null | undefined,
  sector: LibrarySector
): Promise<number> {
  if (!userId || userId.startsWith(STATELESS_PREFIX)) return 0;
  try {
    const gone = await db.libraryEntry.deleteMany({ where: { userId, sector } });
    return gone.count;
  } catch (err) {
    console.error("[access] library erase failed:", err);
    return 0;
  }
}

/**
 * THE SHELF OF KEPT VOLUMES — a fresh conjuring no longer erases the
 * past. The newest volume of a sector stays the living one (the resume
 * flows keep their meaning); every older volume steps back into the
 * sector's own archive (`sector + "_archive"`), where the visitor's
 * history keeps it. The archive itself is bounded — the oldest beyond
 * `bound` finally leave the library so the keeping stays light.
 */
export async function archiveLibraryKind(
  userId: string | null | undefined,
  sector: LibrarySector,
  archiveSector: string,
  bound = 12
): Promise<void> {
  if (!userId || userId.startsWith(STATELESS_PREFIX)) return;
  try {
    const rows = await db.libraryEntry.findMany({
      where: { userId, sector },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    if (rows.length > 1) {
      await db.libraryEntry.updateMany({
        where: { id: { in: rows.slice(1).map((r) => r.id) } },
        data: { sector: archiveSector },
      });
    }
    const kept = await db.libraryEntry.findMany({
      where: { userId, sector: archiveSector },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    if (kept.length > bound) {
      await db.libraryEntry.deleteMany({
        where: { id: { in: kept.slice(bound).map((r) => r.id) } },
      });
    }
  } catch (err) {
    console.error("[access] library archive failed:", err);
  }
}

/* ------------------------- login rate limit ------------------------ */

const attempts = new Map<string, { count: number; resetAt: number }>();

export function loginAttemptsExceeded(email: string): boolean {
  const now = Date.now();
  const entry = attempts.get(email);
  if (!entry || now > entry.resetAt) {
    attempts.set(email, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 8;
}

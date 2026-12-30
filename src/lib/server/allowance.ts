import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { resolveVisitor, type Visitor } from "@/lib/server/access";
import { isAdminRequest } from "@/lib/server/admin";
import { getExchangeConfig, type ExchangeConfig } from "@/lib/server/exchange-config";
import { categoryOf, dayIn } from "@/lib/server/exchange-rules";
import { PLAN_ONLY, TASTE_SPENT_ONCE, TASTE_SPENT_TODAY, tasteCategory, tasteRule } from "@/lib/server/taste-core";
export { categoryOf, dayIn };

/* THE ALLOWANCE ENGINE (founder, 2026-12-13) — one place decides whether a question may be asked, for every door.
   · The founder: unlimited, never counted against an allowance.
   · A guest (not signed in): only the guest categories (Mirror and HealX by default), N free questions a day in each. A guest is
     counted twice — by their anonymous passage AND by their network (hashed, with a looser limit so people sharing a network are
     not punished) — so clearing cookies does not reset the day. Guests are never charged.
   · A member: N free questions a day in each standard category; paid-only categories (HyperX, Evolve Med, Akashic, Book) are
     outside the free allowance and continue on the existing credit path.
   Counters rise atomically and only while under the limit, so simultaneous requests cannot pass it. A question whose answer
   fails is given back (release). Every number comes from the founder's Exchange settings. */

export type Verdict =
  | { ok: true; as: "founder" | "free" | "credits"; remaining: number | null; release: () => Promise<void> }
  | { ok: false; status: number; code: "sign_in_required" | "guest_allowance_spent" | "member_allowance_spent" | "voice_closed" | "voice_needs_plan" | "trial_spent"; message: string };

const noop = async () => undefined;

/* THE FIRST ANSWER (founder, 2026-12-28) — a request this engine let through as a guest's free answer, with the visitor it was counted
   for: the meter behind the same door reads it (same request object), so the answer is neither refused nor charged, and the guest keeps
   the one passage that was counted. */
const firstAnswers = new WeakMap<object, Visitor>();
export const firstAnswerVisitor = (req: NextRequest): Visitor | undefined => firstAnswers.get(req);
/** the try this request took, given back when its answer fails after the stream has begun */
const tasteReleases = new WeakMap<object, () => Promise<void>>();
export const releaseTaste = async (req: NextRequest): Promise<void> => tasteReleases.get(req)?.();

function networkKey(req: NextRequest): string {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  const salt = process.env.SESSION_SECRET || process.env.NEXTAUTH_SECRET || "reflectme-allowance";
  return createHash("sha256").update(`${salt}|${ip}`).digest("base64url").slice(0, 24);
}

/** one step up the counter, only while it stays under the limit — atomic in the database */
export async function consume(subject: string, category: string, day: string, limit: number): Promise<boolean> {
  if (limit <= 0) return false;
  const table = db.allowanceCounter;
  await table.upsert({
    where: { subject_category_day: { subject, category, day } },
    create: { subject, category, day, count: 0 },
    update: {},
  });
  const r = await table.updateMany({ where: { subject, category, day, count: { lt: limit } }, data: { count: { increment: 1 } } });
  return r.count === 1;
}

export async function giveBack(subject: string, category: string, day: string): Promise<void> {
  await db.allowanceCounter.updateMany({ where: { subject, category, day, count: { gt: 0 } }, data: { count: { decrement: 1 } } }).catch(() => undefined);
}

async function countOf(subject: string, category: string, day: string): Promise<number> {
  const row = await db.allowanceCounter.findUnique({ where: { subject_category_day: { subject, category, day } } }).catch(() => null);
  return row?.count ?? 0;
}

/** the co-founder's session (Google + listed email): every question and the voice, unlimited — never the founder's console */
async function isCofounderRequest(req: NextRequest): Promise<boolean> {
  try {
    const { getSessionUser } = await import("@/lib/server/access");
    const { isCofounderSession } = await import("@/lib/server/cofounder");
    return isCofounderSession(await getSessionUser(req));
  } catch {
    return false;
  }
}

const isGuestVisitor = (u: Visitor["user"] | undefined): boolean => !u || !!u.anon || u.provider === "anon" || u.email.startsWith("anon:") || u.id.startsWith("stateless:");

/** does the visitor's own plan open this Mirror (then nothing here is counted) */
async function planOpens(u: Visitor["user"] | undefined, category: string): Promise<boolean> {
  if (!u || isGuestVisitor(u)) return false;
  const [{ orbTierFor }, { scopeOpenFor }] = await Promise.all([import("@/lib/server/orb-tier"), import("@/lib/orb/orb-profile")]);
  const tier = await orbTierFor(u);
  return category === "mirror" ? tier !== "free" : scopeOpenFor(tier, category === "aether-song" ? "aether" : category);
}

/** is the visitor without any plan (the narrator, the voice line and the pictures stay closed for them while the tries are on) */
export const withoutPlan = async (u: Visitor["user"]): Promise<boolean> => !(await planOpens(u, "mirror"));

/** THE FREE TRIES (founder, 2026-12-30): one try taken, for a visitor whose plan does not open this Mirror. null = the plan opens it.
    A guest is counted by passage and, looser and always by the day, by network, so people sharing one are not shut out for good. */
export async function takeTaste(req: NextRequest, category: string, conf: ExchangeConfig, visitor: Visitor): Promise<Verdict | null> {
  const u = visitor.user;
  if (await planOpens(u, category)) return null;
  const rule = tasteRule(category, conf);
  const guest = isGuestVisitor(u);
  const today = dayIn(conf.resetTimeZone);
  const day = rule.daily ? today : "once";
  const name = `taste:${category}`;
  const subject = guest ? `g:${visitor.anonId || u.id}` : `m:${u.id}`;
  const spent: Verdict = { ok: false, status: 429, code: "trial_spent", message: rule.daily ? TASTE_SPENT_TODAY : TASTE_SPENT_ONCE };
  try {
    if (!(await consume(subject, name, day, rule.limit))) return spent;
    const net = guest ? `n:${networkKey(req)}` : null;
    if (net && !(await consume(net, name, today, rule.limit * 3))) {
      await giveBack(subject, name, day);
      return { ...spent, message: TASTE_SPENT_TODAY };
    }
    const left = Math.max(0, rule.limit - (await countOf(subject, name, day)));
    firstAnswers.set(req, visitor);
    let given = false; // several hands may give the same try back; it returns once
    const release = async () => {
      if (given) return;
      given = true;
      await giveBack(subject, name, day);
      if (net) await giveBack(net, name, today);
    };
    tasteReleases.set(req, release);
    return { ok: true, as: "free", remaining: left, release };
  } catch {
    /* the counters rest: an answer in words is let through, nothing is charged */
    firstAnswers.set(req, visitor);
    return { ok: true, as: "free", remaining: null, release: noop };
  }
}

/** the picture doors that stand outside the meter: closed without a plan while the tries are on. null = go on */
export async function picturesClosed(visitor: Visitor): Promise<NextResponse | null> {
  if (!(await getExchangeConfig()).freeTaste || !(await withoutPlan(visitor.user))) return null;
  return NextResponse.json({ error: PLAN_ONLY.illustrate, code: "needs_plan" }, { status: 403, headers: { "cache-control": "no-store" } });
}

/** may this question be asked? (a text question in one category) */
export async function decideQuestion(req: NextRequest, category: string, cfg?: ExchangeConfig, asked: string = category): Promise<Verdict> {
  const conf = cfg ?? (await getExchangeConfig());
  if (await isAdminRequest(req)) return { ok: true, as: "founder", remaining: null, release: noop };
  if (await isCofounderRequest(req)) return { ok: true, as: "founder", remaining: null, release: noop };
  const visitor = await resolveVisitor(req).catch(() => null);
  if (conf.freeTaste && visitor) {
    const taste = await takeTaste(req, tasteCategory(asked, req.nextUrl?.pathname === "/api/transmission"), conf, visitor);
    if (taste) return taste;
  }
  const u = visitor?.user;
  const guest = !u || u.anon || u.provider === "anon" || u.id.startsWith("stateless:");
  const day = dayIn(conf.resetTimeZone);
  try {
    if (guest) {
      const first = conf.openToMembers && !!visitor && category === "mirror" && req.nextUrl?.pathname === "/api/transmission" && conf.guestFirstAnswers > 0;
      if (conf.openToMembers && !first)
        return { ok: false, status: 401, code: "sign_in_required", message: "Sign in or create a free account to ask the Mirror." };
      if (!first && !conf.guestCategories.includes(category))
        return { ok: false, status: 401, code: "sign_in_required", message: "Sign in to enter this scope — it is free." };
      const limit = first ? conf.guestFirstAnswers : conf.guestDailyAllowancePerEligibleCategory;
      const passage = `g:${visitor?.anonId || u?.id || "none"}`;
      const net = `n:${networkKey(req)}`;
      if (!(await consume(passage, category, day, limit)))
        return { ok: false, status: 429, code: "guest_allowance_spent", message: "Today's free questions here are used. Sign in to continue — it is free." };
      if (!(await consume(net, category, day, limit * 3))) {
        await giveBack(passage, category, day);
        return { ok: false, status: 429, code: "guest_allowance_spent", message: "Today's free questions here are used. Sign in to continue — it is free." };
      }
      const left = Math.max(0, limit - (await countOf(passage, category, day)));
      if (first && visitor) firstAnswers.set(req, visitor);
      return { ok: true, as: "free", remaining: left, release: async () => (await giveBack(passage, category, day), await giveBack(net, category, day)) };
    }
    /* members: paid-only categories continue on the existing credit path; the rest draw on the day's free allowance */
    if (conf.paidOnlyCategories.includes(category)) return { ok: true, as: "credits", remaining: 0, release: noop };
    const limit = conf.memberDailyAllowancePerEligibleCategory;
    const subject = `m:${u!.id}`;
    if (!(await consume(subject, category, day, limit)))
      return { ok: false, status: 429, code: "member_allowance_spent", message: "Today's free questions in this scope are used; they renew tomorrow." };
    const left = Math.max(0, limit - (await countOf(subject, category, day)));
    return { ok: true, as: "free", remaining: left, release: () => giveBack(subject, category, day) };
  } catch {
    if (guest && conf.openToMembers)
      return { ok: false, status: 401, code: "sign_in_required", message: "Sign in or create a free account to ask the Mirror." };
    /* the counters rest (the database is waking): the question is let through rather than refusing everyone */
    return { ok: true, as: guest ? "free" : "credits", remaining: null, release: noop };
  }
}

/** voice: members only (the founder always), and only while the founder keeps it open for members */
export async function decideVoice(req: NextRequest): Promise<Verdict> {
  if (await isAdminRequest(req)) return { ok: true, as: "founder", remaining: null, release: noop };
  if (await isCofounderRequest(req)) return { ok: true, as: "founder", remaining: null, release: noop };
  const conf = await getExchangeConfig();
  const visitor = await resolveVisitor(req).catch(() => null);
  const u = visitor?.user;
  const guest = !u || u.anon || u.provider === "anon" || u.id.startsWith("stateless:");
  if (guest) return { ok: false, status: 401, code: "sign_in_required", message: "Sign in to speak with the Mirror — it is free." };
  if (conf.freeTaste && (await withoutPlan(u!))) return { ok: false, status: 403, code: "voice_needs_plan", message: "Speaking with this Mirror opens with membership. You can still write to it." };
  if (!conf.registeredVoiceEnabled) return { ok: false, status: 403, code: "voice_closed", message: "The voice is resting just now." };
  return { ok: true, as: "credits", remaining: null, release: noop };
}

type Handler = (req: NextRequest, ...rest: never[]) => Promise<Response>;

/** wraps a question door: decides first (from a copy of the body), answers the refusal plainly, gives the question back if the
    answer itself failed */
export function gateQuestion<H extends Handler>(pick: (body: Record<string, unknown> | null) => string, handler: H): H {
  const gated = async (req: NextRequest, ...rest: never[]) => {
    const body = (await req
      .clone()
      .json()
      .catch(() => null)) as Record<string, unknown> | null;
    const verdict = await decideQuestion(req, categoryOf(pick(body)), undefined, pick(body));
    if (!verdict.ok)
      return Response.json({ error: verdict.message, code: verdict.code }, { status: verdict.status, headers: { "cache-control": "no-store" } });
    const res = await handler(req, ...rest);
    if (res.status >= 400) await verdict.release();
    if (verdict.remaining !== null) res.headers.set("x-free-remaining", String(verdict.remaining));
    return res;
  };
  return gated as H;
}

/** wraps the voice door */
export function gateVoice<H extends Handler>(handler: H): H {
  const gated = async (req: NextRequest, ...rest: never[]) => {
    const verdict = await decideVoice(req);
    if (!verdict.ok)
      return Response.json({ error: verdict.message, code: verdict.code }, { status: verdict.status, headers: { "cache-control": "no-store" } });
    return handler(req, ...rest);
  };
  return gated as H;
}

/** the external API's own switch (founder's Exchange settings): closed means every external call is refused plainly */
export function gateApi<H extends Handler>(handler: H): H {
  const gated = async (req: NextRequest, ...rest: never[]) => {
    const conf = await getExchangeConfig();
    if (!conf.apiEnabled)
      return Response.json({ error: { type: "api_closed", message: "The ReflectMe API is closed just now." } }, { status: 503, headers: { "cache-control": "no-store" } });
    return handler(req, ...rest);
  };
  return gated as H;
}

/** a door whose engine may be Gemini (images): closed to outside callers until the founder allows it */
export function gateExternalGemini<H extends Handler>(handler: H): H {
  const gated = async (req: NextRequest, ...rest: never[]) => {
    const conf = await getExchangeConfig();
    if (!conf.externalGeminiAllowed)
      return Response.json(
        { error: { type: "unavailable", message: "This capability is not offered to outside callers yet." } },
        { status: 503, headers: { "cache-control": "no-store" } }
      );
    return handler(req, ...rest);
  };
  return gated as H;
}

import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { getSessionUser, requestIsSecure } from "@/lib/server/access";
import { studioEnabled, studioKey, studioRole, type StudioRole } from "@/lib/server/studio/server";
import { checkAuthorize, mint, read } from "@/lib/server/studio/tokens";

/* ------------------------------------------------------------------ */
/*  /api/studio/oauth/authorize — the founder's Allow page.             */
/*  GET: checks the request (registered Claude callback, PKCE S256),    */
/*  keeps it in a signed 10-minute cookie, sends a visitor without a    */
/*  Google session through the house's own Google sign-in, then shows   */
/*  "Allow Claude?" to the founder or a co-founder — and to no one else.*/
/*  POST: the Allow button (its own signed proof, bound to this user    */
/*  and this request) → a 5-minute PKCE-bound code back to Claude.      */
/* ------------------------------------------------------------------ */

export const dynamic = "force-dynamic";

const PENDING = "me_studio_pending";
const SELF = "/api/studio/oauth/authorize";
type Pending = { c: string; r: string; ch: string; s: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const hash = (s: string) => createHash("sha256").update(s).digest("base64url");

function page(title: string, inner: string, status = 200): NextResponse {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#05060d;color:#eef0ff;font:16px/1.5 system-ui,-apple-system,Segoe UI,sans-serif}
.card{max-width:420px;margin:24px;padding:32px;border-radius:20px;background:#0f1124;border:1px solid #2a2d52}
h1{font-size:22px;margin:0 0 12px}p{margin:0 0 14px;color:#c9ccef}.who{color:#fff;font-weight:600}
ul{margin:0 0 18px;padding-left:20px;color:#c9ccef}button,a.btn{display:inline-block;font:inherit;padding:12px 20px;border-radius:999px;border:0;cursor:pointer;text-decoration:none;margin-right:8px}
.allow{background:#cfd8ff;color:#0b0d1e;font-weight:700}.deny{background:transparent;color:#c9ccef;border:1px solid #2a2d52}</style></head>
<body><main class="card">${inner}</main></body></html>`;
  return new NextResponse(html, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "DENY" } });
}

function back(p: Pending, params: Record<string, string>): NextResponse {
  const u = new URL(p.r);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  if (p.s) u.searchParams.set("state", p.s);
  const to = u.toString();
  /* a page that moves on by itself: a form's redirect to another site would meet the house's form-action 'self' */
  const res = page("Returning to Claude", `<h1>Returning to Claude…</h1><p><a class="btn allow" href="${esc(to)}">Continue</a></p><meta http-equiv="refresh" content="0;url=${esc(to)}">`);
  res.cookies.set(PENDING, "", { path: SELF, maxAge: 0 });
  return res;
}

type Who = { kind: "ok"; id: string; email: string; role: StudioRole; sessionVersion: number } | { kind: "refused"; email: string };

async function who(req: NextRequest): Promise<Who | null> {
  const user = await getSessionUser(req).catch(() => null);
  if (!user || user.via !== "google") return null;
  const row = await db.user.findUnique({ where: { id: user.id }, select: { id: true, email: true, role: true, googleSub: true, sessionVersion: true } }).catch(() => null);
  const role = studioRole(row);
  return row && role ? { kind: "ok", id: row.id, email: row.email, role, sessionVersion: row.sessionVersion ?? 0 } : { kind: "refused", email: user.email };
}

export async function GET(req: NextRequest) {
  if (!studioEnabled()) return page("M.E. Studio", "<h1>M.E. Studio is switched off</h1><p>The founder can switch it on in Vercel (ME_STUDIO_ENABLED).</p>", 503);
  const key = await studioKey();
  const q = Object.fromEntries(req.nextUrl.searchParams.entries());
  let pendingPass = req.cookies.get(PENDING)?.value ?? null;
  if (q.client_id || q.response_type) {
    const c = checkAuthorize(key, q);
    if (!c.ok) return page("M.E. Studio", `<h1>This connection request is not valid</h1><p>${esc(c.error)}</p>`, 400);
    pendingPass = mint(key, "pending", { c: c.client, r: c.redirect, ch: c.challenge, s: c.state } satisfies Pending);
  }
  const pending = read<Pending>(key, "pending", pendingPass);
  if (!pending) return page("M.E. Studio", "<h1>This request has expired</h1><p>Start the connection again from Claude.</p>", 400);
  const cookie = { httpOnly: true, secure: requestIsSecure(req), sameSite: "lax" as const, path: SELF, maxAge: 600 };

  const me = await who(req);
  if (!me) {
    /* through the house's own Google sign-in, then back here (the request waits in the signed cookie) */
    const res = NextResponse.redirect(new URL(`/api/auth/google?next=${encodeURIComponent(SELF)}`, req.nextUrl.origin));
    res.cookies.set(PENDING, pendingPass!, cookie);
    return res;
  }
  if (me.kind === "refused") {
    const res = page("M.E. Studio", `<h1>Not available for this account</h1><p>M.E. Studio is for the ReflectMe founders only. <span class="who">${esc(me.email)}</span> cannot connect it.</p>`, 403);
    res.cookies.set(PENDING, "", { path: SELF, maxAge: 0 });
    return res;
  }
  const consent = mint(key, "consent", { uid: me.id, ph: hash(pendingPass!) });
  const res = page(
    "Allow Claude?",
    `<h1>Allow Claude to use M.E.?</h1>
<p>Signed in as <span class="who">${esc(me.email)}</span> (${me.role === "founder" ? "founder" : "co-founder"}).</p>
<p>Claude will be able to:</p><ul><li>ask every world of M.E. on your account</li><li>search the Codex and read its profiles</li><li>paint illustrations</li></ul>
<p>${me.role === "founder" ? "It cannot open the founder console, the finances or any setting." : "It cannot open founder data or change any setting."} Sign out everywhere to disconnect it at any time.</p>
<form method="post" action="${SELF}"><input type="hidden" name="consent" value="${esc(consent)}">
<button class="allow" name="decision" value="allow" type="submit">Allow</button><button class="deny" name="decision" value="deny" type="submit">Cancel</button></form>`
  );
  res.cookies.set(PENDING, pendingPass!, cookie);
  return res;
}

export async function POST(req: NextRequest) {
  if (!studioEnabled()) return page("M.E. Studio", "<h1>M.E. Studio is switched off</h1>", 503);
  const key = await studioKey();
  const pendingPass = req.cookies.get(PENDING)?.value ?? null;
  const pending = read<Pending>(key, "pending", pendingPass);
  const form = await req.formData().catch(() => null);
  const consent = read<{ uid?: string; ph?: string }>(key, "consent", String(form?.get("consent") ?? ""));
  if (!pending || !consent || consent.ph !== hash(pendingPass!)) return page("M.E. Studio", "<h1>This request has expired</h1><p>Start the connection again from Claude.</p>", 400);
  const me = await who(req);
  if (!me || me.kind === "refused" || me.id !== consent.uid) return page("M.E. Studio", "<h1>Not available for this account</h1>", 403);
  if (form?.get("decision") !== "allow") return back(pending, { error: "access_denied" });
  console.log(JSON.stringify({ kind: "studio_authorized", role: me.role }));
  const code = mint(key, "code", { uid: me.id, v: me.sessionVersion, c: pending.c, r: pending.r, ch: pending.ch });
  return back(pending, { code });
}

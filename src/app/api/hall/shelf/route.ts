import { NextRequest, NextResponse } from "next/server";
import { resolveVisitor } from "@/lib/server/access";
import { rateLimitShared } from "@/lib/server/rate-limit";
import { db } from "@/lib/db";

/* /api/hall/shelf — THE VISITOR'S OWN SHELF (founder, 2026-12-13)
   A signed-in visitor's conversations with the Mirror (kind=chats) and learning trees (kind=trees), kept so nothing is lost
   between devices. Owner-bound always: only the visitor's own rows are listed, read, written or removed. A guest keeps these on
   their own device (the browser) and is answered 401 here. Nothing on this shelf is ever read to feed the Mirror.

   GET  ?kind=chats|trees            → { items: [{ id, scope, title, updatedAt }] } (newest first)
   GET  ?kind=…&id=…                 → { item: { id, scope, title, updatedAt, payload } }
   POST { kind, id?, scope, title, payload }  → { id }   (payload: chats → turns[], trees → nodes[])
   DELETE ?kind=…&id=…               → { ok: true } */

export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" };
const MAX_BYTES = 600_000;
const MAX_ITEMS = { chats: 300, trees: 400 } as const;
type Kind = keyof typeof MAX_ITEMS;

const kindOf = (v: unknown): Kind | null => (v === "chats" || v === "trees" ? v : null);
const scopeOf = (v: unknown) => (typeof v === "string" && /^[a-z]{2,24}$/.test(v) ? v : "mirror");

async function owner(req: NextRequest): Promise<string | null> {
  const visitor = await resolveVisitor(req).catch(() => null);
  const u = visitor?.user;
  if (!u || u.anon || u.provider === "anon" || u.id.startsWith("stateless:")) return null;
  return u.id;
}

const unauth = () => NextResponse.json({ error: "Sign in to keep your shelf across devices." }, { status: 401, headers: noStore });

/** a conversation turn or a tree node, cleaned to plain text fields with caps */
function cleanPayload(kind: Kind, raw: unknown): unknown[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_ITEMS[kind]) return null;
  const out: unknown[] = [];
  for (const x of raw) {
    if (!x || typeof x !== "object") return null;
    const r = x as Record<string, unknown>;
    if (kind === "chats") {
      if (r.role !== "you" && r.role !== "mirror") return null;
      if (typeof r.text !== "string") return null;
      out.push({ role: r.role, text: r.text.slice(0, 12_000), at: typeof r.at === "number" ? r.at : 0 });
    } else {
      if (typeof r.id !== "string" || r.id.length > 40) return null;
      out.push({
        id: r.id,
        parent: typeof r.parent === "string" ? r.parent.slice(0, 40) : null,
        kind: r.kind === "topic" || r.kind === "group" ? r.kind : "grown",
        via: typeof r.via === "string" ? r.via.slice(0, 400) : "",
        title: typeof r.title === "string" ? r.title.slice(0, 160) : "",
        answer: typeof r.answer === "string" ? r.answer.slice(0, 4000) : "",
        questions: Array.isArray(r.questions) ? r.questions.filter((q) => typeof q === "string").slice(0, 6).map((q) => (q as string).slice(0, 300)) : [],
      });
    }
  }
  return JSON.stringify(out).length <= MAX_BYTES ? out : null;
}

export async function GET(req: NextRequest) {
  const kind = kindOf(req.nextUrl.searchParams.get("kind"));
  if (!kind) return NextResponse.json({ error: "Unknown shelf." }, { status: 400, headers: noStore });
  const userId = await owner(req);
  if (!userId) return unauth();
  const id = req.nextUrl.searchParams.get("id");
  try {
    if (id) {
      const row =
        kind === "chats"
          ? await db.hallChat.findFirst({ where: { id, userId } })
          : await db.branchTree.findFirst({ where: { id, userId } });
      if (!row) return NextResponse.json({ error: "Not found." }, { status: 404, headers: noStore });
      const payload = kind === "chats" ? (row as { turns: unknown }).turns : (row as { nodes: unknown }).nodes;
      return NextResponse.json({ item: { id: row.id, scope: row.scope, title: row.title, updatedAt: row.updatedAt, payload } }, { headers: noStore });
    }
    const select = { id: true, scope: true, title: true, updatedAt: true } as const;
    const items =
      kind === "chats"
        ? await db.hallChat.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, take: 80, select })
        : await db.branchTree.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, take: 80, select });
    return NextResponse.json({ items }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "The shelf rests just now." }, { status: 503, headers: noStore });
  }
}

export async function POST(req: NextRequest) {
  const userId = await owner(req);
  if (!userId) return unauth();
  const rl = await rateLimitShared(`hall:shelf:${userId}`, { limit: 60, windowMs: 60_000 });
  if (!rl.ok) return NextResponse.json({ error: "One breath." }, { status: 429, headers: noStore });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const kind = kindOf(body?.kind);
  if (!kind) return NextResponse.json({ error: "Unknown shelf." }, { status: 400, headers: noStore });
  const payload = cleanPayload(kind, body?.payload);
  if (!payload) return NextResponse.json({ error: "Too large or malformed." }, { status: 413, headers: noStore });
  const title = (typeof body?.title === "string" ? body.title : "").trim().slice(0, 140) || "Untitled";
  const scope = scopeOf(body?.scope);
  const id = typeof body?.id === "string" && body.id.length <= 40 ? body.id : null;
  try {
    if (kind === "chats") {
      const own = id ? await db.hallChat.findFirst({ where: { id, userId }, select: { id: true } }) : null;
      const row = own
        ? await db.hallChat.update({ where: { id: own.id }, data: { title, scope, turns: payload as object[] } })
        : await db.hallChat.create({ data: { userId, title, scope, turns: payload as object[] } });
      return NextResponse.json({ id: row.id }, { headers: noStore });
    }
    const own = id ? await db.branchTree.findFirst({ where: { id, userId }, select: { id: true } }) : null;
    const row = own
      ? await db.branchTree.update({ where: { id: own.id }, data: { title, scope, nodes: payload as object[] } })
      : await db.branchTree.create({ data: { userId, title, scope, nodes: payload as object[] } });
    return NextResponse.json({ id: row.id }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "The shelf rests just now." }, { status: 503, headers: noStore });
  }
}

export async function DELETE(req: NextRequest) {
  const kind = kindOf(req.nextUrl.searchParams.get("kind"));
  const id = req.nextUrl.searchParams.get("id");
  if (!kind || !id) return NextResponse.json({ error: "Unknown shelf." }, { status: 400, headers: noStore });
  const userId = await owner(req);
  if (!userId) return unauth();
  try {
    if (kind === "chats") await db.hallChat.deleteMany({ where: { id, userId } });
    else await db.branchTree.deleteMany({ where: { id, userId } });
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "The shelf rests just now." }, { status: 503, headers: noStore });
  }
}

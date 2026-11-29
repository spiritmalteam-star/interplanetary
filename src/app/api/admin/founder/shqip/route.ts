import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdminRequest } from "@/lib/server/admin";
import { getSessionUser } from "@/lib/server/access";
import {
  parseShqipEntryInput,
  invalidateShqipCache,
  shqipRepository,
  shqipStatus,
} from "@/lib/server/shqip";

/* GET/POST /api/admin/founder/shqip — the Shqip linguistic repositories
   (ZAI-27, master directive §21). Founder-only (404 to everyone else).
   GET lists entries (filter by repository / status / q, newest first).
   POST creates one entry — a founder correction of a weak Albanian answer
   arrives here with source="correction"; nothing is hard-deleted anywhere
   (retirement is PATCH status=RETIRED), so the correction trail survives. */
export const dynamic = "force-dynamic";
const NO_STORE = { "cache-control": "private, no-store" };
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404, headers: NO_STORE });

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return notFound();
  const { searchParams } = new URL(req.url);
  const repository = shqipRepository(searchParams.get("repository"));
  const status = shqipStatus(searchParams.get("status"));
  const q = (searchParams.get("q") ?? "").trim().slice(0, 120);
  const takeRaw = Number(searchParams.get("take") ?? 200);
  const take = Number.isInteger(takeRaw) && takeRaw > 0 && takeRaw <= 500 ? takeRaw : 200;
  const rows = await db.shqipEntry.findMany({
    where: {
      ...(repository ? { repository } : {}),
      ...(status ? { status } : {}),
      ...(q
        ? {
            OR: [
              { term: { contains: q } },
              { content: { contains: q } },
              { keywords: { contains: q.toLowerCase() } },
            ],
          }
        : {}),
    },
    orderBy: { updatedAt: "desc" },
    take,
  });
  const counts = await db.shqipEntry.groupBy({
    by: ["repository", "status"],
    _count: { _all: true },
  });
  return NextResponse.json({ entries: rows, counts }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return notFound();
  const user = await getSessionUser(req);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const parsed = parseShqipEntryInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400, headers: NO_STORE });
  }
  const value = parsed.value;
  const approved = value.status === "APPROVED";
  const entry = await db.shqipEntry.create({
    data: {
      repository: value.repository,
      term: value.term,
      content: value.content,
      guidance: value.guidance,
      exampleSq: value.exampleSq,
      exampleEn: value.exampleEn,
      source: value.source,
      status: value.status,
      enteredBy: user?.email ?? "unknown",
      keywords: value.keywords,
      ...(approved ? { approvedAt: new Date(), approvedBy: user?.email ?? "unknown" } : {}),
    },
  });
  invalidateShqipCache();
  return NextResponse.json({ entry }, { status: 201, headers: NO_STORE });
}

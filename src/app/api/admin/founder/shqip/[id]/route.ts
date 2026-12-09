import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdminRequest } from "@/lib/server/admin";
import { getSessionUser } from "@/lib/server/access";
import {
  parseShqipEntryInput,
  invalidateShqipCache,
  shqipStatus,
} from "@/lib/server/shqip";

/* PATCH /api/admin/founder/shqip/[id] — the founder's own hand on one entry.
   Approve (status=APPROVED stamps approvedAt/By), retire (status=RETIRED —
   never a hard delete, the correction trail survives), or edit any field.
   Founder-only (404 to everyone else). */
export const dynamic = "force-dynamic";
const NO_STORE = { "cache-control": "private, no-store" };
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404, headers: NO_STORE });

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminRequest(req))) return notFound();
  const { id } = await params;
  const user = await getSessionUser(req);
  const existing = await db.shqipEntry.findUnique({ where: { id } });
  if (!existing) return notFound();
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;

  const data: Record<string, unknown> = {};

  const wantsStatus =
    body && Object.prototype.hasOwnProperty.call(body, "status");
  if (wantsStatus) {
    const status = shqipStatus(body?.status);
    if (!status) {
      return NextResponse.json(
        { error: "status must be PROPOSED | APPROVED | RETIRED" },
        { status: 400, headers: NO_STORE }
      );
    }
    data.status = status;
    if (status === "APPROVED") {
      data.approvedAt = existing.approvedAt ?? new Date();
      data.approvedBy = existing.approvedBy ?? user?.email ?? "unknown";
    }
  }

  /* Field edits ride the same validator as creation; absent fields keep
     their current value. */
  if (body && Object.keys(body).some((k) => k !== "status")) {
    const merged = {
      repository: body?.repository ?? existing.repository,
      term: body?.term ?? existing.term,
      content: body?.content ?? existing.content,
      guidance: body?.guidance ?? existing.guidance,
      exampleSq: body?.exampleSq ?? existing.exampleSq,
      exampleEn: body?.exampleEn ?? existing.exampleEn,
      source: body?.source ?? existing.source,
      keywords: body?.keywords ?? existing.keywords,
    };
    const parsed = parseShqipEntryInput(merged as Record<string, unknown>);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400, headers: NO_STORE });
    }
    const v = parsed.value;
    Object.assign(data, {
      repository: v.repository,
      term: v.term,
      content: v.content,
      guidance: v.guidance,
      exampleSq: v.exampleSq,
      exampleEn: v.exampleEn,
      keywords: v.keywords,
    });
  }

  const entry = await db.shqipEntry.update({ where: { id }, data });
  invalidateShqipCache();
  return NextResponse.json({ entry }, { headers: NO_STORE });
}

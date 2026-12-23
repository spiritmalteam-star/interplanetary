import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { resolveVisitor } from "@/lib/server/access";

/* GET /api/hyperx/research/[id] — the research's own state, or (?download=1) the PDF itself, as a file to save.
   Only the visitor who asked for it can read it. The PDF is never rendered inline. */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const visitor = await resolveVisitor(req);
  const job = await db.processJob.findUnique({ where: { id } }).catch(() => null);
  if (!job || job.kind !== "hyperx-research" || job.userId !== visitor.user.id) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const result = job.result ? (JSON.parse(job.result) as { libraryId?: string; filename?: string; title?: string }) : null;
  if (req.nextUrl.searchParams.get("download") !== "1") {
    return NextResponse.json({ status: job.status, progress: job.progress, stage: job.stage, error: job.error, title: result?.title ?? null, ready: job.status === "done" }, { headers: { "cache-control": "no-store" } });
  }
  if (job.status !== "done" || !result?.libraryId) return NextResponse.json({ error: "Not ready yet." }, { status: 409 });
  const entry = await db.libraryEntry.findUnique({ where: { id: result.libraryId } }).catch(() => null);
  if (!entry || entry.userId !== visitor.user.id) return NextResponse.json({ error: "Not found." }, { status: 404 });
  let pdf = "";
  try { pdf = String((JSON.parse(entry.content) as { pdf?: string }).pdf ?? ""); } catch { /* unreadable */ }
  if (!pdf) return NextResponse.json({ error: "The file could not be read." }, { status: 410 });
  const name = (result.filename || "HyperX Research.pdf").replace(/["\\\r\n]/g, "");
  return new NextResponse(new Uint8Array(Buffer.from(pdf, "base64")), {
    headers: {
      "content-type": "application/pdf",
      /* attachment: the document is saved, never opened on screen */
      "content-disposition": `attachment; filename="research.pdf"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

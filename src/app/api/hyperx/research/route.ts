import { NextRequest, NextResponse, after } from "next/server";
import { db } from "@/lib/db";
import { meterRoute } from "@/lib/server/meter";
import { resolveVisitor, withAnonCookie } from "@/lib/server/access";
import { isCofounderSession } from "@/lib/server/cofounder";
import { clampPages } from "@/lib/server/research-core";
import { runResearchPress } from "@/lib/server/research-press";

/* POST /api/hyperx/research { topic, context?, language, pages (5–20), visuals } — HyperX's Research button.
   Opens a ProcessJob and answers at once; the document is written behind the response and kept on the visitor's own shelf.
   It is never shown on screen: it is downloaded from /api/hyperx/research/[id] when ready. The HyperX gate ("pro") applies. */
export const POST = meterRoute("pdf", impl);
export const maxDuration = 300;

async function impl(req: NextRequest): Promise<NextResponse> {
  const body = (await req.json().catch(() => null)) as { topic?: unknown; context?: unknown; language?: unknown; pages?: unknown; visuals?: unknown } | null;
  const topic = typeof body?.topic === "string" ? body.topic.trim().slice(0, 600) : "";
  if (topic.length < 4) return NextResponse.json({ error: "Describe the area you want researched." }, { status: 400 });
  const gate = await db.platformConfig.findUnique({ where: { key: "hyperx_gate" } }).catch(() => null);
  const mode = gate && typeof gate.value === "object" && gate.value ? String((gate.value as { mode?: unknown }).mode ?? "open") : "open";
  const visitor = await resolveVisitor(req);
  if (mode === "pro" && visitor.user.role !== "ADMIN" && !isCofounderSession(visitor.user)) {
    const w = await db.userWallet.findUnique({ where: { userId: visitor.user.id } }).catch(() => null);
    if (w?.planTier !== "OBSERVATORY_PRO") return NextResponse.json({ error: "HyperX research opens with a membership.", code: "HYPERX_PRO_REQUIRED" }, { status: 403 });
  }
  const pages = clampPages(body?.pages);
  const visuals = body?.visuals === true;
  const language = typeof body?.language === "string" && /^[a-z]{2}$/.test(body.language) ? body.language : "en";
  let job;
  try {
    job = await db.processJob.create({
      data: {
        userId: visitor.user.id,
        kind: "hyperx-research",
        title: topic.slice(0, 140),
        subtitle: `HyperX research · about ${pages} pages${visuals ? " · with visuals" : ""}`,
        status: "running",
        progress: 3,
        stage: "Starting the research…",
        input: JSON.stringify({ topic, context: typeof body?.context === "string" ? body.context.slice(0, 8000) : "", language, pages, visuals }),
      },
    });
  } catch {
    return NextResponse.json({ error: "The research could not start just now. Please try again." }, { status: 503 });
  }
  after(() => runResearchPress(job.id));
  return withAnonCookie(NextResponse.json({ id: job.id, status: "running", pages, visuals }), visitor);
}

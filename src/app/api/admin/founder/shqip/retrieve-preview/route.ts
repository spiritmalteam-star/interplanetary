import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/server/admin";
import { retrieveShqipGuidance, renderShqipBlock } from "@/lib/server/shqip";

/* GET /api/admin/founder/shqip/retrieve-preview?q=... — the founder's preview
   of the exact treasury block that would ride the Mirror's system law for a
   given Albanian ask. Founder-only (404 to everyone else). Read-only; the
   cache the doors use is left untouched. */
export const dynamic = "force-dynamic";
const NO_STORE = { "cache-control": "private, no-store" };
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404, headers: NO_STORE });

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return notFound();
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").slice(0, 400);
  if (!q.trim()) {
    return NextResponse.json({ matches: [], block: "" }, { headers: NO_STORE });
  }
  const matches = await retrieveShqipGuidance(q);
  return NextResponse.json(
    {
      matches: matches.map((m) => ({
        id: m.id,
        repository: m.repository,
        term: m.term,
        score: m.score,
      })),
      block: renderShqipBlock(matches),
    },
    { headers: NO_STORE }
  );
}

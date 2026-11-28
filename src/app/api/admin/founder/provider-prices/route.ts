import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdminRequest } from "@/lib/server/admin";
import { getSessionUser } from "@/lib/server/access";
import { clearPriceCache, priceProvider } from "@/lib/server/provider-prices";

/* GET/POST /api/admin/founder/provider-prices — the founder's price book.
   Founder-only (404 to everyone else). INSERT-ONLY: a price change is a
   new version; nothing is edited or deleted, so every UsageEvent's
   pricingVersionId keeps pointing at the exact numbers it was costed with.
   Amounts are integer micro-USD per 1,000,000 tokens ($4/M = 4000000). */
export const dynamic = "force-dynamic";
const NO_STORE = { "cache-control": "private, no-store" };
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404, headers: NO_STORE });

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return notFound();
  const rows = await db.providerPriceVersion.findMany({
    orderBy: [{ provider: "asc" }, { model: "asc" }, { version: "desc" }],
    take: 200,
  });
  return NextResponse.json({ prices: rows }, { headers: NO_STORE });
}

const intField = (v: unknown, max = 2_000_000_000): number | null =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : null;

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return notFound();
  const user = await getSessionUser(req);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const provider = typeof body?.provider === "string" ? priceProvider(body.provider.trim().toLowerCase()).slice(0, 40) : "";
  const model = typeof body?.model === "string" ? body.model.trim().slice(0, 80) : "";
  const input = intField(body?.inputPerMtokMicro);
  const output = intField(body?.outputPerMtokMicro);
  const cached = body?.cachedInputPerMtokMicro == null ? null : intField(body.cachedInputPerMtokMicro);
  const reasoning = body?.reasoningPerMtokMicro == null ? null : intField(body.reasoningPerMtokMicro);
  if (!provider || !model || input === null || output === null ||
      (body?.cachedInputPerMtokMicro != null && cached === null) ||
      (body?.reasoningPerMtokMicro != null && reasoning === null)) {
    return NextResponse.json(
      { error: "provider, model, inputPerMtokMicro and outputPerMtokMicro (non-negative integers, micro-USD per 1M tokens) are required." },
      { status: 400, headers: NO_STORE }
    );
  }
  const effective = body?.effectiveFrom ? new Date(String(body.effectiveFrom)) : new Date();
  if (Number.isNaN(effective.getTime())) {
    return NextResponse.json({ error: "effectiveFrom is not a date." }, { status: 400, headers: NO_STORE });
  }
  const source = body?.source === "provider_docs" ? "provider_docs" : "founder_entered";
  const note = typeof body?.note === "string" ? body.note.slice(0, 300) : null;

  /* the next version, race-safe: the unique (provider, model, version)
     refuses a duplicate, and one retry takes the next number */
  for (let attempt = 0; attempt < 2; attempt++) {
    const last = await db.providerPriceVersion.findFirst({
      where: { provider, model },
      orderBy: { version: "desc" },
      select: { version: true },
    });
    try {
      const row = await db.providerPriceVersion.create({
        data: {
          provider, model, version: (last?.version ?? 0) + 1,
          inputPerMtokMicro: input, outputPerMtokMicro: output,
          cachedInputPerMtokMicro: cached, reasoningPerMtokMicro: reasoning,
          effectiveFrom: effective, source, note,
          enteredBy: user?.email ?? "founder",
        },
      });
      clearPriceCache();
      return NextResponse.json({ price: row }, { status: 201, headers: NO_STORE });
    } catch {
      /* version collision — retry once */
    }
  }
  return NextResponse.json({ error: "Could not record the price just now." }, { status: 409, headers: NO_STORE });
}

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/server/access";
import { balanceOf, pricingFor } from "@/lib/server/me-api/core";
import { WEBSITE_MULTIPLIER, ME_MODEL } from "@/lib/me-api/pricing";

/* GET /api/bridgex — everything the BridgeX panel shows a signed-in member: the switches, the rates (API, MCP and the website for
   comparison), the purse and the last M.E charges. Keys themselves live at /api/account/keys. */
export const dynamic = "force-dynamic";
const noStore = { "cache-control": "no-store" };

export async function GET(req: NextRequest) {
  const [api, mcp] = await Promise.all([pricingFor("api"), pricingFor("mcp")]);
  const base = {
    model: ME_MODEL,
    apiEnabled: api.cfg.apiEnabled,
    mcpEnabled: mcp.cfg.mcpEnabled,
    rates: { api: api.card, mcp: mcp.card, websiteMultiplier: api.cfg.websiteMultiplier || WEBSITE_MULTIPLIER },
    gemini: api.rates,
  };
  const user = await getSessionUser(req).catch(() => null);
  if (!user || user.email.startsWith("anon:")) return NextResponse.json({ ...base, signedIn: false }, { headers: noStore });
  const [balance, rows] = await Promise.all([
    balanceOf(user.id).catch(() => null),
    db.creditLedger
      .findMany({
        where: { userId: user.id, actionType: { in: ["ME_API", "ME_MCP"] } },
        orderBy: { createdAt: "desc" },
        take: 25,
        select: { id: true, actionType: true, creditsDeducted: true, createdAt: true, metadata: true },
      })
      .catch(() => []),
  ]);
  const usage = rows.map((r) => {
    const m = (r.metadata ?? {}) as { description?: string };
    return { id: r.id, channel: r.actionType === "ME_MCP" ? "mcp" : "api", credits: -r.creditsDeducted, at: r.createdAt, note: m.description ?? "" };
  });
  return NextResponse.json({ ...base, signedIn: true, balance, usage }, { headers: noStore });
}

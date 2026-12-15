import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/access";
import { branchesOpenFor, orbTierFor, orbTiersOn } from "@/lib/server/orb-tier";
import { ORB_SCOPES, scopeOpenFor } from "@/lib/orb/orb-profile";

/* GET /api/orb/profile — the visitor's tier and which scopes of the Orb's ring are open to them.
   When the tiers are not switched on (ORB_TIERS), every scope is open and `enforced` is false. */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req).catch(() => null);
  const tier = await orbTierFor(user);
  const enforced = orbTiersOn();
  const keys = [...ORB_SCOPES, "hyperx"];
  const open = enforced ? keys.filter((k) => scopeOpenFor(tier, k)) : keys;
  const branches = await branchesOpenFor(user);
  return NextResponse.json({ tier, enforced, open, branches }, { headers: { "cache-control": "private, no-store" } });
}

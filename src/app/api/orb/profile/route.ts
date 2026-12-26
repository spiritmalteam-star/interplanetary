import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/server/access";
import { TRIAL_SCOPES, branchesOpenFor, doorTierFor, openHouse, orbTiersOn } from "@/lib/server/orb-tier";
import { ORB_SCOPES, scopeOpenFor } from "@/lib/orb/orb-profile";

/* GET /api/orb/profile — the visitor's tier and which scopes of the Orb's ring are open to them.
   When the tiers are not switched on (ORB_TIERS), every scope is open and `enforced` is false. */
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req).catch(() => null);
  const tier = await doorTierFor(user);
  /* the open house: every scope for signed-in accounts, none for guests (their touch opens the sign-in room) */
  const house = await openHouse();
  const enforced = house || orbTiersOn();
  const keys = [...ORB_SCOPES, "hyperx"];
  /* HealX and Manifest stand open to every visitor with a few answers a day where the plan does not reach them (founder, 2026-12-20) */
  const trial = enforced && !house ? Object.fromEntries(Object.entries(TRIAL_SCOPES).filter(([k]) => !scopeOpenFor(tier, k))) : {};
  const open = enforced ? keys.filter((k) => scopeOpenFor(tier, k) || k in trial) : keys;
  const branches = await branchesOpenFor(user);
  return NextResponse.json({ tier, enforced, open, branches, trial }, { headers: { "cache-control": "private, no-store" } });
}

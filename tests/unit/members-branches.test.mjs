import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(f, "utf8");

test("branches are a members' feature: guests sign in, free accounts see the plans, the founder always has them", () => {
  const tier = read("src/lib/server/orb-tier.ts");
  const gate = tier.slice(tier.indexOf("export async function branchesGate"));
  assert.match(gate, /status: 401/);
  assert.match(gate, /code: "sign_in_required"/);
  assert.match(gate, /if \(isFounderSession\(user\) \|\| isCofounderSession\(user\)\) return null;/, "the founder (and the co-founders, 2026-12-24) always have them");
  assert.match(gate, /code: "membership_required"/);
  for (const f of ["src/app/api/orb/branches/route.ts", "src/app/api/orb/grow/route.ts"])
    assert.match(read(f), /export const POST = async \(req: NextRequest\) => \(await branchesGate\(req\)\) \?\? metered\(req\);/, f);
  const room = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(room, /if \(opening && !mayGrowBranches\(\)\) return;/);
  assert.match(room, /if \(mayGrowBranches\(\)\) setBranchFor\(last\.id\);/);
});

test("the talking orb: an unknown visitor is asked about first, a refused guest never gets the older listening line", () => {
  const room = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(room, /if \(!\(await ensureSignedIn\(/);
  assert.match(room, /if \(!ok && !isGuest\(\) && !live\.wasLocked\(\)\) void voice\.bridge\(\);/);
});

test("suggestions on entry come out as the Orb's branches (cables) for every visitor, phones included", () => {
  const room = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(room, /\(cableKinds\.length > 0 \|\| \(items\.length === 0 && !liveOn && !voice\.open\)\)/);
  assert.match(room, /idle=\{items\.length === 0 \? introChips : idleChips\}/);
  assert.doesNotMatch(room, /rc-ideas/);
  /* more cables (founder, 2026-12-17): as many as the free space holds, phones included; the layout never overlaps */
  assert.match(read("src/components/mirror/world/orb/OrbCables.tsx"), /return list\.slice\(0, wide \? 26 : 12\);/);
});

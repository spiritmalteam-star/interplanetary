import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(f, "utf8");

test("after signing in from a gate, the visitor returns to the same place and the next step follows", () => {
  const g = read("src/lib/orb/sign-in-gate.ts");
  assert.match(g, /window\.sessionStorage\.setItem\(NEXT_KEY/);
  assert.match(g, /Date\.now\(\) - v\.at > 30 \* 60_000/, "a remembered step lives 30 minutes");
  assert.match(g, /if \(!requireSignIn\("Sign in to open this Mirror\.", \{ kind: "scope", scope \}\)\) return;/);
  assert.match(g, /if \(admin \|\| doors\.isOpen\(step\.scope\)\) go\.openScope\(step\.scope\);\s*else if \(stage === "signin"\) openMembership/);
  assert.match(g, /if \(next\) rememberNextStep\(next, "purchase"\);/, "after the plans were shown, a closed door is never asked again (no loop)");
  const room = read("src/components/mirror/world/ReflectChamber.tsx");
  assert.match(room, /if \(!meKey \|\| meKey\.startsWith\("guest\|"\) \|\| authOpen \|\| profileOpen\) return;\s*void resumeNextStep\(/);
  assert.match(read("src/components/mirror/world/OrbScopes.tsx"), /openLockedScope\(k, t\(MINI_BY_KEY\[k\]\.name\)\)/);
});

test("credit top-ups: one-time credits on top of the plan, priced by the server at the Explorer plan's rate", () => {
  const t = read("src/lib/server/payments/topups.ts");
  assert.match(t, /const DEFAULT_PRICES = \[499, 999, 2499\];/);
  assert.match(t, /credits: Math\.floor\(priceMinor \* rate\.perMinor\)/);
  const checkout = read("src/app/api/payments/checkout/route.ts");
  assert.match(checkout, /const topUp = kind === "coins" \? await resolveTopUp\(sku\) : null;/);
  const shop = read("src/components/mirror/purse/PurseShop.tsx");
  assert.match(shop, /\{topFirst && <TopUpPanel member=\{member\} \/>\}/);
  const gate = read("src/lib/orb/sign-in-gate.ts");
  assert.match(gate, /res\.status === 402 && \(code === "insufficient_credits" \|\| code === "INSUFFICIENT_CREDITS"\)/, "out of credits opens the top-ups");
});

test("one-tap PayPal connect: webhook found or made, merchant learned from PayPal, kept per mode; every PayPal route reads it", () => {
  const c = read("src/lib/server/payments/paypal/connect.ts");
  assert.match(c, /list\.data\.webhooks\?\.find\(\(w\) => w\.url === url\)\?\.id/);
  assert.match(c, /\{ Prefer: "return=representation" \}/);
  assert.match(c, /key: keyFor\(mode\)/);
  for (const f of ["src/app/api/payments/paypal/subscribe/route.ts", "src/app/api/payments/paypal/offers/route.ts", "src/app/api/webhooks/paypal/route.ts"])
    assert.match(read(f), /await paypalConfigLive\(\)/, f);
  assert.match(read("src/lib/server/payments/paypal/config.ts"), /env\[`\$\{P\}WEBHOOK_ID`\] \?\? connected\?\.webhookId/);
});

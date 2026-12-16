import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(p, "utf8");

test("play money on the live site opens checkout only for the founder and the testers the founder names", () => {
  const gate = read("src/lib/server/payments/sandbox-gate.ts");
  assert.match(gate, /if \(mode !== "sandbox"\) return true;/);
  assert.match(gate, /VERCEL_ENV \?\? ""\) !== "production"\) return true;/);
  assert.match(gate, /if \(isFounderSession\(user\)\) return true;/);
  assert.match(gate, /env\.PAYPAL_SANDBOX_TESTERS/);
  assert.match(gate, /return testers\.includes\(email\);/);
  assert.match(read("src/app/api/payments/checkout/route.ts"), /sandboxCheckoutAllowed\(paymentsMode\(\), user\)/);
  assert.match(read("src/app/api/payments/paypal/subscribe/route.ts"), /sandboxCheckoutAllowed\(cfg\.mode, user\)/);
});

test("the PayPal return is always heard: the home mounts PurseReturn, which captures and opens Credits", () => {
  assert.match(read("src/components/mirror/MirrorHome.tsx"), /<PurseReturn \/>/);
  const ret = read("src/components/mirror/purse/PurseReturn.tsx");
  assert.match(ret, /\/api\/payments\/capture/);
  assert.match(ret, /ask\("credits"\)/);
  assert.match(read("src/components/mirror/ProfilePage.tsx"), /<PurseShop \/>/);
});

test("the sandbox can open to every signed-in account; PayPal's return address carries no placeholder", () => {
  const gate = read("src/lib/server/payments/sandbox-gate.ts");
  assert.match(gate, /env\.PAYPAL_SANDBOX_OPEN === "true" && user && !user\.email\.startsWith\("anon:"\)/);
  const ledger = read("src/lib/server/payments/ledger.ts");
  assert.match(ledger, /returnUrl: `\$\{input\.origin\}\/\?purse=paypal`,/);
  assert.doesNotMatch(ledger, /\{order_id\}`/);
});

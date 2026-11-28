import test from "node:test";
import assert from "node:assert/strict";
import { paymentsMode, cardAllowance, paypalAllowance } from "../../src/lib/server/payments/mode.ts";

test("default is off: keys alone never open a charging path", () => {
  const env = { STRIPE_SECRET_KEY: "sk_live_x", PAYPAL_CLIENT_ID: "a", PAYPAL_CLIENT_SECRET: "b", PAYPAL_ENV: "live" };
  assert.equal(paymentsMode(env), "off");
  assert.deepEqual(cardAllowance(env), { ok: false, reason: "mode_off" });
  assert.deepEqual(paypalAllowance(env), { ok: false, reason: "mode_off" });
});
test("garbage mode values fall back to off", () => {
  assert.equal(paymentsMode({ PAYMENTS_V2_MODE: "yes" }), "off");
});
test("sandbox accepts only test credentials", () => {
  assert.equal(cardAllowance({ PAYMENTS_V2_MODE: "sandbox", STRIPE_SECRET_KEY: "sk_test_1" }).ok, true);
  assert.equal(cardAllowance({ PAYMENTS_V2_MODE: "sandbox", STRIPE_SECRET_KEY: "sk_live_1" }).reason, "credential_mode_mismatch");
  assert.equal(paypalAllowance({ PAYMENTS_V2_MODE: "sandbox", PAYPAL_CLIENT_ID: "a", PAYPAL_CLIENT_SECRET: "b" }).ok, true);
  assert.equal(paypalAllowance({ PAYMENTS_V2_MODE: "sandbox", PAYPAL_CLIENT_ID: "a", PAYPAL_CLIENT_SECRET: "b", PAYPAL_ENV: "live" }).reason, "credential_mode_mismatch");
});
test("live accepts only live credentials; missing keys are not_configured", () => {
  assert.equal(cardAllowance({ PAYMENTS_V2_MODE: "live", STRIPE_SECRET_KEY: "sk_live_1" }).ok, true);
  assert.equal(cardAllowance({ PAYMENTS_V2_MODE: "live", STRIPE_SECRET_KEY: "sk_test_1" }).reason, "credential_mode_mismatch");
  assert.equal(cardAllowance({ PAYMENTS_V2_MODE: "live" }).reason, "not_configured");
});

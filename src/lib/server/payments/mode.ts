/* ------------------------------------------------------------------ */
/*  THE PAYMENT SWITCH — the PayPal/card checkout stack is OFF until   */
/*  the founder turns it on, and sandbox until the founder says live.  */
/*                                                                     */
/*  PAYMENTS_V2_MODE = off (default) | sandbox | live                  */
/*   - off     no checkout, whatever keys are in the vault             */
/*   - sandbox only test credentials are accepted: Stripe sk_/rk_test_ */
/*             keys, PayPal with PAYPAL_ENV=sandbox                    */
/*   - live    only live credentials; reserved for the founder's       */
/*             explicit activation                                     */
/*  A credential that disagrees with the mode is refused, so a live    */
/*  Stripe key sitting in the vault for the existing flow can never    */
/*  silently open a new charging path.                                 */
/* ------------------------------------------------------------------ */

import { paypalConfig } from "./paypal/config.ts";

export type PaymentsMode = "off" | "sandbox" | "live";
type Env = Record<string, string | undefined>;

export function paymentsMode(env: Env = process.env): PaymentsMode {
  const v = (env.PAYMENTS_V2_MODE ?? "off").trim().toLowerCase();
  return v === "sandbox" || v === "live" ? v : "off";
}

export interface Allowance {
  ok: boolean;
  reason?: "mode_off" | "not_configured" | "credential_mode_mismatch";
}

export function cardAllowance(env: Env = process.env): Allowance {
  const mode = paymentsMode(env);
  if (mode === "off") return { ok: false, reason: "mode_off" };
  const key = env.STRIPE_SECRET_KEY ?? "";
  if (!key) return { ok: false, reason: "not_configured" };
  const isTest = /^(sk|rk)_test_/.test(key);
  const isLive = /^(sk|rk)_live_/.test(key);
  if (mode === "sandbox" && isTest) return { ok: true };
  if (mode === "live" && isLive) return { ok: true };
  return { ok: false, reason: "credential_mode_mismatch" };
}

export function paypalAllowance(env: Env = process.env): Allowance {
  const mode = paymentsMode(env);
  if (mode === "off") return { ok: false, reason: "mode_off" };
  /* ONE SWITCHBOARD (paypal/config.ts): the checkout, the capture, the webhook, memberships and refunds all read the same
     mode and the same credentials. PAYMENTS_V2_MODE must name the same world as PAYPAL_MODE; live also needs the
     founder's PAYPAL_LIVE_APPROVED and the PAYPAL_LIVE_* keys (never the sandbox ones). */
  const cfg = paypalConfig(env);
  if (cfg.missing.includes("PAYPAL_MODE and PAYPAL_ENV disagree")) return { ok: false, reason: "credential_mode_mismatch" };
  if (cfg.mode !== mode) return { ok: false, reason: "credential_mode_mismatch" };
  if (!cfg.clientId || !cfg.clientSecret) return { ok: false, reason: "not_configured" };
  if (mode === "live" && !cfg.liveApproved) return { ok: false, reason: "not_configured" };
  return { ok: true };
}

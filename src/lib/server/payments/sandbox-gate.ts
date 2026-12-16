import { isAdminEmail, isFounderSession } from "@/lib/server/admin";

/* THE SANDBOX GATE — while payments run in sandbox (PayPal's play money) on the LIVE site, only the founder may open a checkout:
   play money must never buy real credits for anyone else. Preview deployments (team-only) stay open for testing. */
export function sandboxCheckoutAllowed(
  mode: string,
  user: { email: string; role?: string | null; via?: string | null } | null | undefined,
  env: Record<string, string | undefined> = process.env
): boolean {
  if (mode !== "sandbox") return true;
  if ((env.VERCEL_ENV ?? "") !== "production") return true;
  /* THE SANDBOX OPEN TO EVERY SIGNED-IN ACCOUNT (founder, 2026-12-16): while the house tests before live PayPal,
     PAYPAL_SANDBOX_OPEN=true lets any signed-in account walk the test checkout (play money). Remove it when going live. */
  if (env.PAYPAL_SANDBOX_OPEN === "true" && user && !user.email.startsWith("anon:")) return true;
  if (isFounderSession(user)) return true;
  if (!user) return false;
  const email = user.email.trim().toLowerCase();
  /* the founder's own email through Google, even before the ADMIN role is carved (founder, 2026-12-16) */
  if (user.via === "google" && isAdminEmail(email)) return true;
  /* SANDBOX TESTERS (founder, 2026-12-16): accounts the founder names may try the sandbox door on the live site */
  const testers = (env.PAYPAL_SANDBOX_TESTERS ?? "").split(/[,\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
  return testers.includes(email);
}

export const SANDBOX_CLOSED_MESSAGE = "Purchases open very soon — the founder is testing the payment door right now.";

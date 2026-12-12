import { isFounderSession } from "@/lib/server/admin";

/* THE SANDBOX GATE — while payments run in sandbox (PayPal's play money) on the LIVE site, only the founder may open a checkout:
   play money must never buy real credits for anyone else. Preview deployments (team-only) stay open for testing. */
export function sandboxCheckoutAllowed(
  mode: string,
  user: { email: string; role?: string | null; via?: string | null } | null | undefined,
  env: Record<string, string | undefined> = process.env
): boolean {
  if (mode !== "sandbox") return true;
  if ((env.VERCEL_ENV ?? "") !== "production") return true;
  return isFounderSession(user);
}

export const SANDBOX_CLOSED_MESSAGE = "Purchases open very soon — the founder is testing the payment door right now.";

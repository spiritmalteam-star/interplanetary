
/* ------------------------------------------------------------------ */
/*  THE KEEPER'S KEY — the admin passage.                              */
/*                                                                     */
/*  The Fuel Engine Incubator is visible to exactly one passage:       */
/*  the ADMIN_EMAIL in the vault (env). Every admin route checks the   */
/*  signed session against this key — the browser is never trusted.    */
/* ------------------------------------------------------------------ */

export const ADMIN_EMAIL = (
  process.env.ADMIN_EMAIL ?? "gentikoltraka28@gmail.com"
).toLowerCase();

/** True when a session email is the keeper's own. */
export function isAdminEmail(email: string | null | undefined): boolean {
  return Boolean(email && !email.startsWith("anon:") && email.toLowerCase() === ADMIN_EMAIL);
}

/** The admin truth of a signed session — used by every admin route.
 *  Two keys open the same door: the env key (ADMIN_EMAIL matched against
 *  the signed session's database identity) and the role carved into the
 *  user row at boot — so the keeper stays the keeper even if the env
 *  var is later renamed. The browser is never trusted. */
export async function isAdminRequest(req: Request): Promise<boolean> {
  try {
    const { getSessionUser } = await import("@/lib/server/access");
    const user = await getSessionUser(req as Parameters<typeof getSessionUser>[0]);
    return isFounderSession(user);
  } catch {
    return false;
  }
}

/** THE FOUNDER'S DOOR — the keeper's identity (the ADMIN role or the ADMIN_EMAIL) AND a session opened through
 *  Google. A password session for the same email is an ordinary member's session: the console stays shut. */
export function isFounderSession(
  user: { email: string; role?: string | null; via?: string | null } | null | undefined
): boolean {
  /* THE FOUNDER'S LOCK (founder, 2026-12-13): a Google session, the ADMIN role (carved only after Google's stable account id was
     bound — see the Google callback) AND the keeper's email. An email match alone never opens the door. */
  if (!user || user.via !== "google") return false;
  return user.role === "ADMIN" && isAdminEmail(user.email);
}

/** the founder's email signs in through Google alone: every password, code or registration door refuses it */
export function founderEmailGoogleOnly(email: string | null | undefined): boolean {
  return isAdminEmail(email);
}

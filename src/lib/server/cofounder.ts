/* ------------------------------------------------------------------ */
/*  THE CO-FOUNDER (founder, 2026-12-24): "add spiritmalteam@gmail.com  */
/*  as co founder … co founder have free unlimited credits but no       */
/*  founder data or ability to do changes".                             */
/*                                                                      */
/*  A co-founder walks every world with every door open and no purse    */
/*  drawn — their real usage is still recorded at cost. They are NOT    */
/*  the founder: the founder console, the admin routes, the finances    */
/*  and every setting stay shut (isFounderSession / isAdminRequest /    */
/*  isKeeperFree never return true for them).                           */
/*                                                                      */
/*  The lock: a session opened through Google AND an email on the list. */
/*  A password session for the same email is an ordinary member's.      */
/* ------------------------------------------------------------------ */

const DEFAULT_COFOUNDERS = ["spiritmalteam@gmail.com"];

export function cofounderEmails(): string[] {
  const raw = process.env.COFOUNDER_EMAILS;
  const list = raw && raw.trim() ? raw.split(",") : DEFAULT_COFOUNDERS;
  const founder = (process.env.ADMIN_EMAIL ?? "gentikoltraka28@gmail.com").trim().toLowerCase();
  return list.map((e) => e.trim().toLowerCase()).filter((e) => e && e.includes("@") && e !== founder);
}

export function isCofounderEmail(email: string | null | undefined): boolean {
  if (!email || email.startsWith("anon:")) return false;
  return cofounderEmails().includes(email.trim().toLowerCase());
}

/** a co-founder's session: opened through Google, email on the list, never the ADMIN role (that is the founder's alone) */
export function isCofounderSession(user: { email: string; role?: string | null; via?: string | null } | null | undefined): boolean {
  if (!user || user.via !== "google") return false;
  if (user.role === "ADMIN") return false;
  return isCofounderEmail(user.email);
}

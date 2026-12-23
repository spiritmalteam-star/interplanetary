/* THE UPDATES LIST — pure rules (unit-tested). Double opt-in: nothing is sent but the one confirmation letter until the person confirms.
   Only the address is kept; every letter carries a one-click unsubscribe. */
import { createHash, createHmac, randomBytes } from "node:crypto";

export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const newToken = () => randomBytes(24).toString("base64url");

/** a plain, sane address (not a full RFC parser): one @, a dot in the domain, no spaces, at most 254 characters */
export function cleanEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const e = raw.trim().toLowerCase();
  if (e.length > 254 || /\s/.test(e)) return null;
  if (!/^[^@]+@[^@]+\.[a-z]{2,}$/.test(e)) return null;
  if (e.endsWith(".invalid") || e.endsWith(".test") || e.endsWith(".example")) return null;
  return e;
}

/** what a new request does to an existing row: never reveals whether the address is already on the list */
export function nextState(status: string | null): "create" | "resend" | "noop" {
  if (!status) return "create";
  if (status === "confirmed") return "noop";
  return "resend"; // pending or unsubscribed → a fresh confirmation (they asked again)
}

/** only a path of our own may be recorded as the source */
export function sourcePath(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  return /^\/[a-z0-9\-/]{0,80}$/i.test(raw) && !raw.startsWith("//") ? raw : null;
}

/** the permanent unsubscribe token for an address: derived (HMAC) so every future letter can carry it without storing it in clear */
export const unsubscribeToken = (email: string, key: string) => createHmac("sha256", key).update(`unsubscribe:${email}`).digest("base64url");
